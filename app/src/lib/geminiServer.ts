import { NextResponse } from "next/server";
import { z } from "zod";
import { AiErrorCode } from "./aiSchemas";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export type GeminiResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: AiErrorCode; status: number; error: string };

interface GeminiCallOptions<T> {
  systemInstruction: string;
  prompt: string;
  responseSchema: Record<string, unknown>;
  outputSchema: z.ZodType<T>;
}

interface StructuredRouteOptions<TInput, TOutput> {
  request: Request;
  inputSchema: z.ZodType<TInput>;
  outputSchema: z.ZodType<TOutput>;
  responseSchema: Record<string, unknown>;
  systemInstruction: string;
  buildPrompt: (input: TInput) => string;
}

/** Shared Next.js POST handler: validates JSON input with Zod, calls Gemini, and validates structured output. */
export async function handleGeminiPost<TInput, TOutput>({
  request,
  inputSchema,
  outputSchema,
  responseSchema,
  systemInstruction,
  buildPrompt,
}: StructuredRouteOptions<TInput, TOutput>): Promise<NextResponse> {
  let rawInput: unknown;
  try {
    rawInput = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON.", code: "invalid_request" },
      { status: 400 }
    );
  }

  const parsedInput = inputSchema.safeParse(rawInput);
  if (!parsedInput.success) {
    return NextResponse.json(
      {
        error: "Invalid request fields provided for AI generation.",
        code: "invalid_request",
      },
      { status: 400 }
    );
  }

  const result = await callGeminiStructured({
    systemInstruction,
    prompt: buildPrompt(parsedInput.data),
    responseSchema,
    outputSchema,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, code: result.code },
      { status: result.status }
    );
  }

  return NextResponse.json(result.data, { status: 200 });
}

/**
 * Server-only helper that calls Gemini with structured JSON output and validates
 * the response against a Zod schema before returning data to an API route.
 */
export async function callGeminiStructured<T>({
  systemInstruction,
  prompt,
  responseSchema,
  outputSchema,
}: GeminiCallOptions<T>): Promise<GeminiResult<T>> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      code: "missing_api_key",
      status: 500,
      error:
        "Missing GEMINI_API_KEY on the server. Add GEMINI_API_KEY to app/.env.local and restart the app.",
    };
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: "application/json",
          responseSchema,
        },
      }),
      cache: "no-store",
    });
  } catch {
    return {
      ok: false,
      code: "api_error",
      status: 502,
      error:
        "Could not reach the Gemini API right now. Check your network connection and try again.",
    };
  }

  if (!response.ok) {
    let detail = "";
    try {
      const errJson = (await response.json()) as {
        error?: { message?: unknown };
      };
      if (typeof errJson?.error?.message === "string") {
        detail = ` (${errJson.error.message})`;
      }
    } catch {
      // Ignore non-JSON error body.
    }
    return {
      ok: false,
      code: "api_error",
      status: 502,
      error: `Gemini API request failed (status ${response.status})${detail}`,
    };
  }

  let rawBody: unknown;
  try {
    rawBody = await response.json();
  } catch {
    return {
      ok: false,
      code: "invalid_schema",
      status: 502,
      error:
        "Gemini returned a non-JSON HTTP response that did not match the expected format.",
    };
  }

  const candidateText = extractCandidateText(rawBody);
  if (!candidateText) {
    return {
      ok: false,
      code: "invalid_schema",
      status: 502,
      error:
        "Gemini returned an empty response that did not match the expected output schema.",
    };
  }

  let parsedOutput: unknown;
  try {
    parsedOutput = JSON.parse(stripCodeFences(candidateText));
  } catch {
    return {
      ok: false,
      code: "invalid_schema",
      status: 502,
      error:
        "Gemini returned malformed JSON that did not match the expected output schema.",
    };
  }

  const validated = outputSchema.safeParse(parsedOutput);
  if (!validated.success) {
    return {
      ok: false,
      code: "invalid_schema",
      status: 502,
      error:
        "Gemini output failed schema validation. Please try generating again.",
    };
  }

  return { ok: true, data: validated.data };
}

function extractCandidateText(rawBody: unknown): string | null {
  if (typeof rawBody !== "object" || rawBody === null) return null;
  const candidates = (rawBody as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const first = candidates[0] as {
    content?: { parts?: Array<{ text?: unknown; thought?: unknown }> };
  };
  const parts = first?.content?.parts;
  if (!Array.isArray(parts)) return null;
  for (const part of parts) {
    if (
      part?.thought !== true &&
      typeof part?.text === "string" &&
      part.text.trim().length > 0
    ) {
      return part.text;
    }
  }
  return null;
}

function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return match ? match[1].trim() : trimmed;
}

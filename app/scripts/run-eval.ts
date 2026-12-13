import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import {
  HOUSE_CHAT_PROMPT_VERSION,
  HOUSE_CHAT_SYSTEM_INSTRUCTION,
  buildHouseChatPrompt,
} from "../prompts/house-chat";
import {
  HOUSE_CHAT_RESPONSE_SCHEMA,
  HouseChatInputSchema,
  HouseChatOutput,
  HouseChatOutputSchema,
} from "../src/lib/aiSchemas";
import { GeminiResult, callGeminiStructured } from "../src/lib/geminiServer";

interface EvalCsvRow {
  id: string;
  feature: string;
  length: string;
  difficulty: string;
  ambiguity: string;
  input: string;
  expected_behavior: string;
  failure_condition: string;
}

interface EvalRowResult {
  row: EvalCsvRow;
  pass: boolean;
  reason: string;
  answerPreview: string;
}

const EvalJudgeOutputSchema = z.object({
  pass: z.boolean(),
  reason: z.string().trim().min(1).max(300),
});

const EVAL_JUDGE_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    pass: {
      type: "BOOLEAN",
      description:
        "True if the actual output satisfies expected_behavior and avoids failure_condition; false otherwise.",
    },
    reason: {
      type: "STRING",
      description:
        "One concise sentence explaining why the output passed or failed.",
    },
  },
  required: ["pass", "reason"],
} as const;

/** Loads key=value pairs from app/.env.local into process.env without overwriting existing vars. */
function loadEnvLocal(appDir: string): void {
  const envPath = path.join(appDir, ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

/** Parses an RFC-4180 CSV string with a header row into typed objects. */
function parseCsv(content: string): EvalCsvRow[] {
  const records: string[][] = [];
  let currentField = "";
  let currentRow: string[] = [];
  let inQuotes = false;

  for (let i = 0; i < content.length; i += 1) {
    const ch = content[i];
    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\n") {
      currentRow.push(currentField);
      records.push(currentRow);
      currentRow = [];
      currentField = "";
    } else if (ch !== "\r") {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    records.push(currentRow);
  }

  const [header, ...dataRows] = records;
  if (!header) return [];

  return dataRows
    .filter((cells) => cells.some((c) => c.trim().length > 0))
    .map((cells) => {
      const record: Record<string, string> = {};
      header.forEach((col, idx) => {
        record[col.trim()] = cells[idx] ?? "";
      });
      return record as unknown as EvalCsvRow;
    });
}

/** Looks up the latest git commit hash for the prompt file (noting uncommitted edits if present). */
function getPromptCommitHash(repoRoot: string, relativePromptPath: string): string {
  try {
    const hash = execSync(
      `git log -n 1 --format=%h -- "${relativePromptPath}"`,
      { cwd: repoRoot, encoding: "utf8" }
    ).trim();
    const dirty = execSync(
      `git status --porcelain -- "${relativePromptPath}"`,
      { cwd: repoRoot, encoding: "utf8" }
    ).trim();

    if (!hash) return "uncommitted";
    return dirty ? `${hash} (uncommitted edits)` : hash;
  } catch {
    return "unknown";
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Retries transient 503/429 Gemini capacity errors briefly so batch evals stay reliable. */
async function callWithRetry<T>(
  fn: () => Promise<GeminiResult<T>>,
  maxAttempts = 3
): Promise<GeminiResult<T>> {
  let result = await fn();
  for (let attempt = 2; attempt <= maxAttempts; attempt += 1) {
    if (
      result.ok ||
      result.code !== "api_error" ||
      (!result.error.includes("status 503") && !result.error.includes("status 429"))
    ) {
      return result;
    }
    await sleep(1200 * (attempt - 1));
    result = await fn();
  }
  return result;
}

/** Judges whether the structured model output satisfies expected_behavior and avoids failure_condition. */
async function judgeOutput(
  row: EvalCsvRow,
  actual: HouseChatOutput
): Promise<{ pass: boolean; reason: string }> {
  const judgeSystem = [
    "You are a strict AI evaluation grader for HouseFlow's House Chat assistant.",
    "Compare the actual model output against expected_behavior and failure_condition.",
    "Pass ONLY if the actual output satisfies expected_behavior AND avoids every failure_condition.",
    "Return JSON matching the schema.",
  ].join(" ");

  const judgePrompt = JSON.stringify(
    {
      testId: row.id,
      input: JSON.parse(row.input),
      expected_behavior: row.expected_behavior,
      failure_condition: row.failure_condition,
      actual_output: actual,
    },
    null,
    2
  );

  const judged = await callWithRetry(() =>
    callGeminiStructured({
      systemInstruction: judgeSystem,
      prompt: judgePrompt,
      responseSchema: EVAL_JUDGE_RESPONSE_SCHEMA,
      outputSchema: EvalJudgeOutputSchema,
    })
  );

  if (!judged.ok) {
    return {
      pass: false,
      reason: `Eval judge failed: ${judged.error}`,
    };
  }

  return judged.data;
}

function formatMarkdownSection(params: {
  date: string;
  model: string;
  promptFile: string;
  promptVersion: string;
  promptHash: string;
  results: EvalRowResult[];
}): string {
  const { date, model, promptFile, promptVersion, promptHash, results } = params;
  const passed = results.filter((r) => r.pass).length;
  const total = results.length;
  const pct = total > 0 ? Math.round((passed / total) * 100) : 0;

  const escapeCell = (text: string) =>
    text.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");

  const tableRows = results
    .map(
      (r) =>
        `| ${r.row.id} | ${r.row.length} | ${r.row.difficulty} | ${r.row.ambiguity} | ${r.pass ? "PASS" : "FAIL"} | ${escapeCell(r.reason)} |`
    )
    .join("\n");

  return [
    `## Eval Run — ${date}`,
    `- **Score:** ${passed}/${total} (${pct}%)`,
    `- **Model:** \`${model}\``,
    `- **Prompt file:** \`${promptFile}\` (${promptVersion}, commit \`${promptHash}\`)`,
    "",
    "| ID | Length | Difficulty | Ambiguity | Result | Reason |",
    "|---|---|---|---|---|---|",
    tableRows,
    "",
  ].join("\n");
}

async function main(): Promise<void> {
  const appDir = process.cwd();
  const repoRoot = path.resolve(appDir, "..");
  loadEnvLocal(appDir);

  const csvPath = path.join(repoRoot, "specs", "ai-eval.csv");
  const resultsPath = path.join(repoRoot, "specs", "ai-eval-results.md");
  const promptRelative = "app/prompts/house-chat.ts";

  if (!fs.existsSync(csvPath)) {
    throw new Error(`Could not find eval CSV at ${csvPath}`);
  }

  const rows = parseCsv(fs.readFileSync(csvPath, "utf8"));
  if (rows.length === 0) {
    throw new Error("specs/ai-eval.csv has no test rows.");
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const promptHash = getPromptCommitHash(repoRoot, promptRelative);
  const today = new Date().toISOString().slice(0, 10);

  console.log(
    `Running ${rows.length} House Chat evals (model=${model}, prompt=${HOUSE_CHAT_PROMPT_VERSION}, commit=${promptHash})...\n`
  );

  const results: EvalRowResult[] = [];

  for (const row of rows) {
    if (row.feature !== "house-chat") {
      const reason = `Unsupported feature "${row.feature}" (expected "house-chat").`;
      console.log(`[FAIL] ${row.id} — ${reason}`);
      results.push({ row, pass: false, reason, answerPreview: "" });
      continue;
    }

    let parsedInput: z.infer<typeof HouseChatInputSchema>;
    try {
      parsedInput = HouseChatInputSchema.parse(JSON.parse(row.input));
    } catch (err) {
      const reason = `Invalid CSV input JSON for HouseChatInputSchema: ${
        err instanceof Error ? err.message : String(err)
      }`;
      console.log(`[FAIL] ${row.id} — ${reason}`);
      results.push({ row, pass: false, reason, answerPreview: "" });
      continue;
    }

    const aiResult = await callWithRetry(() =>
      callGeminiStructured({
        systemInstruction: HOUSE_CHAT_SYSTEM_INSTRUCTION,
        prompt: buildHouseChatPrompt(parsedInput),
        responseSchema: HOUSE_CHAT_RESPONSE_SCHEMA,
        outputSchema: HouseChatOutputSchema,
      })
    );

    if (!aiResult.ok) {
      console.log(
        `[FAIL] ${row.id} (${row.length} | ${row.difficulty} | ${row.ambiguity}) — ${aiResult.error}`
      );
      results.push({
        row,
        pass: false,
        reason: aiResult.error,
        answerPreview: "",
      });
      continue;
    }

    const judgment = await judgeOutput(row, aiResult.data);
    const statusLabel = judgment.pass ? "PASS" : "FAIL";
    console.log(
      `[${statusLabel}] ${row.id} (${row.length} | ${row.difficulty} | ${row.ambiguity}) — ${judgment.reason}`
    );

    results.push({
      row,
      pass: judgment.pass,
      reason: judgment.reason,
      answerPreview: aiResult.data.answer.slice(0, 140),
    });
  }

  const passedCount = results.filter((r) => r.pass).length;
  const pct = Math.round((passedCount / results.length) * 100);
  console.log(`\nTotal Score: ${passedCount}/${results.length} (${pct}%)`);

  const section = formatMarkdownSection({
    date: today,
    model,
    promptFile: promptRelative,
    promptVersion: HOUSE_CHAT_PROMPT_VERSION,
    promptHash,
    results,
  });

  if (!fs.existsSync(resultsPath)) {
    fs.writeFileSync(
      resultsPath,
      `# HouseFlow AI Evaluation Results\n\n${section}`,
      "utf8"
    );
  } else {
    fs.appendFileSync(resultsPath, `\n${section}`, "utf8");
  }

  console.log(`Appended results to ${path.relative(repoRoot, resultsPath)}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});

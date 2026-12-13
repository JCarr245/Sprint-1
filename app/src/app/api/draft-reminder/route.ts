import {
  DRAFT_REMINDER_RESPONSE_SCHEMA,
  DraftReminderInputSchema,
  DraftReminderOutputSchema,
} from "@/lib/aiSchemas";
import { handleGeminiPost } from "@/lib/geminiServer";
import {
  REMINDER_SYSTEM_INSTRUCTION,
  buildReminderPrompt,
} from "../../../../prompts/reminder-draft";

export const dynamic = "force-dynamic";

/** Server route that generates a non-passive-aggressive reminder draft via Gemini. */
export async function POST(request: Request) {
  return handleGeminiPost({
    request,
    inputSchema: DraftReminderInputSchema,
    outputSchema: DraftReminderOutputSchema,
    responseSchema: DRAFT_REMINDER_RESPONSE_SCHEMA,
    systemInstruction: REMINDER_SYSTEM_INSTRUCTION,
    buildPrompt: buildReminderPrompt,
  });
}

import {
  TASK_SUMMARY_RESPONSE_SCHEMA,
  TaskSummaryInputSchema,
  TaskSummaryOutputSchema,
} from "@/lib/aiSchemas";
import { handleGeminiPost } from "@/lib/geminiServer";
import {
  TASK_SUMMARY_SYSTEM_INSTRUCTION,
  buildTaskSummaryPrompt,
} from "../../../../prompts/task-summary";

export const dynamic = "force-dynamic";

/** Server route that summarizes today's completed tasks and this week's remaining tasks via Gemini. */
export async function POST(request: Request) {
  return handleGeminiPost({
    request,
    inputSchema: TaskSummaryInputSchema,
    outputSchema: TaskSummaryOutputSchema,
    responseSchema: TASK_SUMMARY_RESPONSE_SCHEMA,
    systemInstruction: TASK_SUMMARY_SYSTEM_INSTRUCTION,
    buildPrompt: buildTaskSummaryPrompt,
  });
}

import {
  HOUSE_CHAT_RESPONSE_SCHEMA,
  HouseChatInputSchema,
  HouseChatOutputSchema,
} from "@/lib/aiSchemas";
import { handleGeminiPost } from "@/lib/geminiServer";
import {
  HOUSE_CHAT_SYSTEM_INSTRUCTION,
  buildHouseChatPrompt,
} from "../../../../prompts/house-chat";

export const dynamic = "force-dynamic";

/** Server route that answers roommate questions about the house using Gemini and Zod validation. */
export async function POST(request: Request) {
  return handleGeminiPost({
    request,
    inputSchema: HouseChatInputSchema,
    outputSchema: HouseChatOutputSchema,
    responseSchema: HOUSE_CHAT_RESPONSE_SCHEMA,
    systemInstruction: HOUSE_CHAT_SYSTEM_INSTRUCTION,
    buildPrompt: buildHouseChatPrompt,
  });
}

import { z } from "zod";

export const ReminderCategorySchema = z.enum([
  "dishes",
  "garbage",
  "chore",
  "supply",
]);

export const ReminderToneSchema = z.enum(["friendly", "casual", "direct"]);

export type ReminderTone = z.infer<typeof ReminderToneSchema>;
export type ReminderCategory = z.infer<typeof ReminderCategorySchema>;

export const DraftReminderInputSchema = z.object({
  category: ReminderCategorySchema,
  targetLabel: z.string().trim().min(1).max(60),
  itemTitle: z.string().trim().min(1).max(160),
  contextDetail: z.string().trim().min(1).max(200),
  tone: ReminderToneSchema.default("friendly"),
  extraNote: z.string().trim().max(240).optional(),
});

export type DraftReminderInput = z.infer<typeof DraftReminderInputSchema>;

export const DraftReminderOutputSchema = z.object({
  draft: z.string().trim().min(1).max(1500),
  toneUsed: ReminderToneSchema,
});

export type DraftReminderOutput = z.infer<typeof DraftReminderOutputSchema>;

export const TaskSummaryInputSchema = z.object({
  weekNumber: z.number().int().min(1).max(520),
  completedToday: z.array(z.string().trim().min(1).max(200)).max(50),
  remainingThisWeek: z.array(z.string().trim().min(1).max(200)).max(50),
});

export type TaskSummaryInput = z.infer<typeof TaskSummaryInputSchema>;

export const TaskSummaryOutputSchema = z.object({
  completedTodaySummary: z.string().trim().min(1).max(1500),
  remainingThisWeekSummary: z.string().trim().min(1).max(1500),
});

export type TaskSummaryOutput = z.infer<typeof TaskSummaryOutputSchema>;

export const HouseChatTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().trim().min(1).max(1500),
});

export const HouseChatContextSchema = z.object({
  householdName: z.string().trim().min(1).max(80),
  weekNumber: z.number().int().min(1).max(520),
  activeMemberLabel: z.string().trim().min(1).max(60),
  memberLabels: z.array(z.string().trim().min(1).max(60)).max(20),
  garbageDayName: z.string().trim().min(1).max(20),
  garbageDue: z.boolean(),
  trashCompletedBy: z.string().trim().min(1).max(60).nullable(),
  activeDishes: z.array(z.string().trim().min(1).max(200)).max(30),
  chores: z.array(z.string().trim().min(1).max(200)).max(40),
  supplies: z.array(z.string().trim().min(1).max(200)).max(40),
  repairs: z.array(z.string().trim().min(1).max(200)).max(40),
  rules: z.array(z.string().trim().min(1).max(200)).max(40),
  inAppReminders: z.array(z.string().trim().min(1).max(300)).max(20),
});

export const HouseChatInputSchema = z.object({
  question: z.string().trim().min(1).max(500),
  history: z.array(HouseChatTurnSchema).max(10).optional(),
  houseContext: HouseChatContextSchema,
});

export type HouseChatInput = z.infer<typeof HouseChatInputSchema>;

export const HouseChatOutputSchema = z.object({
  answer: z.string().trim().min(1).max(2000),
  referencedItems: z.array(z.string().trim().min(1).max(160)).max(6),
});

export type HouseChatOutput = z.infer<typeof HouseChatOutputSchema>;

export const AiErrorCodeSchema = z.enum([
  "missing_api_key",
  "api_error",
  "invalid_schema",
  "invalid_request",
]);

export type AiErrorCode = z.infer<typeof AiErrorCodeSchema>;

export const AiErrorResponseSchema = z.object({
  error: z.string().min(1),
  code: AiErrorCodeSchema,
});

export type AiErrorResponse = z.infer<typeof AiErrorResponseSchema>;

export interface InAppReminder {
  id: string;
  targetLabel: string;
  itemTitle: string;
  message: string;
  createdByLabel: string;
  createdAt: string;
}

/** Gemini JSON Schema for structured reminder draft output. */
export const DRAFT_REMINDER_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    draft: {
      type: "STRING",
      description:
        "A warm, non-passive-aggressive 1-3 sentence first-draft reminder message.",
    },
    toneUsed: {
      type: "STRING",
      enum: ["friendly", "casual", "direct"],
      description: "The tone applied in the reminder message.",
    },
  },
  required: ["draft", "toneUsed"],
} as const;

/** Gemini JSON Schema for structured daily and weekly summary output. */
export const TASK_SUMMARY_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    completedTodaySummary: {
      type: "STRING",
      description:
        "1-2 encouraging sentences summarizing tasks completed today.",
    },
    remainingThisWeekSummary: {
      type: "STRING",
      description:
        "1-3 clear, calm sentences summarizing tasks still left to complete this week.",
    },
  },
  required: ["completedTodaySummary", "remainingThisWeekSummary"],
} as const;

/** Gemini JSON Schema for structured house chat output. */
export const HOUSE_CHAT_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    answer: {
      type: "STRING",
      description:
        "Clear, friendly answer grounded strictly in the provided house_state data.",
    },
    referencedItems: {
      type: "ARRAY",
      items: { type: "STRING" },
      description:
        "Up to 6 short labels of specific chores, dishes, supplies, repairs, or events referenced in the answer.",
    },
  },
  required: ["answer", "referencedItems"],
} as const;

/** Deterministic non-AI fallback answer used if the house chat API call fails. */
export function buildFallbackHouseChatAnswer(
  input: HouseChatInput
): HouseChatOutput {
  const { houseContext } = input;
  const parts: string[] = [
    `${houseContext.householdName} (Week ${houseContext.weekNumber}): ${houseContext.activeDishes.length} active dish item(s), ${houseContext.chores.length} tracked chore(s), and garbage pickup on ${houseContext.garbageDayName}.`,
  ];
  if (houseContext.garbageDue && !houseContext.trashCompletedBy) {
    parts.push("Trash bins still need to go out tonight.");
  }
  const lowOrOut = houseContext.supplies.filter(
    (s) => s.includes("(low)") || s.includes("(out)")
  );
  if (lowOrOut.length > 0) {
    parts.push(`Supplies needing restock: ${lowOrOut.join("; ")}.`);
  }
  return {
    answer: parts.join(" "),
    referencedItems: [
      `Trash: ${houseContext.garbageDayName}`,
      ...lowOrOut.slice(0, 3),
    ],
  };
}

/** Deterministic non-AI fallback draft used if the user chooses a template after an API error. */
export function buildFallbackReminderDraft(input: DraftReminderInput): string {
  const noteSuffix = input.extraNote?.trim()
    ? ` (${input.extraNote.trim()})`
    : "";

  switch (input.category) {
    case "dishes":
      return `Hey ${input.targetLabel}, quick heads up that "${input.itemTitle}" is still in the sink (${input.contextDetail})${noteSuffix}. Mind clearing it when you get a chance? Thanks!`;
    case "garbage":
      return `Hey everyone, quick reminder for ${input.itemTitle} (${input.contextDetail})${noteSuffix} — thanks for helping get the bins out!`;
    case "chore":
      return `Hey ${input.targetLabel}, friendly check-in on "${input.itemTitle}" (${input.contextDetail})${noteSuffix} whenever you have a free window this week!`;
    case "supply":
      return `Heads up house — "${input.itemTitle}" is ${input.contextDetail}${noteSuffix}. Anyone heading by a store who could pick some up?`;
  }
}

/** Deterministic non-AI fallback summary used if the AI summary call fails. */
export function buildFallbackTaskSummary(
  input: TaskSummaryInput
): TaskSummaryOutput {
  const completedTodaySummary =
    input.completedToday.length === 0
      ? "No tasks have been marked completed today yet."
      : `Completed today (${input.completedToday.length}): ${input.completedToday.join("; ")}.`;

  const remainingThisWeekSummary =
    input.remainingThisWeek.length === 0
      ? `Everything tracked for Week ${input.weekNumber} is caught up!`
      : `Still left for Week ${input.weekNumber} (${input.remainingThisWeek.length}): ${input.remainingThisWeek.join("; ")}.`;

  return {
    completedTodaySummary,
    remainingThisWeekSummary,
  };
}

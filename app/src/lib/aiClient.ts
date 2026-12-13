import { z } from "zod";
import {
  AiErrorCode,
  AiErrorResponseSchema,
  HouseChatInput,
  InAppReminder,
  TaskSummaryInput,
} from "./aiSchemas";
import { DAY_NAMES, formatElapsed, isGarbageNight } from "./logic";
import {
  Chore,
  DayOfWeek,
  DishEntry,
  HouseRule,
  RepairIssue,
  SupplyItem,
} from "./types";

export type AiClientResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: AiErrorCode; error: string };

/** Sends a JSON POST request to an AI API route and validates both success and error responses with Zod. */
export async function postAiRoute<TInput, TOutput>(
  url: string,
  payload: TInput,
  outputSchema: z.ZodType<TOutput>
): Promise<AiClientResult<TOutput>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
  } catch {
    return {
      ok: false,
      code: "api_error",
      error: "Could not connect to the AI service. Check your connection and try again.",
    };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return {
      ok: false,
      code: "invalid_schema",
      error: "The server returned unexpected non-JSON data. Please try again.",
    };
  }

  if (!response.ok) {
    const parsedErr = AiErrorResponseSchema.safeParse(body);
    if (parsedErr.success) {
      return {
        ok: false,
        code: parsedErr.data.code,
        error: parsedErr.data.error,
      };
    }
    return {
      ok: false,
      code: "api_error",
      error: `AI request failed with status ${response.status}. Please try again.`,
    };
  }

  const parsedOutput = outputSchema.safeParse(body);
  if (!parsedOutput.success) {
    return {
      ok: false,
      code: "invalid_schema",
      error: "The AI response did not match the expected format. Please try again.",
    };
  }

  return { ok: true, data: parsedOutput.data };
}

function isSameLocalDay(isoString: string | null, nowMs: number): boolean {
  if (!isoString) return false;
  const parsed = Date.parse(isoString);
  if (Number.isNaN(parsed)) return false;
  const a = new Date(parsed);
  const b = new Date(nowMs);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Builds structured daily-completed and weekly-remaining task lists from live HouseFlow state. */
export function buildTaskSummaryPayload(params: {
  dishes: DishEntry[];
  chores: Chore[];
  rules: HouseRule[];
  garbageDay: DayOfWeek;
  garbageDue: boolean;
  trashCompletedBy: string | null;
  weekNumber: number;
  nowMs: number;
}): TaskSummaryInput {
  const {
    dishes,
    chores,
    rules,
    garbageDay,
    garbageDue,
    trashCompletedBy,
    weekNumber,
    nowMs,
  } = params;

  const completedToday: string[] = [];
  for (const dish of dishes) {
    if (isSameLocalDay(dish.clearedAt, nowMs)) {
      completedToday.push(`Cleared "${dish.description}" (${dish.loggedByLabel})`);
    }
  }
  for (const chore of chores) {
    if (chore.status === "completed" && isSameLocalDay(chore.completedAt, nowMs)) {
      completedToday.push(`Completed "${chore.title}" (${chore.assignedToLabel})`);
    }
  }
  if (trashCompletedBy) {
    completedToday.push(`Trash bins taken out (${trashCompletedBy})`);
  }
  const checkedRulesToday = rules.filter(
    (rule) => rule.checked && isSameLocalDay(rule.lastCheckedAt, nowMs)
  );
  if (checkedRulesToday.length > 0) {
    completedToday.push(
      `${checkedRulesToday.length} house rule${checkedRulesToday.length === 1 ? "" : "s"} checked`
    );
  }

  const remainingThisWeek: string[] = [];
  for (const chore of chores) {
    if (chore.status !== "completed") {
      remainingThisWeek.push(
        `${chore.title} — ${chore.assignedToLabel} (${chore.status.replace("_", " ")})`
      );
    }
  }
  const activeDishes = dishes.filter((d) => d.clearedAt === null);
  for (const dish of activeDishes) {
    remainingThisWeek.push(`Sink dishes: ${dish.description} (${dish.loggedByLabel})`);
  }
  const showGarbagePending =
    (garbageDue || isGarbageNight(garbageDay, nowMs)) && !trashCompletedBy;
  if (showGarbagePending) {
    remainingThisWeek.push(`Trash bins out before ${DAY_NAMES[garbageDay]} pickup`);
  }

  return {
    weekNumber,
    completedToday: completedToday.slice(0, 50),
    remainingThisWeek: remainingThisWeek.slice(0, 50),
  };
}

/** Builds a privacy-safe live snapshot of HouseFlow state for the House Chat AI route. */
export function buildHouseChatContext(params: {
  householdName: string;
  weekNumber: number;
  activeMemberLabel: string;
  memberLabels: string[];
  garbageDay: DayOfWeek;
  garbageDue: boolean;
  trashCompletedBy: string | null;
  dishes: DishEntry[];
  chores: Chore[];
  supplies: SupplyItem[];
  repairs: RepairIssue[];
  rules: HouseRule[];
  inAppReminders: InAppReminder[];
  nowMs: number;
}): HouseChatInput["houseContext"] {
  const {
    householdName,
    weekNumber,
    activeMemberLabel,
    memberLabels,
    garbageDay,
    garbageDue,
    trashCompletedBy,
    dishes,
    chores,
    supplies,
    repairs,
    rules,
    inAppReminders,
    nowMs,
  } = params;

  return {
    householdName: householdName.trim() || "HouseFlow Home",
    weekNumber,
    activeMemberLabel: activeMemberLabel.trim() || "Housemate",
    memberLabels: memberLabels
      .map((m) => m.trim())
      .filter(Boolean)
      .slice(0, 20),
    garbageDayName: DAY_NAMES[garbageDay],
    garbageDue,
    trashCompletedBy: trashCompletedBy?.trim() || null,
    activeDishes: dishes
      .filter((d) => d.clearedAt === null)
      .slice(0, 30)
      .map(
        (d) =>
          `${d.description.trim() || "Dirty dishes"} — left by ${d.loggedByLabel} (${formatElapsed(d.createdAt, nowMs)})`
      ),
    chores: chores.slice(0, 40).map((c) => {
      const rotationTag = c.isWeeklyRotation ? "weekly" : "extra";
      return `${c.title} [${c.area}, ${rotationTag}] — ${c.assignedToLabel || "Unassigned"} (${c.status.replace("_", " ")})`;
    }),
    supplies: supplies.slice(0, 40).map((s) => {
      const noteText = s.note.trim() ? ` - ${s.note.trim()}` : "";
      return `${s.name} (${s.status})${noteText}`;
    }),
    repairs: repairs
      .slice(0, 40)
      .map((r) => `${r.title} at ${r.location} (${r.status})`),
    rules: rules
      .slice(0, 40)
      .map((r) => `${r.title} (${r.checked ? "checked" : "pending"})`),
    inAppReminders: inAppReminders
      .slice(0, 20)
      .map((rem) => `For ${rem.targetLabel}: ${rem.message}`),
  };
}

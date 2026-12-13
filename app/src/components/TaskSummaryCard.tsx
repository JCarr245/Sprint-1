"use client";

import { useState } from "react";
import { buildTaskSummaryPayload, postAiRoute } from "@/lib/aiClient";
import {
  TaskSummaryOutput,
  TaskSummaryOutputSchema,
  buildFallbackTaskSummary,
} from "@/lib/aiSchemas";
import { Chore, DayOfWeek, DishEntry, HouseRule } from "@/lib/types";

interface TaskSummaryCardProps {
  dishes: DishEntry[];
  chores: Chore[];
  rules: HouseRule[];
  garbageDay: DayOfWeek;
  garbageDue: boolean;
  trashCompletedBy: string | null;
  weekNumber: number;
  nowMs: number;
}

/** On-demand AI card summarizing today's completed tasks and this week's remaining tasks. */
export default function TaskSummaryCard({
  dishes,
  chores,
  rules,
  garbageDay,
  garbageDue,
  trashCompletedBy,
  weekNumber,
  nowMs,
}: TaskSummaryCardProps) {
  const [summary, setSummary] = useState<TaskSummaryOutput | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleSummarize() {
    setLoading(true);
    setErrorMsg(null);
    setCopied(false);

    const payload = buildTaskSummaryPayload({
      dishes,
      chores,
      rules,
      garbageDay,
      garbageDue,
      trashCompletedBy,
      weekNumber,
      nowMs,
    });

    const result = await postAiRoute(
      "/api/task-summary",
      payload,
      TaskSummaryOutputSchema
    );

    setLoading(false);

    if (!result.ok) {
      setErrorMsg(result.error);
      return;
    }

    setSummary(result.data);
  }

  function handleUseLocalSummary() {
    const payload = buildTaskSummaryPayload({
      dishes,
      chores,
      rules,
      garbageDay,
      garbageDue,
      trashCompletedBy,
      weekNumber,
      nowMs,
    });
    setSummary(buildFallbackTaskSummary(payload));
    setErrorMsg(null);
  }

  async function handleCopySummary() {
    if (!summary) return;
    const text = `Done today: ${summary.completedTodaySummary}\n\nLeft this week: ${summary.remainingThisWeekSummary}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopied(true);
    } catch {
      setErrorMsg("Could not copy summary automatically.");
    }
  }

  return (
    <div
      aria-label="Daily and weekly task summary"
      className="rounded-2xl border border-gray-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[13px] font-bold">Today &amp; Week Recap</h2>
          <p className="text-[11px] text-gray-500 dark:text-slate-400">
            AI summary of wins today and tasks left this week
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void handleSummarize()}
          className="shrink-0 rounded-lg bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-400 dark:text-teal-950"
        >
          {loading ? "Summarizing..." : summary ? "Refresh" : "Summarize"}
        </button>
      </div>

      {loading && (
        <div
          role="status"
          aria-live="polite"
          className="mt-2.5 rounded-xl bg-teal-50 px-3 py-2 text-xs text-teal-900 dark:bg-teal-950/60 dark:text-teal-200"
        >
          Summarizing today &amp; this week...
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mt-2.5 space-y-1.5 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-900 dark:bg-red-950/60 dark:text-red-200"
        >
          <p>{errorMsg}</p>
          <button
            type="button"
            onClick={handleUseLocalSummary}
            className="rounded-lg border border-red-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-900 hover:bg-red-50 dark:border-red-700 dark:bg-slate-900 dark:text-red-200"
          >
            Show Local Summary
          </button>
        </div>
      )}

      {summary && !loading && (
        <div className="mt-2.5 space-y-2 rounded-xl bg-gray-50 p-2.5 text-xs dark:bg-slate-900/70">
          <div>
            <span className="font-semibold text-teal-800 dark:text-teal-300">
              Done today:{" "}
            </span>
            <span>{summary.completedTodaySummary}</span>
          </div>
          <div>
            <span className="font-semibold text-amber-800 dark:text-amber-300">
              Left this week:{" "}
            </span>
            <span>{summary.remainingThisWeekSummary}</span>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleCopySummary()}
              className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-300"
            >
              {copied ? "Copied!" : "Copy Summary"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { buildHouseChatContext, postAiRoute } from "@/lib/aiClient";
import {
  HouseChatInput,
  HouseChatOutputSchema,
  InAppReminder,
  buildFallbackHouseChatAnswer,
} from "@/lib/aiSchemas";
import {
  Chore,
  DayOfWeek,
  DishEntry,
  HouseRule,
  RepairIssue,
  SupplyItem,
} from "@/lib/types";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  referencedItems?: string[];
}

const STARTER_QUESTIONS = [
  "What needs to get done today?",
  "What do you recommend for the house?",
  "What supplies are low?",
  "When is trash night?",
];

interface HouseChatCardProps {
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
}

/** Interactive chat card on Today where roommates ask Gemini questions about house tasks and events. */
export default function HouseChatCard({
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
}: HouseChatCardProps) {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedInput, setLastFailedInput] = useState<HouseChatInput | null>(
    null
  );

  function buildCurrentInput(text: string): HouseChatInput {
    return {
      question: text,
      history: messages.slice(-8).map((m) => ({
        role: m.role,
        text: m.text,
      })),
      houseContext: buildHouseChatContext({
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
      }),
    };
  }

  async function askQuestion(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    const payload = buildCurrentInput(trimmed);
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}-${Math.random()}`,
      role: "user",
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setQuestion("");
    setLoading(true);
    setErrorMsg(null);
    setLastFailedInput(null);

    const result = await postAiRoute(
      "/api/house-chat",
      payload,
      HouseChatOutputSchema
    );

    setLoading(false);

    if (!result.ok) {
      setErrorMsg(result.error);
      setLastFailedInput(payload);
      return;
    }

    const assistantMsg: ChatMessage = {
      id: `assistant-${Date.now()}-${Math.random()}`,
      role: "assistant",
      text: result.data.answer,
      referencedItems: result.data.referencedItems,
    };
    setMessages((prev) => [...prev, assistantMsg]);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void askQuestion(question);
  }

  function handleUseLocalFallback() {
    if (!lastFailedInput) return;
    const fallback = buildFallbackHouseChatAnswer(lastFailedInput);
    setMessages((prev) => [
      ...prev,
      {
        id: `fallback-${Date.now()}-${Math.random()}`,
        role: "assistant",
        text: fallback.answer,
        referencedItems: fallback.referencedItems,
      },
    ]);
    setErrorMsg(null);
    setLastFailedInput(null);
  }

  return (
    <div
      aria-label="Ask HouseFlow AI"
      className="rounded-2xl border border-gray-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[13px] font-bold">Ask HouseFlow AI</h2>
          <p className="text-[11px] text-gray-500 dark:text-slate-400">
            Ask about chores, dishes, trash night, supplies, or repairs
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setMessages([]);
              setErrorMsg(null);
              setLastFailedInput(null);
            }}
            className="text-[11px] font-semibold text-gray-500 hover:underline dark:text-slate-400"
          >
            Clear
          </button>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {STARTER_QUESTIONS.map((starter) => (
          <button
            key={starter}
            type="button"
            disabled={loading}
            onClick={() => void askQuestion(starter)}
            className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[10px] font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-50 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200"
          >
            {starter}
          </button>
        ))}
      </div>

      {messages.length > 0 && (
        <div
          aria-label="House chat messages"
          className="mt-2.5 max-h-60 space-y-2 overflow-y-auto rounded-xl bg-gray-50 p-2.5 dark:bg-slate-900/70"
        >
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={
                msg.role === "user"
                  ? "ml-6 rounded-xl bg-teal-700 px-2.5 py-1.5 text-xs text-white dark:bg-teal-500 dark:text-teal-950"
                  : "mr-4 rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              }
            >
              <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
              {msg.referencedItems && msg.referencedItems.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {msg.referencedItems.map((item) => (
                    <span
                      key={item}
                      className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-600 dark:bg-slate-700 dark:text-slate-300"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {loading && (
        <div
          role="status"
          aria-live="polite"
          className="mt-2 rounded-xl bg-teal-50 px-3 py-1.5 text-xs text-teal-900 dark:bg-teal-950/60 dark:text-teal-200"
        >
          Thinking about the house...
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mt-2 space-y-1.5 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-900 dark:bg-red-950/60 dark:text-red-200"
        >
          <p>{errorMsg}</p>
          {lastFailedInput && (
            <button
              type="button"
              onClick={handleUseLocalFallback}
              className="rounded-lg border border-red-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-900 hover:bg-red-50 dark:border-red-700 dark:bg-slate-900 dark:text-red-200"
            >
              Show Local Answer
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-2.5 flex gap-1.5">
        <input
          type="text"
          aria-label="Ask a question about the house"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about chores, supplies, trash..."
          maxLength={500}
          disabled={loading}
          className="flex-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length === 0}
          className="rounded-lg bg-teal-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-400 dark:text-teal-950"
        >
          {loading ? "..." : "Ask"}
        </button>
      </form>
    </div>
  );
}

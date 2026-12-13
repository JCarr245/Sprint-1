"use client";

import { useCallback, useEffect, useState } from "react";
import { postAiRoute } from "@/lib/aiClient";
import {
  DraftReminderInput,
  DraftReminderOutputSchema,
  ReminderTone,
  buildFallbackReminderDraft,
} from "@/lib/aiSchemas";

const TONE_OPTIONS: { value: ReminderTone; label: string }[] = [
  { value: "friendly", label: "Warm & Friendly" },
  { value: "casual", label: "Casual" },
  { value: "direct", label: "Clear & Direct" },
];

interface DraftReminderModalProps {
  target: DraftReminderInput;
  onClose: () => void;
  onPostInApp: (message: string, targetLabel: string, itemTitle: string) => void;
}

/** Modal implementing the Draft pattern: AI generates a non-passive-aggressive message the user edits before copying or posting in-app. */
export default function DraftReminderModal({
  target,
  onClose,
  onPostInApp,
}: DraftReminderModalProps) {
  const [tone, setTone] = useState<ReminderTone>(target.tone ?? "friendly");
  const [extraNote, setExtraNote] = useState(target.extraNote ?? "");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const generateDraft = useCallback(
    async (selectedTone: ReminderTone, noteValue: string) => {
      setLoading(true);
      setErrorMsg(null);
      setCopied(false);

      const payload: DraftReminderInput = {
        ...target,
        tone: selectedTone,
        extraNote: noteValue.trim() || undefined,
      };

      const result = await postAiRoute(
        "/api/draft-reminder",
        payload,
        DraftReminderOutputSchema
      );

      setLoading(false);

      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }

      setDraft(result.data.draft);
    },
    [target]
  );

  useEffect(() => {
    void generateDraft(tone, extraNote);
    // Run initial draft when the target item changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  function handleToneSelect(nextTone: ReminderTone) {
    setTone(nextTone);
    void generateDraft(nextTone, extraNote);
  }

  function handleUseTemplate() {
    setDraft(
      buildFallbackReminderDraft({
        ...target,
        tone,
        extraNote: extraNote.trim() || undefined,
      })
    );
    setErrorMsg(null);
  }

  async function handleCopy() {
    const text = draft.trim();
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopied(true);
    } catch {
      setErrorMsg("Could not copy automatically. You can select and copy the text manually.");
    }
  }

  function handlePostInApp() {
    const text = draft.trim();
    if (!text) return;
    onPostInApp(text, target.targetLabel, target.itemTitle);
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Draft Reminder"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3 sm:items-center"
    >
      <div className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold">Draft Reminder</h2>
            <p className="text-[11px] text-gray-500 dark:text-slate-400">
              For {target.targetLabel} · {target.itemTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-gray-500 hover:text-gray-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            Cancel
          </button>
        </div>

        <div className="mt-3">
          <span className="block text-[11px] font-semibold text-gray-600 dark:text-slate-300">
            Tone
          </span>
          <div className="mt-1 grid grid-cols-3 gap-1.5">
            {TONE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={loading}
                onClick={() => handleToneSelect(opt.value)}
                className={
                  tone === opt.value
                    ? "rounded-lg bg-teal-700 px-2 py-1.5 text-[11px] font-semibold text-white dark:bg-teal-400 dark:text-teal-950"
                    : "rounded-lg border border-gray-200 bg-gray-50 px-2 py-1.5 text-[11px] font-semibold text-gray-700 hover:bg-gray-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2.5">
          <label
            htmlFor="draft-extra-note"
            className="block text-[11px] font-semibold text-gray-600 dark:text-slate-300"
          >
            Optional context
          </label>
          <input
            id="draft-extra-note"
            type="text"
            value={extraNote}
            onChange={(e) => setExtraNote(e.target.value)}
            placeholder="e.g., Need the sink clear by 6pm"
            maxLength={240}
            className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        {loading && (
          <div
            role="status"
            aria-live="polite"
            className="mt-3 rounded-xl bg-teal-50 px-3 py-2 text-xs font-medium text-teal-900 dark:bg-teal-950/60 dark:text-teal-200"
          >
            Drafting reminder...
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-3 space-y-1.5 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-900 dark:bg-red-950/60 dark:text-red-200"
          >
            <p>{errorMsg}</p>
            <button
              type="button"
              onClick={handleUseTemplate}
              className="rounded-lg border border-red-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-900 hover:bg-red-50 dark:border-red-700 dark:bg-slate-900 dark:text-red-200"
            >
              Use Quick Template
            </button>
          </div>
        )}

        <div className="mt-3">
          <label
            htmlFor="reminder-draft-textarea"
            className="block text-[11px] font-semibold text-gray-600 dark:text-slate-300"
          >
            Edit before sending or posting
          </label>
          <textarea
            id="reminder-draft-textarea"
            aria-label="Reminder draft"
            rows={4}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setCopied(false);
            }}
            placeholder="Your first-draft reminder will appear here..."
            className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs leading-relaxed dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void generateDraft(tone, extraNote)}
            className="rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
          >
            Regenerate
          </button>

          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={loading || draft.trim().length === 0}
              onClick={() => void handleCopy()}
              className="rounded-xl border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-50 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-200"
            >
              {copied ? "Copied!" : "Copy Message"}
            </button>
            <button
              type="button"
              disabled={loading || draft.trim().length === 0}
              onClick={handlePostInApp}
              className="rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-400 dark:text-teal-950"
            >
              Post In-App
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

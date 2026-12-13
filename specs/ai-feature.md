# HouseFlow AI Feature Spec: Non-Passive-Aggressive Reminder Drafter & Daily/Weekly Summary

## Intent & Patterns: Draft + Summarize
HouseFlow helps off-campus student roommates coordinate dishes, weekly chores, garbage nights, and shared supplies without nagging or passive-aggressive group texts ([specs/v1-spec.md](v1-spec.md), [discovery/requirements.md](../discovery/requirements.md)). Even with shared task tracking, roommates still need a calm way to nudge each other when a task hasn't been finished yet, and a quick way to see what actually got done today versus what is still left for the week.

This feature pairs two human-friendly AI patterns:
1. **Draft pattern (for uncompleted tasks):** **Write a first-draft, non-passive-aggressive reminder message that the user edits before sending.** The AI never blasts messages automatically; it drafts warm, matter-of-fact wording that the user reviews and edits first.
2. **Summarize pattern (for daily & weekly progress):** **Summarize the tasks completed today alongside the tasks still left to complete for the week.** Gives roommates a quick, positive check-in without scrolling through every tab.

*(Delivery decision: **Draft + Copy** combined with an optional **In-App Reminder Banner**—see **How Reminders Are Delivered** below.)*

---

## How It Will Be Implemented in HouseFlow

### Architecture & API Key Handling
- **Server-side API routes:** Add Next.js Route Handlers (for example `app/src/app/api/draft-reminder/route.ts` and `app/src/app/api/task-summary/route.ts`, or one shared AI route) running on the server and calling the **Google Gemini API** using `GEMINI_API_KEY` from `app/.env.local`.
- **Secrets safety (`AGENTS.md`):** `GEMINI_API_KEY` stays strictly server-side (never prefixed with `NEXT_PUBLIC_`, never sent to the browser, and never committed to git).
- **Privacy by design (`NFR-1`):** Only household display labels/initials (such as `loggedByLabel` or `assignedToLabel`) and task details are sent to Gemini—never real names, email addresses, phone numbers, or student IDs.

### Where It Lives in the UI
- **Today tab (`app/src/components/TodayTab.tsx`):**
  - **Daily & Weekly AI Recap card:** A collapsible or on-demand summary card ("Today's Wins & Week Ahead") with a **Summarize** button that recaps what the house finished today and what weekly tasks remain open, with quick **Draft Reminder** buttons next to unfinished tasks.
  - **Draft Reminder buttons** on uncompleted items:
    - Active or overdue dirty dish entries (`DishEntry`, especially when `isDishReminderActive` is true after 2 hours)
    - The **Trash Tonight** banner when `garbageDue` is true and `trashCompletedBy` is null
    - Uncompleted chores (`Chore` with status `open` or `in_progress`)
- **Supplies tab (`app/src/components/SuppliesTab.tsx`):** Optional **Draft Reminder** action on `SupplyItem` cards marked `low` or `out` so a housemate can quickly ask who is heading to the store.
- **Draft Modal / Drawer:** Tapping **Draft Reminder** opens a lightweight mobile panel with:
  1. A **Tone** selector (`Warm & Friendly` default, `Casual`, `Clear & Direct` — all prompted to avoid guilt-tripping or passive-aggressive phrasing)
  2. An editable `<textarea>` pre-filled with the Gemini draft
  3. **Copy Message** (copies the edited text to paste into the house group chat/SMS), **Post In-App Reminder** (saves the edited reminder so it appears as a gentle banner on the **Today** tab for the household), **Regenerate**, and **Cancel** buttons

### How Reminders Are Delivered (Chosen Design: A + B)
HouseFlow combines two zero-cost, privacy-safe delivery options:
1. **Copy to Group Chat (Option A):** After reviewing/editing the Gemini draft, the user taps **Copy Message** and pastes it into iMessage, GroupMe, WhatsApp, or Discord.
2. **In-App Reminder Banner (Option B):** Or the user taps **Post In-App Reminder** to display the edited message as a calm, dismissible banner on the **Today** tab (synced via Supabase to housemates' screens using display labels only, with no phone numbers or external SMS required).
- *Not chosen for v1:* Automated external SMS/push notifications (Option C), because they require third-party messaging services and storing real phone numbers/emails (`NFR-1`, `NFR-5`).

---

## What Goes In (Inputs)

### 1. Reminder Drafter (`/api/draft-reminder`)
When the user taps **Draft Reminder** on an unfinished task, the client sends a structured JSON payload using data from `HouseFlowState` (`app/src/lib/types.ts`):

| Field | Type | Example | Source in App |
|---|---|---|---|
| `category` | `"dishes" \| "garbage" \| "chore" \| "supply"` | `"dishes"` | Which card/banner triggered the draft |
| `targetLabel` | `string` | `"Alex"` or `"JR"` | `loggedByLabel`, `assignedToLabel`, or `"House"` (display label only, `NFR-1`) |
| `itemTitle` | `string` | `"Skillet and mixing bowl"` or `"Kitchen & Fridge"` | `dish.description`, `chore.title`, `supply.name`, or `"Trash & Recycling Bins"` |
| `contextDetail` | `string` | `"In sink for 3h 20m"` / `"Pickup Tuesday morning"` / `"Status: open"` | `formatElapsed`, `DAY_NAMES[garbageDay]`, `chore.status`, or `supply.status` + `supply.note` |
| `tone` | `"friendly" \| "casual" \| "direct"` | `"friendly"` | User selection in the Draft panel |
| `extraNote` | `string` (optional) | `"Need the sink by 6pm to cook dinner"` | Optional short note typed by the user |

### 2. Daily & Weekly Task Summary (`/api/task-summary`)
When the user taps **Summarize Today & This Week**, the client sends today's completed items and this week's remaining items:

| Field | Type | Example | Source in App |
|---|---|---|---|
| `completedToday` | `string[]` | `["Dishes cleared by JR", "Living Room vacuumed (Alex)", "Trash taken out (Sam)"]` | `dishes` with `clearedAt` today, `chores` with `completedAt` today, `rules` with `lastCheckedAt` today, `trashCompletedBy` |
| `remainingThisWeek` | `string[]` | `["Kitchen & Fridge — assigned to Alex (open)", "Bathroom Scrub — assigned to Sam (in_progress)"]` | `chores` where `status !== "completed"` (weekly rotation + added chores), plus active `dishes` / `garbageDue` if pending |
| `weekNumber` | `number` | `3` | `HouseFlowState.weekNumber` |

Before calling Gemini, the API routes validate required fields, enforce short character limits on text fields, and reject empty or unsupported inputs.

---

## What Comes Out (Outputs)

### 1. Non-Passive-Aggressive Reminder Draft
Gemini is instructed to write 1–3 short, natural sentences that assume good intent, focus on the practical task (not blame), and avoid guilt-tripping, sarcasm, or passive-aggressive phrasing:
```json
{
  "draft": "Hey Alex, quick heads up the skillet and mixing bowl are still in the sink—mind rinsing them before 6pm so I can cook dinner? Thanks!",
  "source": "gemini"
}
```

Example drafts by category:
- **Dirty dishes:** *"Hey JR, just a quick nudge on the pans in the sink from earlier whenever you have a free minute. Appreciate it!"*
- **Garbage night:** *"Hey everyone, trash pickup is tomorrow morning—can whoever is on trash tonight roll the bins out before bed?"*
- **Weekly chore:** *"Hey Sam, friendly check-in on the Kitchen & Fridge rotation for this week—let us know if you need a hand!"*
- **Low supply:** *"Heads up house—we're out of dish soap. Anyone heading near a store today who could grab one?"*

### 2. Daily & Weekly Progress Summary
Gemini returns a brief, upbeat two-part summary (easy to scan on a phone):
```json
{
  "summary": "Done today: JR cleared the sink dishes, Alex finished the Living Room, and Sam took the bins out.\n\nStill left this week: Kitchen & Fridge (Alex, open) and Bathroom Scrub (Sam, in progress).",
  "source": "gemini"
}
```

---

## What the User Does With It

### Reminder Draft Flow
1. **Trigger:** User taps **Draft Reminder** next to an uncompleted dish, trash alert, open chore, or low supply item.
2. **Review & Edit:** The generated non-passive-aggressive draft loads inside an editable `<textarea>`. The user can tweak the wording, adjust details, or switch tone (`Warm & Friendly` / `Casual` / `Clear & Direct`) and tap **Regenerate**.
3. **Copy or Post In-App (Human Decision):** Once satisfied, the user either taps **Copy Message** to paste into their group chat/SMS, or taps **Post In-App Reminder** to pin the edited message as a dismissible banner on the **Today** tab for roommates to see in HouseFlow.
4. **Discard Anytime:** Tapping **Cancel** closes the panel without copying, posting, or modifying any household tasks.

### Daily & Weekly Summary Flow
1. **Trigger:** User taps **Summarize Today & This Week** on the **Today** tab.
2. **Scan & Act:** User reads what the house finished today and what still needs to get done this week, then optionally taps **Draft Reminder** on any unfinished item (or copies the summary into the house chat).

---

## What Happens When the Model Is Wrong
Because both features keep a human in the loop and stay grounded in the app's real task state, errors are caught safely before they affect roommates:

1. **Wrong tone (sounds passive-aggressive, stiff, or awkward):**
   - The draft is never auto-sent. The user sees the text in the editable box, softens or edits a few words, or switches the tone chip and taps **Regenerate**.
2. **Inaccurate or hallucinated details (wrong label, wrong day, or invented completed/remaining tasks):**
   - The system prompt instructs Gemini to use *only* the supplied fields (`targetLabel`, `itemTitle`, `contextDetail`, `completedToday`, `remainingThisWeek`, `extraNote`) and never invent names or tasks.
   - Because the Draft panel and Summary card sit directly next to the live HouseFlow task lists, the user can immediately spot and edit any inaccuracy before copying or sharing.
3. **API outage, missing `GEMINI_API_KEY`, timeout, or rate limit:**
   - The server catches Gemini errors and returns a safe fallback without exposing secrets or stack traces.
   - For reminders, the UI **falls back to a deterministic local template** (e.g., `"Hey ${targetLabel}, quick friendly nudge on ${itemTitle} (${contextDetail}) when you have a chance — thanks!"`).
   - For summaries, the UI **falls back to a deterministic local count/list** built straight from `completedToday` and `remainingThisWeek`, with a brief note that AI formatting is unavailable.
4. **Untrusted text / prompt injection in task notes:**
   - User-entered fields (`itemTitle`, `contextDetail`, `extraNote`) are bounded in length and passed as structured data rather than instructions, and model output is rendered strictly as plain text (never executed or injected as HTML).

---

## Verification Plan
- **Unit tests (`npm test` in `app/`):** Test `/api/draft-reminder`, `/api/task-summary`, and the UI components using a mocked Gemini client to verify input validation, privacy (`NFR-1`: no email/ID fields passed), editable `<textarea>` behavior, clipboard copy action, and local template/summary fallbacks when Gemini fails.
- **Manual check in the running app:** Verify `GEMINI_API_KEY` is in `app/.env.local`, start `npm run dev`, test **Draft Reminder** and **Summarize Today & This Week** on the **Today** tab, edit a generated draft, and verify the fallback still works if the API fails.


---

## Cost Estimate (Measured from Eval Run)

Based on measuring all 12 cases in [specs/ai-eval.csv](ai-eval.csv) against **`gemini-3.5-flash-lite`** using [app/prompts/house-chat.ts](../app/prompts/house-chat.ts):

- **Measured token usage (12 eval cases):**
  - Total: `6,038` input tokens + `1,024` output tokens (`7,062` total, `thoughtsTokenCount = 0`)
  - Average per call: **503.17 input tokens** and **85.33 output tokens** (**588.50 total tokens**)
  - Observed range: `438 in / 32 out` (`EVAL-01`) to `679 in / 126 out` (`EVAL-08`)
- **Published standard paid-tier pricing (`gemini-3.5-flash-lite`):**
  - Input: **$0.30** per 1,000,000 tokens
  - Output (including thinking tokens): **$2.50** per 1,000,000 tokens
- **Estimated cost (at eval average, standard paid tier without caching):**
  - **Per call:** `$0.000151` input + `$0.000213` output = **~$0.000364** (~0.036¢ per call)
  - **Per month at 20 calls/day:**
    - 30-day month (600 calls): **$0.2186 (~$0.22/month)**
    - 31-day month (620 calls): **$0.2259 (~$0.23/month)**
  - **Upper bound (every call at heaviest case `EVAL-08`: `679 in / 126 out`):** `$0.000519` per call, or **~$0.31/month** (30 days)

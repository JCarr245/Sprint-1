# HouseFlow (`app/`) Data Flow

This document traces how data moves through **HouseFlow v1** when the app loads, when a user takes an action, and where that data lives today.

---

## 1. What Happens Step by Step When a User First Loads the App

1. **Server renders the initial HTML shell**
   - A request to `/` runs `RootLayout()` in `src/app/layout.tsx` and `HomePage()` in `src/app/page.tsx` on the Next.js server.
   - `layout.tsx` imports `src/app/globals.css` (Tailwind CSS) and sets up the HTML wrapper (`<html lang="en"><body>...</body></html>`).
   - `page.tsx` renders `<HouseFlowApp />` (`src/components/HouseFlowApp.tsx`).

2. **React initializes temporary default state (before browser storage is read)**
   - Inside `HouseFlowApp()` (`src/components/HouseFlowApp.tsx`), `useState<HouseFlowState>(() => createSeedState())` creates initial sample data in memory using `createSeedState()` (`src/lib/storage.ts`), and `hydrated` starts as `false`.
   - Because `createSeedState()` works without touching browser-only APIs, Next.js can safely pre-render the page without crashing on the server.

3. **Browser hydrates and loads saved data from `localStorage`**
   - Once the JavaScript bundle finishes loading in the browser, the first `useEffect` in `HouseFlowApp()` runs once (`[]`):
     - It calls `loadState()` in `src/lib/storage.ts`.
     - `loadState()` checks `if (typeof window === "undefined")` (returning seed state if not in a browser) and then reads `window.localStorage.getItem(HOUSEFLOW_STORAGE_KEY)` (key: `"houseflow_v1_state"`).
     - **On a true first visit** (`raw` is `null`, or JSON parsing fails), `loadState()` calls `createSeedState(nowMs)` to generate the default `Maple St. House` sample data.
     - **On repeat visits**, `loadState()` parses the saved JSON and normalizes fields like `preferences.activeTab` and `repairs`.
     - `HouseFlowApp()` stores the result via `setState(...)` and flips `setHydrated(true)`.

4. **Theme sync and saving back to `localStorage`**
   - When `state` and `hydrated` update, the second `useEffect` in `HouseFlowApp()` runs:
     - Because `hydrated` is now `true`, it calls `saveState(state)` (`src/lib/storage.ts`), writing the serialized JSON to `window.localStorage.setItem("houseflow_v1_state", JSON.stringify(state))`.
     - It toggles the `"dark"` CSS class on `document.documentElement` based on `state.preferences.theme`.

5. **UI renders the active tab**
   - `HouseFlowApp()` calculates helper values like `nowMs` and `garbageDue` (calling `isGarbageNight()` in `src/lib/logic.ts`).
   - Since `preferences.activeTab` defaults to `"today"`, it renders `<TodayTab />` (`src/components/TodayTab.tsx`) with props for `dishes`, `chores`, `rules`, `household.memberLabels`, and action callbacks.
   - `TodayTab()` calls pure helpers in `src/lib/logic.ts` (`isDishReminderActive()`, `formatElapsed()`, `getNextAssigneeLabel()`) to format and display the lists.

---

## 2. What Happens During a Main Action (Click → Save → Screen Update)

Because HouseFlow v1 has no backend API yet, **the entire loop happens in memory + `localStorage` inside the browser**.

### Example A: Tapping a Chore's Status Pill (`Open` → `In Progress` → `Completed`)
1. **User clicks the pill (`StatusPill.tsx`):**
   - In `TodayTab()` (`src/components/TodayTab.tsx`) or `ChoresTab()` (`src/components/ChoresTab.tsx`), the user clicks `<StatusPill />` (`src/components/StatusPill.tsx`).
   - Its `<button onClick={onClick}>` fires `() => onCycleChore(chore.id)`.
2. **Handler computes the next status (`HouseFlowApp.tsx` + `logic.ts`):**
   - `onCycleChore` invokes `handleCycleChore(choreId)` in `src/components/HouseFlowApp.tsx`.
   - `handleCycleChore()` calls `setState((prev) => ...)` and maps over `prev.chores`.
   - For the matching chore, it calls `cycleChoreStatus(c.status)` (`src/lib/logic.ts`), which advances `"open"` → `"in_progress"` → `"completed"` → `"open"`, and sets `completedAt` to `new Date().toISOString()` when `"completed"` (or `null` otherwise).
3. **React re-renders the UI:**
   - React updates `state` and re-renders `HouseFlowApp()` → `TodayTab()` → `StatusPill()`, which reads `STATUS_META[status]` to immediately show the updated badge text and colors.
4. **Effect saves to `localStorage` (`storage.ts`):**
   - Because `state` changed and `hydrated` is `true`, the second `useEffect` in `HouseFlowApp()` automatically calls `saveState(state)` (`src/lib/storage.ts`), saving the updated `HouseFlowState` JSON under `"houseflow_v1_state"` in `window.localStorage`.

### Example B: Logging Dirty Dishes (`+ Log Dirty Dishes or Chore`)
1. **Open modal:** Clicking `+ Log Dirty Dishes or Chore` in `TodayTab()` calls `onOpenQuickAdd("dish")` → `setQuickAddMode("dish")` in `HouseFlowApp()`, mounting `<QuickAddModal />` (`src/components/QuickAddModal.tsx`).
2. **Submit form:** Filling out the input and submitting runs `handleSubmit(e)` in `QuickAddModal.tsx`, which calls `onAddDish(trimmed)` and `onClose()`.
3. **Update state & close modal:** `handleAddDish(description)` in `HouseFlowApp.tsx` prepends a new `DishEntry` (with `id`, `loggedByLabel: prev.preferences.activeMemberLabel`, `createdAt`, `clearedAt: null`) into `state.dishes`, and `onClose()` sets `quickAddMode` back to `null`.
4. **Re-render & save:** `TodayTab()` re-renders with the new dish in **Dirty Dishes in Sink**, and the `useEffect` in `HouseFlowApp.tsx` calls `saveState(state)` to persist the updated array to `window.localStorage`.

---

## 3. Where Data Is Stored Today & What Is Lost If the Browser Is Cleared

### Where Data Lives Today
- **Storage location:** 100% inside the user's own browser using `window.localStorage` under a single key: **`"houseflow_v1_state"`** (`HOUSEFLOW_STORAGE_KEY` in `src/lib/storage.ts`).
- **Stored object (`HouseFlowState` in `src/lib/types.ts`):** One JSON string containing `household`, `dishes`, `chores`, `supplies`, `repairs`, `rules`, `preferences`, `weekNumber`, and `trashCompletedBy`.
- **No server/database yet:** There is no backend API or cloud database (e.g., Supabase) connected in v1, so nothing leaves the user's device.

### What Would Be Lost If the User Cleared Browser Data / `localStorage`
Clearing site data or `localStorage` deletes the `"houseflow_v1_state"` key completely. The user would lose all changes they made, including:
- **Household & schedule edits (`household`, `weekNumber`, `trashCompletedBy`):** Any custom garbage pickup day (`garbageDay`), current week rotation counter, and whether trash was marked done.
- **Dishes (`dishes`):** Every dish entry logged or cleared.
- **Chores (`chores`):** Any newly added chores, current chore statuses (`open`, `in_progress`, `completed`), completion timestamps, and rotated assignees.
- **Supplies (`supplies`):** Newly added supplies and stock status updates (`stocked`, `low`, `out`).
- **Repairs (`repairs`):** Reported maintenance/landlord issues and `reported`/`fixed` timestamps.
- **House rules (`rules`):** Custom daily rules and checked/pending states.
- **Preferences (`preferences`):** Light/dark mode choice, active tab, selected housemate (`activeMemberLabel`), and demo preview toggles (`simulatedHoursOffset`, `forceGarbageEve`).

On the next page load after clearing, `loadState()` (`src/lib/storage.ts`) finds no saved entry and falls back to `createSeedState()`, resetting the app to the built-in `Maple St. House` sample data. (Because data is stored per-browser on one device, other housemates on separate devices also do not see changes until a shared backend/database is added.)

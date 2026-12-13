# HouseFlow (`app/`) Codebase Analysis

This guide explains how the **HouseFlow v1** Next.js application in [app/](../app) is organized, what each folder does, where each file actually runs (browser vs. server vs. setup/configuration), and how many lines of code make up the project.

---

## 1. Every Directory and Its Purpose

| Directory | Purpose (in plain language) |
|---|---|
| `app/` | Root folder of the web app. Holds configuration files and the `src/` code folder. |
| `app/src/` | All of the code you actually write for the application and its automated tests. |
| `app/src/app/` | **Entry point & page shell** (Next.js "App Router"). Controls the outer HTML page (`layout.tsx`), the home page (`page.tsx`), and global Tailwind CSS (`globals.css`). |
| `app/src/components/` | **Visual building blocks** (React components). Holds the main app container (`HouseFlowApp.tsx`), the four tabs (`TodayTab`, `SuppliesTab`, `ChoresTab`, `RepairsTab`), the quick-add popup (`QuickAddModal.tsx`), and the status badge (`StatusPill.tsx`). |
| `app/src/lib/` | **Shared helpers & data rules** (non-UI TypeScript). Defines the shape of your data (`types.ts`), chore/reminder calculations (`logic.ts`), and saving/loading data (`storage.ts`). |
| `app/src/__tests__/` | **Automated tests** (Vitest). Checks that the app renders, saves data properly, and matches your specs whenever you run `npm test`. |
| `app/node_modules/` | **Installed third-party packages** (Next.js, React, Tailwind, Vitest, etc.) downloaded by `npm install`. Never edit this by hand. |
| `app/.next/` | **Generated build cache** created automatically by Next.js when you run `npm run dev` or `npm run build`. |

---

## 2. Where Each File Runs: Browser vs. Server vs. Configuration

### Big-Picture Takeaway First
Unlike your Lab 05 Message Wall (which had an Express backend and a SQLite database), **HouseFlow v1 does not have a backend API or database server yet**. The server only renders the starter HTML page and hands JavaScript files to the browser; all interactive clicks and saved data (`localStorage`) happen **inside the user's browser**.

### A. Runs in the Browser (Client-Side)
In Next.js, files starting with `"use client"` (or files imported by them) are bundled into JavaScript and executed inside the user's browser:

- **UI Components (`app/src/components/`):**
  - `HouseFlowApp.tsx` (`"use client"`) — main container holding app state, tab switching, dark mode, and simulated preview controls.
  - `TodayTab.tsx` (`"use client"`) — Today view (overdue chores, dishes timer, trash night banner).
  - `SuppliesTab.tsx` (`"use client"`) — shared supplies list and status toggles.
  - `ChoresTab.tsx` (`"use client"`) — weekly chores and roommate rotation view.
  - `RepairsTab.tsx` (`"use client"`) — repairs/landlord issue tracker.
  - `QuickAddModal.tsx` (`"use client"`) — popup form for adding a new chore, dish, supply, or repair.
  - `StatusPill.tsx` — reusable status badge component imported by `TodayTab.tsx` and `ChoresTab.tsx`, so it runs in the browser alongside them.
- **Data & Logic Helpers (`app/src/lib/`):**
  - `storage.ts` — checks `typeof window === "undefined"` and reads/writes `window.localStorage` (browser storage).
  - `logic.ts` — calculates chore statuses, dish timer thresholds, and weekly roommate rotation.
  - `types.ts` — TypeScript type definitions (used while writing/checking code; stripped out when compiled to JavaScript).
- **Styles (`app/src/app/`):**
  - `globals.css` — Tailwind CSS styles applied by the browser.

### B. Runs on the Server (Next.js Server / Pre-rendering)
Files in `app/src/app/` *without* `"use client"` are **Server Components**. Next.js runs them on the server (or at build time) to create the initial HTML shell sent to the browser:

- `app/src/app/layout.tsx` — sets the page `<title>` (`HouseFlow`), metadata, and outer `<html>` / `<body>` wrapper.
- `app/src/app/page.tsx` — the home route (`/`) that renders `<HouseFlowApp />` inside the page shell.

*(Note: There is no `app/src/app/api/` folder yet, so there are no custom backend API endpoints in `app/` right now.)*

### C. Runs Only During Testing (Developer Machine, Not Shipped to Users)
When you run `npm test`, **Vitest** runs these files in Node.js using `jsdom` (a simulated browser environment):

- `app/src/__tests__/setup.ts` — test environment setup (`@testing-library/jest-dom`).
- `app/src/__tests__/smoke.test.tsx` — basic app rendering smoke test.
- `app/src/__tests__/storage.test.ts` — tests `loadState`, `saveState`, and `resetState`.
- `app/src/__tests__/tasks4to7.test.tsx` — tests features from tasks 4–7.
- `app/src/__tests__/tasks8to10.test.tsx` — tests features from tasks 8–10.

### D. Configuration & Tooling Files
These files tell Node.js, TypeScript, Next.js, Tailwind, and Vitest how to build, check, and test the app—they are not app features themselves:

- `app/package.json` — lists the project name (`houseflow`), `npm` scripts (`dev`, `build`, `start`, `lint`, `test`), and installed dependencies.
- `app/next.config.ts` — settings for Next.js.
- `app/tsconfig.json` — settings for TypeScript (like strict type checking and the `@/*` shortcut for `./src/*`).
- `app/postcss.config.mjs` — enables the Tailwind CSS v4 PostCSS plugin.
- `app/vitest.config.ts` — tells Vitest how to run React tests in `jsdom`.
- `app/next-env.d.ts` — auto-generated TypeScript declarations for Next.js.
- `app/package-lock.json` — auto-generated lockfile recording exact versions of all installed packages.
- `app/tsconfig.tsbuildinfo` — auto-generated TypeScript incremental build cache.
- `app/.gitkeep` — empty placeholder file from the initial repo template.

---

## 3. Total Lines of Code (Excluding `node_modules`)

| Category | Files | Lines |
|---|---:|---:|
| **App source code (`src/app`, `src/components`, `src/lib`)** | 13 | **2,021** |
| **Automated tests (`src/__tests__/`)** | 5 | **315** |
| **Subtotal — All code you run & test (`src/`)** | **18** | **2,336** |
| **Root configuration files** (`package.json`, `tsconfig.json`, `vitest.config.ts`, `postcss.config.mjs`, `next.config.ts`, `next-env.d.ts`) | 6 | **91** |
| **Total human-authored code & config** | **24** | **2,427** |
| Auto-generated `package-lock.json` | 1 | 4,590 |
| Placeholder / build cache (`tsconfig.tsbuildinfo`, `.gitkeep`) | 2 | 0 |
| **All files in `app/` excluding `node_modules/` and `.next/`** | **27** | **7,017** |

### Breakdown by File in `src/`
- `src/app/`: `globals.css` (3), `layout.tsx` (21), `page.tsx` (5) — **29 lines**
- `src/components/`: `HouseFlowApp.tsx` (445), `TodayTab.tsx` (280), `RepairsTab.tsx` (261), `SuppliesTab.tsx` (185), `QuickAddModal.tsx` (169), `ChoresTab.tsx` (136), `StatusPill.tsx` (43) — **1,519 lines**
- `src/lib/`: `storage.ts` (273), `logic.ts` (104), `types.ts` (96) — **473 lines**
- `src/__tests__/`: `tasks8to10.test.tsx` (108), `tasks4to7.test.tsx` (94), `storage.test.ts` (68), `smoke.test.tsx` (38), `setup.ts` (7) — **315 lines**

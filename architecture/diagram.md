# HouseFlow Architecture Diagrams

These diagrams show how **HouseFlow** is structured today (Lab 04 / v1) and how it will evolve once you connect **Supabase** in Lab 6.

---

## 1. Current Architecture (HouseFlow v1 — Today)

Right now, **Vercel** hosts the Next.js app and sends the initial HTML page and JavaScript/CSS files to the user's browser. After the page loads, everything interactive—and all saved household data—lives inside the user's own browser via `localStorage`. There is no backend API or shared database yet.

```mermaid
flowchart TB
    subgraph Browser["User's Browser (Phone or Laptop)"]
        UI["React Client UI (HouseFlowApp, Tabs, QuickAddModal, StatusPill)"]
        Logic["Client Logic and Types (logic.ts, types.ts)"]
        Storage["Storage Helper (storage.ts)"]
        LocalDB[("Browser localStorage (houseflow_v1_state)")]

        UI -- "Calculate reminders and rotations" --> Logic
        Logic -- "Return computed status and dates" --> UI
        UI -- "loadState() on load / saveState() on edit" --> Storage
        Storage -- "Write JSON string" --> LocalDB
        LocalDB -- "Return saved JSON or null" --> Storage
    end

    subgraph Vercel["Vercel (External Hosting Service)"]
        NextServer["Next.js Server Components (layout.tsx, page.tsx)"]
        Bundle["Static JS Bundle and Tailwind CSS (globals.css)"]
    end

    UI -- "1. HTTP GET / request" --> NextServer
    NextServer -- "2. Response: initial HTML shell" --> UI
    Bundle -- "3. Response: browser JS and CSS" --> UI
```

### Key Takeaways (Today)
- **External services:** Only **Vercel** (hosts the deployed site at `lab04-cyan.vercel.app` and serves Next.js pages and static assets).
- **Server code:** Only `src/app/layout.tsx` and `src/app/page.tsx` run on the server to build the initial HTML shell.
- **Data storage:** Everything in `HouseFlowState` (`household`, `dishes`, `chores`, `supplies`, `repairs`, `rules`, `preferences`) is stored locally in `window.localStorage` (`houseflow_v1_state`), so data stays on one device only.

---

## 2. Planned Architecture After Lab 6 (With Supabase)

In **Lab 6**, shared household data and user sign-in move from browser `localStorage` into **Supabase** (a hosted PostgreSQL database, authentication service, and real-time sync engine). That lets multiple housemates on different devices share the same household wall in real time.

```mermaid
flowchart TB
    subgraph Browsers["Housemates' Browsers (Multiple Phones and Laptops)"]
        ClientUI["React Client UI (HouseFlowApp, Tabs, QuickAddModal)"]
        LocalPrefs[("Browser localStorage (local UI theme and active tab only)")]
        ClientUI -- "Read and save local UI preferences" --> LocalPrefs
        LocalPrefs -- "Return theme and tab choice" --> ClientUI
    end

    subgraph Vercel["Vercel (External Hosting and Next.js Server)"]
        NextPages["Next.js Server Components (layout.tsx, page.tsx)"]
        ServerAPI["Next.js API Routes / Server Actions (src/app/api/)"]
    end

    subgraph Supabase["Supabase (External Database, Auth, and Realtime)"]
        Auth["Supabase Auth (Sign-in and user sessions)"]
        Postgres[("PostgreSQL Database (households, dishes, chores, supplies, repairs, rules + RLS)")]
        Realtime["Supabase Realtime (Live sync across roommates)"]
    end

    ClientUI -- "1. HTTP GET / request" --> NextPages
    NextPages -- "2. Response: HTML shell and JS/CSS bundle" --> ClientUI

    ClientUI -- "3. Sign-in / session check request" --> Auth
    Auth -- "4. Auth session / JWT response" --> ClientUI

    ClientUI -- "5. HTTPS GET / POST / PATCH data request" --> ServerAPI
    ServerAPI -- "6. JSON response (saved chores, dishes, supplies, repairs)" --> ClientUI

    ServerAPI -- "7. Authenticated SQL queries (enforced by RLS)" --> Postgres
    Postgres -- "8. Query rows response" --> ServerAPI

    Postgres -- "9. Broadcast row changes" --> Realtime
    Realtime -- "10. WebSocket push update to all housemates" --> ClientUI
```

### What Changes in Lab 6
- **Shared Database (Supabase PostgreSQL):** Dishes, chores, supplies, repairs, and house rules live in real database tables instead of one browser's `localStorage`, protected by **RLS** (Row Level Security) so housemates only see their own household.
- **Authentication (Supabase Auth):** Replaces the v1 simulated member dropdown (`activeMemberLabel`) with real sign-in and household invite codes.
- **Server API Layer (Vercel / Next.js):** Handles requests between the browser and Supabase, validating input and returning JSON responses.
- **Live Sync (Supabase Realtime):** When one roommate clears dishes or logs a repair, other roommates see the update automatically without refreshing.

# Sprint 1 Review

## Report

**Plan goal:** I think more information on what people face living off campus will be interesting and something I will have done by the end of this spring

**What was produced:**
- **Discovery:**
  - Two off-campus housemate problem interviews: [discovery/interview-1.md](../discovery/interview-1.md), [discovery/interview-2.md](../discovery/interview-2.md)
  - System requirements, persona, as-is journey map, functional/non-functional requirements (`FR-1`–`FR-8`, `NFR-1`–`NFR-5`), riskiest assumption, and MVP scope: [discovery/requirements.md](../discovery/requirements.md)
  - Related Lab 3 artifacts in `labs/lab-03/`: `practice-interview.md`, `problem-discovery-worksheet.csv`, `synthesis.md`, `reflection.md`
- **Design:**
  - User flow diagram: [design/flow.md](../design/flow.md)
  - Four HTML throwaway/iterative mockups: [design/mockups/mockup-1-triage-feed.html](../design/mockups/mockup-1-triage-feed.html), [design/mockups/mockup-2-room-hubs.html](../design/mockups/mockup-2-room-hubs.html), [design/mockups/mockup-3-tabbed-stepper.html](../design/mockups/mockup-3-tabbed-stepper.html), [design/mockups/mockup-4-mobile-room-hubs.html](../design/mockups/mockup-4-mobile-room-hubs.html)
  - Design decision log (3 rounds of browser review): [design/decision.md](../design/decision.md)
  - Usability test template (observations blank): [design/usability-test-1.md](../design/usability-test-1.md)
- **Specs:**
  - User stories and acceptance criteria: [specs/user-stories.md](../specs/user-stories.md)
  - HouseFlow v1 specification: [specs/v1-spec.md](../specs/v1-spec.md)
  - Task breakdown (`Task 1`–`Task 11` marked Done): [specs/v1-tasks.md](../specs/v1-tasks.md)
- **Application (`app/`):**
  - HouseFlow v1 Next.js (TypeScript) + Tailwind web app using browser `localStorage` and a 4-tab mobile layout (**Today**, **Supplies**, **Chores**, **Repairs**) with Light/Dark mode: [app/src/components/HouseFlowApp.tsx](../app/src/components/HouseFlowApp.tsx), [app/src/components/TodayTab.tsx](../app/src/components/TodayTab.tsx), [app/src/components/SuppliesTab.tsx](../app/src/components/SuppliesTab.tsx), [app/src/components/ChoresTab.tsx](../app/src/components/ChoresTab.tsx), [app/src/components/RepairsTab.tsx](../app/src/components/RepairsTab.tsx), [app/src/components/QuickAddModal.tsx](../app/src/components/QuickAddModal.tsx), [app/src/components/StatusPill.tsx](../app/src/components/StatusPill.tsx)
  - Data types, reminder/rotation logic, and `localStorage` store: [app/src/lib/types.ts](../app/src/lib/types.ts), [app/src/lib/logic.ts](../app/src/lib/logic.ts), [app/src/lib/storage.ts](../app/src/lib/storage.ts)
  - Vitest test files: [app/src/__tests__/smoke.test.tsx](../app/src/__tests__/smoke.test.tsx), [app/src/__tests__/storage.test.ts](../app/src/__tests__/storage.test.ts), [app/src/__tests__/tasks4to7.test.tsx](../app/src/__tests__/tasks4to7.test.tsx), [app/src/__tests__/tasks8to10.test.tsx](../app/src/__tests__/tasks8to10.test.tsx)
- **Earlier sprint-window lab builds & deployment:**
  - `labs/lab-01/` (Python todo and fitness apps) and `labs/lab-02/` (HTML chore problem tracker)
  - `labs/lab-04/README.md` records a live Vercel deployment URL (`https://lab04-cyan.vercel.app`)

**When the work happened:**
- `jcarrasco2-systems/` had `0` commits during the Nov 10–23 window prior to initializing the repo for this review; file modification timestamps inside it fall on **Nov 19** (`discovery/interview-1.md`, `discovery/interview-2.md`) and **Nov 24** (`discovery/requirements.md`, `design/*`, `specs/*`, `app/*`).
- Across the individual `labs/lab-01`–`labs/lab-04` git repositories:
  - Within the Sprint 1 window (**Nov 10 – Nov 23**): **6 commits** across **3 days**:
    - **Nov 11** (`labs/lab-01`): 3 commits (busiest day in the Sprint 1 window)
    - **Nov 13** (`labs/lab-02`): 2 commits
    - **Nov 19** (`labs/lab-03`): 1 commit
  - Immediately following the Sprint 1 window on **Nov 24** (`labs/lab-04`): **2 commits** (HouseFlow v1 specs, mockups, Next.js app, reflection, and Vercel URL in `README.md`).

**Where it got stuck:**
- No commits in `labs/lab-01`–`labs/lab-04` reverted earlier commits.
- Gaps between commit days during the sprint window: 2 days between Nov 11 and Nov 13, 6 days between Nov 13 and Nov 19, and 5 days between Nov 19 and Nov 24 (one day past Nov 23).
- Scope and layout rework documented in [design/decision.md](../design/decision.md): the live morning bathroom shower queue from `mockup-1` and `mockup-2` was removed as unnecessary friction; four missing areas (shared supplies, exterior/seasonal upkeep, repairs/landlord log, fridge cleanout) were added; and `mockup-4-mobile-room-hubs.html` went through 3 rounds to replace an overstimulating single-screen layout with a 4-tab bottom bar.
- Unfinished repo setup items in `jcarrasco2-systems/`: `README.md` still contains template placeholders, `architecture/` contains only `.gitkeep`, and [design/usability-test-1.md](../design/usability-test-1.md) has blank observations and post-test changes sections.

**SDLC phases covered:**
- **Analysis:** Covered — two problem interviews ([discovery/interview-1.md](../discovery/interview-1.md), [discovery/interview-2.md](../discovery/interview-2.md)), requirements ([discovery/requirements.md](../discovery/requirements.md)), user stories ([specs/user-stories.md](../specs/user-stories.md)), and v1 spec ([specs/v1-spec.md](../specs/v1-spec.md)).
- **Design:** Covered — user flow ([design/flow.md](../design/flow.md)), 4 HTML mockups ([design/mockups/](../design/mockups/)), decision log ([design/decision.md](../design/decision.md)), and an unfilled usability test sheet ([design/usability-test-1.md](../design/usability-test-1.md)). Architecture diagrams/SQL in `architecture/` have not been started yet.
- **Implementation:** Covered — Next.js/TypeScript/Tailwind HouseFlow v1 app in `app/` (`Task 1`–`Task 10` in [specs/v1-tasks.md](../specs/v1-tasks.md)), backed by browser `localStorage`.
- **Testing:** Partially covered — Vitest test suites exist in `app/src/__tests__/` and [design/decision.md](../design/decision.md) records 3 rounds of browser mockup review, while [design/usability-test-1.md](../design/usability-test-1.md) has no recorded user test observations yet.
- **Deployment:** Covered in `labs/lab-04/README.md` via the Vercel link (`https://lab04-cyan.vercel.app`); not yet linked in [README.md](../README.md).

**Against the plan:**
- *"Done looks like"* in [sprints/sprint-1-plan.md](sprint-1-plan.md) is that people start using the system in their houses and it serves as a reminder to get chores done.
- What exists now is discovery research (2 interviews and requirements), specs, 4 mockups, and a working single-device HouseFlow v1 app in `app/` (deployed in `labs/lab-04` at `https://lab04-cyan.vercel.app`) with `localStorage` state and simulated reminder preview controls (`+3h` dish timer, Trash Night preview, weekly rotation).
- Multi-user shared data, authentication, real push/SMS reminders (deferred to Lab 6+ in [specs/v1-spec.md](../specs/v1-spec.md)), and recorded usability test results ([design/usability-test-1.md](../design/usability-test-1.md)) do not exist in the repo yet, so real household usage and live reminders are not yet verified.

## Retro

**1. Did you hit the goal? Yes, partly, or no, and why.**
I think I sort of did in the most part. There is still quite a lot to work out but I think with further testing and development it will become a lot better

**2. About how many hours did you spend on this sprint, all in?**
I probably spent about 2 to 3. It took a while for it to build and testing things to my liking also took some time.

**3. If the plan changed, why?**
The plan has not changed as of yet. I really thought about it because I did not think this idea was that good but I went along with it for now and I do not think it is that bad

**4. Actual difficulty, 1 to 5, and why it differed from what you predicted.**
Difficulty like a 4. Lot of testing and figuring out what I like along with what the user would want in an app like this

**5. What will you change next sprint (or on your next project)?**
I think I want to change a lot. Just my overall mindset going into this and even the ideas I have I want to help a lot more people. This is a very niche group of people but I want it to be more broad and reach a lot more eyes

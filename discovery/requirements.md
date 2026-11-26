# Requirements: HouseFlow

## Problem statement
Undergraduate students living off-campus in shared rental houses experience persistent daily friction around basic household maintenance because everyone's class and work schedules are desynchronized and no formal coordination exists. On a daily basis, dirty dishes pile up in the kitchen sink and expired food sits in the fridge (Interview 1, Interview 2), hallway lights left on at night disturb sleep (Interview 1), garbage bins risk being forgotten on pickup week, and routine upkeep—from shared supplies like dish soap and paper towels to porch/yard chores and minor house repairs—falls through the cracks or onto whichever frustrated roommate finally steps in. This costs housemates wasted time, unnecessary conflict, and a disorganized living space.

## Job to be done
When I'm living in an off-campus house with roommates while managing a busy class schedule, I want a mobile app to coordinate chores, dish tracking, garbage nights, shared supply restocks, exterior upkeep, and repair issues, so we can keep the whole house clean, stocked, and running smoothly without nagging each other.

## Users and stakeholders
| Role | Who (initials or title) | What they need from the system |
|---|---|---|
| Primary user | Off-campus student housemate (e.g., student tenant) | Mobile-first, frictionless tracking of dishes, rotating chores, supplies, trash nights, and maintenance issues without personal confrontation. |
| Stakeholder (pays, approves, or is affected) | Fellow roommates / co-tenants | Fair weekly distribution of household cleaning, clear supply status, and reliable reminders for shared responsibilities. |
| Stakeholder (pays, approves, or is affected) | Property Landlord / Owner | Timely reporting of repair issues (leaks, appliances, fixtures), preserved property condition, and fewer preventable maintenance problems. |

**Not for:** Single-family homeowners, solo apartment renters, or commercial property managers looking for leasing and rent-collection platforms. This system is deliberately not designed for lease administration or financial split-payment transactions; it focuses strictly on peer-to-peer household routine, upkeep, and maintenance coordination among off-campus student roommates.

## Persona
**Alex**, a junior living off-campus in a 4-bedroom rental with three college peers. Alex juggles a full course load, leaving the house early and returning in the afternoon. Alex's goal is to maintain a predictable, clean, and well-stocked house where cooking in the kitchen doesn't require washing someone else's dishes or discovering an empty dish soap bottle, and where trash, fridge cleanouts, porch upkeep, and minor repairs don't get ignored for weeks. Today, Alex relies on passive-aggressive group texts, sticky notes, and occasionally cleaning or buying supplies out of frustration.

## Current process (as-is)
1. **Kitchen Usage & Dish Accumulation:** A roommate cooks breakfast or lunch, rushes off to class, and leaves dirty pans and plates in the sink assuming someone else will deal with it (Interview 1, Interview 2).
2. **Daytime Dormancy & Forgotten Fridge Upkeep:** Because everyone is gone during the day for classes, dirty dishes sit for hours or days, and shared kitchen surfaces/fridge shelves accumulate spills and expired items (Interview 1, Practice Interview).
3. **Ad-hoc Workarounds & Supply Surprises:** A frustrated roommate either complains in an ignored group chat, washes everyone else's dishes just to use the sink, or discovers the house is out of trash bags, toilet paper, or dish soap (Interview 1, Practice Interview).
4. **Nighttime & Pickup Oversights:** Hallway lights remain left on at night disturbing sleep (Interview 1), and garbage day arrives without anyone remembering to roll the bins out the night before.
5. **Unassigned Upkeep & Repairs:** Exterior/seasonal chores (porch, yard, leaves/snow) and minor repairs (leaky faucet, burned-out bulb) go untracked until someone finally texts the landlord or handles it alone.
6. **Weekend Scramble:** Roommates attempt an uncoordinated catch-up clean on Sunday instead of following a fair rotating weekly schedule (Practice Interview).

## Journey map
```mermaid
journey
  title Off-Campus Student Roommate Daily Journey (As-Is)
  section Morning & Daytime
    Leave house for classes: 4: Student
    Dishes sit in sink all day: 1: Student
    Supplies run out unnoticed: 2: Student
  section Evening
    Return home to cook dinner: 4: Student
    Sink & stove messy from others: 1: Student
    Wash others' dishes to cook: 2: Student
  section Night & Weekly
    Hallway lights left on at night: 1: Student
    Forget bins before garbage day: 1: Student
    Uncoordinated Sunday catch-up: 2: Student
```

## Functional requirements
| ID | The system shall... | Priority (Must / Should / Could / Won't) | Source |
|---|---|---|---|
| FR-1 | Allow housemates to log dirty dishes in the sink (who left them and elapsed time) and send a daytime reminder if they remain uncleaned | Must | Interview 1, Lab 04 Scope |
| FR-2 | Provide a quick chore status switcher (`open`, `in_progress`, `completed`) with visual indicators | Must | Interview 1, Practice Interview |
| FR-3 | Rotate weekly house cleaning areas (kitchen/fridge cleanout, bathroom cleaning, living room, exterior/seasonal porch & yard upkeep) across housemates with weekly reminders | Must | Practice Interview, Lab 04 Scope |
| FR-4 | Track weekly garbage day and remind the assigned housemate/household the night before to take trash bins out | Must | Lab 04 Scope |
| FR-5 | Track shared household supplies and consumables (dish soap, trash bags, toilet paper, paper towels) with low/out restock flags | Must | Lab 04 Scope |
| FR-6 | Log minor repairs and landlord maintenance issues (leaky sink, broken appliance, lightbulbs) with status (`open`, `reported`, `fixed`) | Should | Lab 04 Scope |
| FR-7 | Maintain a house rules & nightly checklist (hallway lights off by 11 PM, dishes cleared within 2 hours, fridge cleanout) | Must | Interview 1, Lab 04 Scope |
| FR-8 | Process financial split payments or rent/utility collections directly in the app | Won't | Discovery Scope (Handled by Splitwise/Venmo) |

*Scope note (Lab 04 refinement):* A live morning bathroom shower check-in/queue was evaluated during early prototyping and intentionally removed as unnecessary for household coordination; bathroom cleaning remains part of the weekly rotating schedule (`FR-3`).

## Non-functional requirements
| ID | Category (usability, security, performance, privacy, cost) | Requirement | Source |
|---|---|---|---|
| NFR-1 | Privacy | Never expose real personal names, emails, student IDs, or sensitive student records publicly. | AGENTS.md / Course Policy |
| NFR-2 | Usability | Mobile-first app layout where core actions (log/clear dishes, switch chore status, flag low supply, report repair) take under 3 taps on a phone. | Interview 1, Lab 04 Scope |
| NFR-3 | Performance | Page load and task state updates must sync in under 1 second using real-time database updates. | Tech Stack (Supabase) |
| NFR-4 | Security | Access restricted to verified members of a household via invite code or authenticated household link. | Tech Stack (Supabase Auth) |
| NFR-5 | Cost | Zero hosting cost for the student household (runs entirely on free tiers of Vercel and Supabase). | Project Constraints |

## Riskiest assumption
**The belief:** Housemates will actually take 5 seconds on their phone to log dirty dishes, update chore/supply status, and respond to gentle reminders rather than ignoring household upkeep and leaving it for someone else. If roommates refuse to open the mobile app, the system provides zero value.  
**How we will test it:** In Sprint 1, test a mobile-first room-hub prototype with housemates featuring 1-tap dish clearing, supply restock flags, and rotating weekly chores. Measure active updates and reminder completion over 5 consecutive days without manual nagging.

## MVP scope
**In:**
- **FR-1:** Log and clear dirty dishes in the sink + daytime reminder if uncleaned.
- **FR-2:** Quick chore status switcher (`open`, `in_progress`, `completed`).
- **FR-3:** Weekly rotating house cleaning schedule (kitchen/fridge, bathroom cleaning, living room, exterior/seasonal upkeep) with weekly reminders.
- **FR-4:** Garbage day night-before reminder.
- **FR-5:** Shared household supplies restock tracker (dish soap, trash bags, toilet paper, paper towels).
- **FR-7:** House rules & nightly checklist (lights off at night, dish timing, fridge cleanout).

**Next / Should:**
- **FR-6:** Repairs & landlord maintenance issue tracker (can ship in v1 if schema remains lightweight, or immediately follow MVP core).

**Out:**
- **Morning bathroom occupancy / shower queue:** Removed per user feedback as unnecessary overhead.
- **Bill splitting & financial payment processing (`FR-8`):** Excluded permanently because roommates already use Venmo or Splitwise.

# HouseFlow Entity-Relationship Diagram (ERD) & Normalization Check

This document translates the **HouseFlow** entities and relationships from [discovery/requirements.md](../discovery/requirements.md) and [specs/v1-spec.md](../specs/v1-spec.md) into a relational **Supabase / PostgreSQL** schema, adding a `user_id` ownership column on every table, and evaluates the design against **1NF**, **2NF**, and **3NF**.

---

## 1. Entity-Relationship Diagram

> **Note:** `users` represents Supabase's built-in `auth.users` table. Per `NFR-1` (Privacy), personal emails and real names from `auth.users` are never exposed publicly; roommates are shown using household display labels/initials.

```mermaid
erDiagram
    users {
        uuid id PK "Supabase auth.users id"
        text email UK "Private auth email"
        timestamptz created_at "Account creation time"
    }

    households {
        uuid id PK
        uuid user_id FK "Owner user who created the household"
        text name "Household name"
        text invite_code UK "Code to join household"
        text garbage_day "Day of week for trash pickup"
        jsonb member_labels "Array of display labels or initials"
    }

    housemates {
        uuid id PK
        uuid household_id FK "Household membership"
        uuid user_id FK "User who owns this row"
        text display_label "Display label or initials"
        text active_member_label "Currently selected member label"
    }

    dish_entries {
        uuid id PK
        uuid household_id FK "Household sink log"
        uuid user_id FK "User who owns this row"
        text logged_by_label "Display label of person who left dishes"
        text description "Optional note about dirty dishes"
        timestamptz created_at "When dishes were logged"
        timestamptz cleared_at "Null until marked cleared"
    }

    chores {
        uuid id PK
        uuid household_id FK "Household chore list"
        uuid user_id FK "User who owns this row"
        text title "Chore title"
        text area "kitchen, bathroom, living, exterior, or trash"
        text status "open, in_progress, or completed"
        text assigned_to_label "Display label of assigned housemate"
        boolean is_weekly_rotation "Part of weekly area rotation"
        int rotation_index "Position in rotation cycle"
        timestamptz completed_at "Null until completed"
    }

    supply_items {
        uuid id PK
        uuid household_id FK "Household supply list"
        uuid user_id FK "User who owns this row"
        text name "Item name such as dish soap or trash bags"
        text status "stocked, low, or out"
        text note "Optional restock note"
        text updated_by_label "Display label of last updater"
        timestamptz updated_at "Last status update time"
    }

    repair_issues {
        uuid id PK
        uuid household_id FK "Household repair log"
        uuid user_id FK "User who owns this row"
        text title "Issue summary"
        text location "Room or fixture location"
        text status "open, reported, or fixed"
        text logged_by_label "Display label of reporter"
        timestamptz created_at "When issue was created"
        timestamptz reported_at "When reported to landlord"
        timestamptz fixed_at "Null until fixed"
    }

    house_rules {
        uuid id PK
        uuid household_id FK "Household checklist"
        uuid user_id FK "User who owns this row"
        text title "Rule title"
        text subtitle "Rule detail or target time"
        boolean checked "Checked off for current cycle"
        timestamptz last_checked_at "Most recent check timestamp"
    }

    reminders {
        uuid id PK
        uuid household_id FK "Household reminder target"
        uuid user_id FK "User who owns this row"
        uuid dish_entry_id FK "Nullable link for daytime dish reminder"
        uuid chore_id FK "Nullable link for rotation or trash reminder"
        text reminder_type "dish_daytime, weekly_rotation, or garbage_eve"
        text target_label "Housemate label or household"
        text status "pending, sent, or cleared"
        timestamptz scheduled_for "When reminder should fire"
        timestamptz sent_at "Null until displayed or sent"
    }

    ui_preferences {
        uuid id PK
        uuid user_id FK "User who owns these UI settings"
        uuid household_id FK "Optional current household"
        text theme "light or dark"
        text active_tab "today, supplies, chores, or repairs"
        text active_member_label "v1 simulated housemate switcher"
        int simulated_hours_offset "v1 testing time offset"
        boolean force_garbage_eve "v1 testing garbage eve toggle"
    }

    users ||--o{ households : "owns"
    users ||--o{ housemates : "owns"
    users ||--o{ dish_entries : "owns"
    users ||--o{ chores : "owns"
    users ||--o{ supply_items : "owns"
    users ||--o{ repair_issues : "owns"
    users ||--o{ house_rules : "owns"
    users ||--o{ reminders : "owns"
    users ||--o| ui_preferences : "owns"

    households ||--|{ housemates : "has members"
    households ||--o{ dish_entries : "tracks"
    households ||--o{ chores : "contains"
    households ||--o{ supply_items : "tracks"
    households ||--o{ repair_issues : "logs"
    households ||--o{ house_rules : "enforces"
    households ||--o{ reminders : "schedules"
    households ||--o{ ui_preferences : "scoped to"

    dish_entries ||--o{ reminders : "triggers daytime"
    chores ||--o{ reminders : "triggers rotation or trash"
```

---

## 2. Normalization Check (1NF, 2NF, 3NF)

### First Normal Form (1NF)
*Rule: Every column must hold a single atomic value (no arrays, lists, or repeating groups), and every table must have a primary key.*

- **Problem 1 — `households.member_labels` is a non-atomic list (1NF violation):**
  - Storing multiple roommate labels inside one `member_labels` array/JSON column violates 1NF.
  - Because a separate `housemates` table already stores one row per member (`display_label`), keeping `member_labels` on `households` also duplicates membership data and causes update anomalies if a label is added, renamed, or removed.
  - **Fix:** Remove `member_labels` from `households` and derive the member list from `housemates` via `household_id`.
- **Note on free-text fields (`dish_entries.description`, `supply_items.note`):**
  - These are valid in 1NF as long as each field represents one unstructured note. However, if a user logs `"2 pans, 3 plates"` in one `dish_entries` row and later needs to clear individual items separately, each item would need its own row.

---

### Second Normal Form (2NF)
*Rule: Must be in 1NF, and every non-key attribute must depend on the entire primary key (no partial dependencies).*

- **Surrogate Primary Keys (`id`):**
  - Because every table uses a single-column surrogate primary key (`id`), there are no composite primary keys, so classic composite-key partial dependencies do not occur directly on `id`.
- **Problem 2 — Misplaced dependency on `housemates.active_member_label`:**
  - `active_member_label` (which roommate is currently selected in the UI switcher) depends on the **user/session** (`user_id`), not on a specific `housemates` row (`id`) or `(household_id, display_label)`.
  - Storing it on `housemates` means multiple rows could hold conflicting `active_member_label` values for the same user.
  - **Fix:** Keep active member selection strictly in `ui_preferences` (or derive it directly from the signed-in `user_id` once Supabase Auth replaces the v1 simulated switcher).
- **Problem 3 — `reminders` has type-specific nullable foreign keys (`dish_entry_id`, `chore_id`):**
  - `dish_entry_id` only applies when `reminder_type = 'dish_daytime'`, and `chore_id` only applies to rotation/trash reminders. While not a strict 2NF violation on surrogate `id`, these attributes depend on `(id, reminder_type)` semantics and leave sparse `NULL` columns.

---

### Third Normal Form (3NF)
*Rule: Must be in 2NF, and no non-key attribute may depend transitively on another non-key attribute ("the key, the whole key, and nothing but the key").*

- **Problem 4 — `*_label` strings instead of foreign keys to `housemates.id` (3NF violation & broken referential integrity):**
  - `dish_entries.logged_by_label`, `chores.assigned_to_label`, `supply_items.updated_by_label`, `repair_issues.logged_by_label`, `reminders.target_label`, and `ui_preferences.active_member_label` store raw text labels rather than a foreign key (`housemate_id`) to `housemates.id`.
  - This creates a transitive dependency (`row.id -> housemate -> display_label`). If a roommate changes their display label/initials, historical rows in five tables keep the old string, and queries/joins become fragile.
  - **Fix:** Replace `logged_by_label`, `assigned_to_label`, `updated_by_label`, and `target_label` with `uuid` foreign keys referencing `housemates(id)` (e.g., `logged_by_housemate_id`, `assigned_to_housemate_id`, `updated_by_housemate_id`).
- **Problem 5 — `user_id` on every table creates ownership ambiguity and transitive redundancy:**
  - Requiring `user_id` on every table alongside `household_id` and `*_label` introduces two issues:
    1. **Transitive redundancy:** In `dish_entries`, `supply_items`, and `repair_issues`, `user_id` points to the user who owns/logged the row, while `housemates` already maps `(user_id, household_id) -> display_label`. Storing both `user_id` and `*_label` means the label is transitively determined by `(user_id, household_id)`.
    2. **Shared-household RLS conflict:** Items like `chores`, `supply_items`, `house_rules`, and `households` are shared across all members of a `Household`. If `user_id` means "owner of the row" and Row-Level Security restricts access to `auth.uid() = user_id`, other roommates in the same household would be blocked from viewing or updating shared chores, supplies, or rules.
  - **Fix:** Keep `user_id` on `housemates` (membership bridge between `users` and `households`) and `ui_preferences` (per-user settings). For shared household tables, treat `user_id` strictly as audit metadata (`created_by_user_id` / `updated_by_user_id`) and enforce household access through `housemates` membership (`household_id`).
- **Problem 6 — Derived state stored alongside timestamps (transitive / update anomalies):**
  - `chores.status = 'completed'` vs. `chores.completed_at`: `completed_at` being non-null implies `status = 'completed'`.
  - `repair_issues.status` (`open` | `reported` | `fixed`) vs. `reported_at` / `fixed_at`: timestamps imply the status, so the two can drift out of sync if one is updated without the other.
  - `reminders` vs. source tables: A daytime dish reminder's active/cleared state depends on `dish_entries.cleared_at`, and a garbage-eve reminder depends on `households.garbage_day` and trash `chores.completed_at`. Storing a separate `reminders` status duplicates state that can also be computed from the underlying records (unless `reminders` is strictly used as a notification delivery log).
- **Problem 7 — `ui_preferences` mixes persisted user settings, v1 test flags, and household state:**
  - `simulated_hours_offset` and `force_garbage_eve` are temporary v1 browser-testing helpers rather than real domain data, and `active_member_label` is redundant once real `users` authentication (`user_id`) is active.

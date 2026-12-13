-- HouseFlow Supabase Row-Level Security (RLS) Policies
-- Grants table privileges to signed-in users (role: authenticated), enables RLS
-- on every application table in architecture/schema.sql, and restricts
-- signed-in users to select, insert, update, and delete only rows where user_id = auth.uid().

grant usage on schema public to authenticated;
grant select, insert, update, delete on
    public.households,
    public.housemates,
    public.dish_entries,
    public.chores,
    public.supply_items,
    public.repair_issues,
    public.house_rules,
    public.reminders,
    public.ui_preferences
to authenticated;

-- ============================================================================
-- 1. public.households
-- ============================================================================
alter table public.households enable row level security;

drop policy if exists "households_select_own" on public.households;
create policy "households_select_own"
    on public.households
    for select
    to authenticated
    using (user_id = auth.uid());

drop policy if exists "households_insert_own" on public.households;
create policy "households_insert_own"
    on public.households
    for insert
    to authenticated
    with check (user_id = auth.uid());

drop policy if exists "households_update_own" on public.households;
create policy "households_update_own"
    on public.households
    for update
    to authenticated
    using (user_id = auth.uid())
    with check (user_id = auth.uid());

drop policy if exists "households_delete_own" on public.households;
create policy "households_delete_own"
    on public.households
    for delete
    to authenticated
    using (user_id = auth.uid());

-- ============================================================================
-- 2. public.housemates
-- ============================================================================
alter table public.housemates enable row level security;

drop policy if exists "housemates_select_own" on public.housemates;
create policy "housemates_select_own"
    on public.housemates
    for select
    to authenticated
    using (user_id = auth.uid());

drop policy if exists "housemates_insert_own" on public.housemates;
create policy "housemates_insert_own"
    on public.housemates
    for insert
    to authenticated
    with check (user_id = auth.uid());

drop policy if exists "housemates_update_own" on public.housemates;
create policy "housemates_update_own"
    on public.housemates
    for update
    to authenticated
    using (user_id = auth.uid())
    with check (user_id = auth.uid());

drop policy if exists "housemates_delete_own" on public.housemates;
create policy "housemates_delete_own"
    on public.housemates
    for delete
    to authenticated
    using (user_id = auth.uid());

-- ============================================================================
-- 3. public.dish_entries
-- ============================================================================
alter table public.dish_entries enable row level security;

drop policy if exists "dish_entries_select_own" on public.dish_entries;
create policy "dish_entries_select_own"
    on public.dish_entries
    for select
    to authenticated
    using (user_id = auth.uid());

drop policy if exists "dish_entries_insert_own" on public.dish_entries;
create policy "dish_entries_insert_own"
    on public.dish_entries
    for insert
    to authenticated
    with check (user_id = auth.uid());

drop policy if exists "dish_entries_update_own" on public.dish_entries;
create policy "dish_entries_update_own"
    on public.dish_entries
    for update
    to authenticated
    using (user_id = auth.uid())
    with check (user_id = auth.uid());

drop policy if exists "dish_entries_delete_own" on public.dish_entries;
create policy "dish_entries_delete_own"
    on public.dish_entries
    for delete
    to authenticated
    using (user_id = auth.uid());

-- ============================================================================
-- 4. public.chores
-- ============================================================================
alter table public.chores enable row level security;

drop policy if exists "chores_select_own" on public.chores;
create policy "chores_select_own"
    on public.chores
    for select
    to authenticated
    using (user_id = auth.uid());

drop policy if exists "chores_insert_own" on public.chores;
create policy "chores_insert_own"
    on public.chores
    for insert
    to authenticated
    with check (user_id = auth.uid());

drop policy if exists "chores_update_own" on public.chores;
create policy "chores_update_own"
    on public.chores
    for update
    to authenticated
    using (user_id = auth.uid())
    with check (user_id = auth.uid());

drop policy if exists "chores_delete_own" on public.chores;
create policy "chores_delete_own"
    on public.chores
    for delete
    to authenticated
    using (user_id = auth.uid());

-- ============================================================================
-- 5. public.supply_items
-- ============================================================================
alter table public.supply_items enable row level security;

drop policy if exists "supply_items_select_own" on public.supply_items;
create policy "supply_items_select_own"
    on public.supply_items
    for select
    to authenticated
    using (user_id = auth.uid());

drop policy if exists "supply_items_insert_own" on public.supply_items;
create policy "supply_items_insert_own"
    on public.supply_items
    for insert
    to authenticated
    with check (user_id = auth.uid());

drop policy if exists "supply_items_update_own" on public.supply_items;
create policy "supply_items_update_own"
    on public.supply_items
    for update
    to authenticated
    using (user_id = auth.uid())
    with check (user_id = auth.uid());

drop policy if exists "supply_items_delete_own" on public.supply_items;
create policy "supply_items_delete_own"
    on public.supply_items
    for delete
    to authenticated
    using (user_id = auth.uid());

-- ============================================================================
-- 6. public.repair_issues
-- ============================================================================
alter table public.repair_issues enable row level security;

drop policy if exists "repair_issues_select_own" on public.repair_issues;
create policy "repair_issues_select_own"
    on public.repair_issues
    for select
    to authenticated
    using (user_id = auth.uid());

drop policy if exists "repair_issues_insert_own" on public.repair_issues;
create policy "repair_issues_insert_own"
    on public.repair_issues
    for insert
    to authenticated
    with check (user_id = auth.uid());

drop policy if exists "repair_issues_update_own" on public.repair_issues;
create policy "repair_issues_update_own"
    on public.repair_issues
    for update
    to authenticated
    using (user_id = auth.uid())
    with check (user_id = auth.uid());

drop policy if exists "repair_issues_delete_own" on public.repair_issues;
create policy "repair_issues_delete_own"
    on public.repair_issues
    for delete
    to authenticated
    using (user_id = auth.uid());

-- ============================================================================
-- 7. public.house_rules
-- ============================================================================
alter table public.house_rules enable row level security;

drop policy if exists "house_rules_select_own" on public.house_rules;
create policy "house_rules_select_own"
    on public.house_rules
    for select
    to authenticated
    using (user_id = auth.uid());

drop policy if exists "house_rules_insert_own" on public.house_rules;
create policy "house_rules_insert_own"
    on public.house_rules
    for insert
    to authenticated
    with check (user_id = auth.uid());

drop policy if exists "house_rules_update_own" on public.house_rules;
create policy "house_rules_update_own"
    on public.house_rules
    for update
    to authenticated
    using (user_id = auth.uid())
    with check (user_id = auth.uid());

drop policy if exists "house_rules_delete_own" on public.house_rules;
create policy "house_rules_delete_own"
    on public.house_rules
    for delete
    to authenticated
    using (user_id = auth.uid());

-- ============================================================================
-- 8. public.reminders
-- ============================================================================
alter table public.reminders enable row level security;

drop policy if exists "reminders_select_own" on public.reminders;
create policy "reminders_select_own"
    on public.reminders
    for select
    to authenticated
    using (user_id = auth.uid());

drop policy if exists "reminders_insert_own" on public.reminders;
create policy "reminders_insert_own"
    on public.reminders
    for insert
    to authenticated
    with check (user_id = auth.uid());

drop policy if exists "reminders_update_own" on public.reminders;
create policy "reminders_update_own"
    on public.reminders
    for update
    to authenticated
    using (user_id = auth.uid())
    with check (user_id = auth.uid());

drop policy if exists "reminders_delete_own" on public.reminders;
create policy "reminders_delete_own"
    on public.reminders
    for delete
    to authenticated
    using (user_id = auth.uid());

-- ============================================================================
-- 9. public.ui_preferences
-- ============================================================================
alter table public.ui_preferences enable row level security;

drop policy if exists "ui_preferences_select_own" on public.ui_preferences;
create policy "ui_preferences_select_own"
    on public.ui_preferences
    for select
    to authenticated
    using (user_id = auth.uid());

drop policy if exists "ui_preferences_insert_own" on public.ui_preferences;
create policy "ui_preferences_insert_own"
    on public.ui_preferences
    for insert
    to authenticated
    with check (user_id = auth.uid());

drop policy if exists "ui_preferences_update_own" on public.ui_preferences;
create policy "ui_preferences_update_own"
    on public.ui_preferences
    for update
    to authenticated
    using (user_id = auth.uid())
    with check (user_id = auth.uid());

drop policy if exists "ui_preferences_delete_own" on public.ui_preferences;
create policy "ui_preferences_delete_own"
    on public.ui_preferences
    for delete
    to authenticated
    using (user_id = auth.uid());

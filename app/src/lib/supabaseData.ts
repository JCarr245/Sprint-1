import { SupabaseClient } from "@supabase/supabase-js";
import { DAY_NAMES, DISH_REMINDER_THRESHOLD_MS } from "./logic";
import { createSeedState, generateUuid } from "./seed";
import {
  Chore,
  ChoreArea,
  ChoreStatus,
  DayOfWeek,
  DishEntry,
  HouseFlowState,
  HouseRule,
  RepairIssue,
  RepairStatus,
  SupplyItem,
  SupplyStatus,
  TabKey,
  ThemeMode,
  UiPreferences,
} from "./types";

interface HouseholdRow {
  id: string;
  user_id: string;
  name: string;
  invite_code: string;
  garbage_day: string;
  member_labels: unknown;
  created_at: string;
}

interface DishEntryRow {
  id: string;
  household_id: string;
  user_id: string;
  logged_by_label: string;
  description: string | null;
  created_at: string;
  cleared_at: string | null;
}

interface ChoreRow {
  id: string;
  household_id: string;
  user_id: string;
  title: string;
  area: string;
  status: string;
  assigned_to_label: string | null;
  is_weekly_rotation: boolean;
  rotation_index: number | null;
  completed_at: string | null;
  created_at: string;
}

interface SupplyItemRow {
  id: string;
  household_id: string;
  user_id: string;
  name: string;
  status: string;
  note: string | null;
  updated_by_label: string;
  updated_at: string;
  created_at: string;
}

interface RepairIssueRow {
  id: string;
  household_id: string;
  user_id: string;
  title: string;
  location: string;
  status: string;
  logged_by_label: string;
  created_at: string;
  reported_at: string | null;
  fixed_at: string | null;
}

interface HouseRuleRow {
  id: string;
  household_id: string;
  user_id: string;
  title: string;
  subtitle: string | null;
  checked: boolean;
  last_checked_at: string | null;
  created_at: string;
}

interface ReminderRow {
  id: string;
  household_id: string;
  user_id: string;
  dish_entry_id: string | null;
  chore_id: string | null;
  reminder_type: "dish_daytime" | "weekly_rotation" | "garbage_eve";
  target_label: string;
  status: "pending" | "sent" | "cleared";
  scheduled_for: string;
  sent_at: string | null;
  created_at: string;
}

interface UiPreferencesRow {
  id: string;
  user_id: string;
  household_id: string | null;
  theme: string;
  active_tab: string;
  active_member_label: string | null;
  simulated_hours_offset: number;
  force_garbage_eve: boolean;
}

function throwIfError(error: { message: string } | null, context: string): void {
  if (error) {
    throw new Error(`${context}: ${error.message}`);
  }
}

function dayOfWeekToName(day: DayOfWeek): string {
  return DAY_NAMES[day] ?? "Tuesday";
}

function dayNameToOfWeek(name: string): DayOfWeek {
  const index = DAY_NAMES.indexOf(name as (typeof DAY_NAMES)[number]);
  return (index >= 0 ? index : 2) as DayOfWeek;
}

function normalizeRepairStatus(raw: string): RepairStatus {
  return raw === "fixed" ? "fixed" : "reported";
}

function normalizeTab(raw: string | undefined): TabKey {
  if (raw === "today" || raw === "supplies" || raw === "chores" || raw === "repairs") {
    return raw;
  }
  return "today";
}

function normalizeTheme(raw: string | undefined): ThemeMode {
  return raw === "dark" ? "dark" : "light";
}

function normalizeMemberLabels(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    const labels = raw.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
    if (labels.length > 0) return labels;
  }
  return ["Alex (You)", "Housemate B", "Housemate C", "Housemate D"];
}

/** Seeds all 9 Supabase tables for a newly signed-in user (or after Reset Sample Data). */
export async function seedUserHouseFlowState(
  client: SupabaseClient,
  userId: string
): Promise<HouseFlowState> {
  const seed = createSeedState();
  const householdId = seed.household.id;

  const { error: householdError } = await client.from("households").insert({
    id: householdId,
    user_id: userId,
    name: seed.household.name,
    invite_code: seed.household.inviteCode,
    garbage_day: dayOfWeekToName(seed.household.garbageDay),
    member_labels: seed.household.memberLabels,
  });
  throwIfError(householdError, "Failed to create household");

  const housemateRows = seed.household.memberLabels.map((label) => ({
    id: generateUuid(),
    household_id: householdId,
    user_id: userId,
    display_label: label,
    active_member_label: seed.preferences.activeMemberLabel,
  }));

  const [
    housematesRes,
    dishesRes,
    choresRes,
    suppliesRes,
    repairsRes,
    rulesRes,
    remindersRes,
    prefsRes,
  ] = await Promise.all([
    client.from("housemates").insert(housemateRows),
    client.from("dish_entries").insert(
      seed.dishes.map((d) => ({
        id: d.id,
        household_id: householdId,
        user_id: userId,
        logged_by_label: d.loggedByLabel,
        description: d.description,
        created_at: d.createdAt,
        cleared_at: d.clearedAt,
      }))
    ),
    client.from("chores").insert(
      seed.chores.map((c) => ({
        id: c.id,
        household_id: householdId,
        user_id: userId,
        title: c.title,
        area: c.area,
        status: c.status,
        assigned_to_label: c.assignedToLabel,
        is_weekly_rotation: c.isWeeklyRotation,
        rotation_index: c.rotationIndex,
        completed_at: c.completedAt,
      }))
    ),
    client.from("supply_items").insert(
      seed.supplies.map((s) => ({
        id: s.id,
        household_id: householdId,
        user_id: userId,
        name: s.name,
        status: s.status,
        note: s.note,
        updated_by_label: s.updatedByLabel,
        updated_at: s.updatedAt,
      }))
    ),
    client.from("repair_issues").insert(
      seed.repairs.map((r) => ({
        id: r.id,
        household_id: householdId,
        user_id: userId,
        title: r.title,
        location: r.location,
        status: r.status,
        logged_by_label: r.loggedByLabel,
        created_at: r.createdAt,
        reported_at: r.reportedAt,
        fixed_at: r.fixedAt,
      }))
    ),
    client.from("house_rules").insert(
      seed.rules.map((rule) => ({
        id: rule.id,
        household_id: householdId,
        user_id: userId,
        title: rule.title,
        subtitle: rule.subtitle,
        checked: rule.checked,
        last_checked_at: rule.lastCheckedAt,
      }))
    ),
    client.from("reminders").insert(
      seed.dishes.map((d) => ({
        id: generateUuid(),
        household_id: householdId,
        user_id: userId,
        dish_entry_id: d.id,
        chore_id: null,
        reminder_type: "dish_daytime",
        target_label: d.loggedByLabel,
        status: "pending",
        scheduled_for: new Date(
          Date.parse(d.createdAt) + DISH_REMINDER_THRESHOLD_MS
        ).toISOString(),
        sent_at: null,
      }))
    ),
    client.from("ui_preferences").upsert(
      {
        user_id: userId,
        household_id: householdId,
        theme: seed.preferences.theme,
        active_tab: seed.preferences.activeTab,
        active_member_label: seed.preferences.activeMemberLabel,
        simulated_hours_offset: seed.preferences.simulatedHoursOffset,
        force_garbage_eve: seed.preferences.forceGarbageEve,
      },
      { onConflict: "user_id" }
    ),
  ]);

  throwIfError(housematesRes.error, "Failed to seed housemates");
  throwIfError(dishesRes.error, "Failed to seed dish entries");
  throwIfError(choresRes.error, "Failed to seed chores");
  throwIfError(suppliesRes.error, "Failed to seed supply items");
  throwIfError(repairsRes.error, "Failed to seed repair issues");
  throwIfError(rulesRes.error, "Failed to seed house rules");
  throwIfError(remindersRes.error, "Failed to seed reminders");
  throwIfError(prefsRes.error, "Failed to seed UI preferences");

  return seed;
}

/** Loads the signed-in user's HouseFlow state from Supabase, seeding defaults on first login. */
export async function loadUserHouseFlowState(
  client: SupabaseClient,
  userId: string
): Promise<HouseFlowState> {
  const { data: householdsData, error: householdsError } = await client
    .from("households")
    .select("id, user_id, name, invite_code, garbage_day, member_labels, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(1);

  throwIfError(householdsError, "Failed to load household");

  const householdRow = (householdsData?.[0] ?? null) as HouseholdRow | null;
  if (!householdRow) {
    return seedUserHouseFlowState(client, userId);
  }

  const householdId = householdRow.id;
  const memberLabels = normalizeMemberLabels(householdRow.member_labels);

  const [
    dishesRes,
    choresRes,
    suppliesRes,
    repairsRes,
    rulesRes,
    remindersRes,
    prefsRes,
  ] = await Promise.all([
    client
      .from("dish_entries")
      .select("id, household_id, user_id, logged_by_label, description, created_at, cleared_at")
      .eq("household_id", householdId)
      .order("created_at", { ascending: false }),
    client
      .from("chores")
      .select("id, household_id, user_id, title, area, status, assigned_to_label, is_weekly_rotation, rotation_index, completed_at, created_at")
      .eq("household_id", householdId)
      .order("created_at", { ascending: true }),
    client
      .from("supply_items")
      .select("id, household_id, user_id, name, status, note, updated_by_label, updated_at, created_at")
      .eq("household_id", householdId)
      .order("updated_at", { ascending: false }),
    client
      .from("repair_issues")
      .select("id, household_id, user_id, title, location, status, logged_by_label, created_at, reported_at, fixed_at")
      .eq("household_id", householdId)
      .order("created_at", { ascending: false }),
    client
      .from("house_rules")
      .select("id, household_id, user_id, title, subtitle, checked, last_checked_at, created_at")
      .eq("household_id", householdId)
      .order("created_at", { ascending: true }),
    client
      .from("reminders")
      .select("id, household_id, user_id, dish_entry_id, chore_id, reminder_type, target_label, status, scheduled_for, sent_at, created_at")
      .eq("household_id", householdId)
      .order("created_at", { ascending: false }),
    client
      .from("ui_preferences")
      .select("id, user_id, household_id, theme, active_tab, active_member_label, simulated_hours_offset, force_garbage_eve")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  throwIfError(dishesRes.error, "Failed to load dish entries");
  throwIfError(choresRes.error, "Failed to load chores");
  throwIfError(suppliesRes.error, "Failed to load supply items");
  throwIfError(repairsRes.error, "Failed to load repair issues");
  throwIfError(rulesRes.error, "Failed to load house rules");
  throwIfError(remindersRes.error, "Failed to load reminders");
  throwIfError(prefsRes.error, "Failed to load UI preferences");

  const dishes: DishEntry[] = ((dishesRes.data ?? []) as DishEntryRow[]).map((row) => ({
    id: row.id,
    householdId: row.household_id,
    loggedByLabel: row.logged_by_label,
    description: row.description ?? "",
    createdAt: row.created_at,
    clearedAt: row.cleared_at,
  }));

  const chores: Chore[] = ((choresRes.data ?? []) as ChoreRow[]).map((row) => ({
    id: row.id,
    householdId: row.household_id,
    title: row.title,
    area: row.area as ChoreArea,
    status: row.status as ChoreStatus,
    assignedToLabel: row.assigned_to_label ?? memberLabels[0],
    isWeeklyRotation: row.is_weekly_rotation,
    rotationIndex: row.rotation_index ?? 0,
    completedAt: row.completed_at,
  }));

  const supplies: SupplyItem[] = ((suppliesRes.data ?? []) as SupplyItemRow[]).map((row) => ({
    id: row.id,
    householdId: row.household_id,
    name: row.name,
    status: row.status as SupplyStatus,
    note: row.note ?? "",
    updatedByLabel: row.updated_by_label,
    updatedAt: row.updated_at,
  }));

  const repairs: RepairIssue[] = ((repairsRes.data ?? []) as RepairIssueRow[]).map((row) => ({
    id: row.id,
    householdId: row.household_id,
    title: row.title,
    location: row.location,
    status: normalizeRepairStatus(row.status),
    loggedByLabel: row.logged_by_label,
    createdAt: row.created_at,
    reportedAt: row.reported_at ?? row.created_at,
    fixedAt: row.fixed_at,
  }));

  const rules: HouseRule[] = ((rulesRes.data ?? []) as HouseRuleRow[]).map((row) => ({
    id: row.id,
    householdId: row.household_id,
    title: row.title,
    subtitle: row.subtitle ?? "",
    checked: row.checked,
    lastCheckedAt: row.last_checked_at,
  }));

  const reminders = (remindersRes.data ?? []) as ReminderRow[];
  const weekNumber =
    1 + reminders.filter((r) => r.reminder_type === "weekly_rotation").length;
  const clearedTrashReminder = reminders.find(
    (r) => r.reminder_type === "garbage_eve" && r.status === "cleared"
  );

  const prefsRow = (prefsRes.data ?? null) as UiPreferencesRow | null;
  const activeMemberCandidate = prefsRow?.active_member_label ?? memberLabels[0];
  const activeMemberLabel = memberLabels.includes(activeMemberCandidate)
    ? activeMemberCandidate
    : memberLabels[0];

  const preferences: UiPreferences = {
    theme: normalizeTheme(prefsRow?.theme),
    activeTab: normalizeTab(prefsRow?.active_tab),
    activeMemberLabel,
    simulatedHoursOffset: prefsRow?.simulated_hours_offset ?? 0,
    forceGarbageEve: prefsRow?.force_garbage_eve ?? false,
  };

  return {
    household: {
      id: householdRow.id,
      name: householdRow.name,
      inviteCode: householdRow.invite_code,
      garbageDay: dayNameToOfWeek(householdRow.garbage_day),
      memberLabels,
    },
    dishes,
    chores,
    supplies,
    repairs,
    rules,
    preferences,
    weekNumber,
    trashCompletedBy: clearedTrashReminder?.target_label ?? null,
  };
}

/** Deletes the user's current household data (cascading to child tables) and re-seeds defaults. */
export async function resetUserHouseFlowState(
  client: SupabaseClient,
  userId: string
): Promise<HouseFlowState> {
  const { error: deleteHouseholdsError } = await client
    .from("households")
    .delete()
    .eq("user_id", userId);
  throwIfError(deleteHouseholdsError, "Failed to clear existing household");

  const { error: deletePrefsError } = await client
    .from("ui_preferences")
    .delete()
    .eq("user_id", userId);
  throwIfError(deletePrefsError, "Failed to reset UI preferences");

  return seedUserHouseFlowState(client, userId);
}

/** Saves UI preferences (theme, active tab, active member, and preview toggles) to ui_preferences. */
export async function upsertUiPreferences(
  client: SupabaseClient,
  userId: string,
  householdId: string,
  preferences: UiPreferences
): Promise<void> {
  const { error } = await client.from("ui_preferences").upsert(
    {
      user_id: userId,
      household_id: householdId,
      theme: preferences.theme,
      active_tab: preferences.activeTab,
      active_member_label: preferences.activeMemberLabel,
      simulated_hours_offset: preferences.simulatedHoursOffset,
      force_garbage_eve: preferences.forceGarbageEve,
    },
    { onConflict: "user_id" }
  );
  throwIfError(error, "Failed to save UI preferences");
}

export async function insertDishEntry(
  client: SupabaseClient,
  userId: string,
  dish: DishEntry
): Promise<void> {
  const { error: dishError } = await client.from("dish_entries").insert({
    id: dish.id,
    household_id: dish.householdId,
    user_id: userId,
    logged_by_label: dish.loggedByLabel,
    description: dish.description,
    created_at: dish.createdAt,
    cleared_at: dish.clearedAt,
  });
  throwIfError(dishError, "Failed to save dirty dish entry");

  const scheduledFor = new Date(
    Date.parse(dish.createdAt) + DISH_REMINDER_THRESHOLD_MS
  ).toISOString();

  const { error: reminderError } = await client.from("reminders").insert({
    id: generateUuid(),
    household_id: dish.householdId,
    user_id: userId,
    dish_entry_id: dish.id,
    chore_id: null,
    reminder_type: "dish_daytime",
    target_label: dish.loggedByLabel,
    status: "pending",
    scheduled_for: scheduledFor,
    sent_at: null,
  });
  throwIfError(reminderError, "Failed to schedule daytime dish reminder");
}

export async function clearDishEntry(
  client: SupabaseClient,
  dishId: string,
  clearedAt: string
): Promise<void> {
  const { error: dishError } = await client
    .from("dish_entries")
    .update({ cleared_at: clearedAt })
    .eq("id", dishId);
  throwIfError(dishError, "Failed to clear dish entry");

  const { error: reminderError } = await client
    .from("reminders")
    .update({ status: "cleared" })
    .eq("dish_entry_id", dishId);
  throwIfError(reminderError, "Failed to clear dish reminder");
}

export async function markTrashDoneInDb(
  client: SupabaseClient,
  userId: string,
  householdId: string,
  completedByLabel: string
): Promise<void> {
  const nowIso = new Date().toISOString();
  const { error: deleteError } = await client
    .from("reminders")
    .delete()
    .eq("household_id", householdId)
    .eq("reminder_type", "garbage_eve");
  throwIfError(deleteError, "Failed to clear previous garbage reminder");

  const { error: insertError } = await client.from("reminders").insert({
    id: generateUuid(),
    household_id: householdId,
    user_id: userId,
    dish_entry_id: null,
    chore_id: null,
    reminder_type: "garbage_eve",
    target_label: completedByLabel,
    status: "cleared",
    scheduled_for: nowIso,
    sent_at: nowIso,
  });
  throwIfError(insertError, "Failed to record trash completion");
}

export async function updateGarbageDayInDb(
  client: SupabaseClient,
  householdId: string,
  garbageDay: DayOfWeek
): Promise<void> {
  const { error: householdError } = await client
    .from("households")
    .update({ garbage_day: dayOfWeekToName(garbageDay) })
    .eq("id", householdId);
  throwIfError(householdError, "Failed to update garbage pickup day");

  const { error: reminderError } = await client
    .from("reminders")
    .delete()
    .eq("household_id", householdId)
    .eq("reminder_type", "garbage_eve");
  throwIfError(reminderError, "Failed to reset garbage reminder");
}

export async function insertChoreInDb(
  client: SupabaseClient,
  userId: string,
  chore: Chore
): Promise<void> {
  const { error } = await client.from("chores").insert({
    id: chore.id,
    household_id: chore.householdId,
    user_id: userId,
    title: chore.title,
    area: chore.area,
    status: chore.status,
    assigned_to_label: chore.assignedToLabel,
    is_weekly_rotation: chore.isWeeklyRotation,
    rotation_index: chore.rotationIndex,
    completed_at: chore.completedAt,
  });
  throwIfError(error, "Failed to save chore");
}

export async function updateChoreStatusInDb(
  client: SupabaseClient,
  choreId: string,
  status: ChoreStatus,
  completedAt: string | null
): Promise<void> {
  const { error } = await client
    .from("chores")
    .update({ status, completed_at: completedAt })
    .eq("id", choreId);
  throwIfError(error, "Failed to update chore status");
}

export async function advanceWeeklyRotationInDb(
  client: SupabaseClient,
  userId: string,
  householdId: string,
  updatedWeeklyChores: Chore[],
  targetLabel: string
): Promise<void> {
  const updates = updatedWeeklyChores.map((chore) =>
    client
      .from("chores")
      .update({
        rotation_index: chore.rotationIndex,
        assigned_to_label: chore.assignedToLabel,
        status: chore.status,
        completed_at: chore.completedAt,
      })
      .eq("id", chore.id)
  );

  const results = await Promise.all(updates);
  for (const res of results) {
    throwIfError(res.error, "Failed to advance weekly rotation");
  }

  const nowIso = new Date().toISOString();
  const { error: clearTrashError } = await client
    .from("reminders")
    .delete()
    .eq("household_id", householdId)
    .eq("reminder_type", "garbage_eve");
  throwIfError(clearTrashError, "Failed to reset weekly trash reminder");

  const { error: weekReminderError } = await client.from("reminders").insert({
    id: generateUuid(),
    household_id: householdId,
    user_id: userId,
    dish_entry_id: null,
    chore_id: updatedWeeklyChores[0]?.id ?? null,
    reminder_type: "weekly_rotation",
    target_label: targetLabel,
    status: "sent",
    scheduled_for: nowIso,
    sent_at: nowIso,
  });
  throwIfError(weekReminderError, "Failed to record weekly rotation");
}

export async function insertSupplyItemInDb(
  client: SupabaseClient,
  userId: string,
  item: SupplyItem
): Promise<void> {
  const { error } = await client.from("supply_items").insert({
    id: item.id,
    household_id: item.householdId,
    user_id: userId,
    name: item.name,
    status: item.status,
    note: item.note,
    updated_by_label: item.updatedByLabel,
    updated_at: item.updatedAt,
  });
  throwIfError(error, "Failed to add supply item");
}

export async function updateSupplyItemStatusInDb(
  client: SupabaseClient,
  supplyId: string,
  status: SupplyStatus,
  updatedByLabel: string,
  updatedAt: string
): Promise<void> {
  const { error } = await client
    .from("supply_items")
    .update({
      status,
      updated_by_label: updatedByLabel,
      updated_at: updatedAt,
    })
    .eq("id", supplyId);
  throwIfError(error, "Failed to update supply item");
}

export async function insertRepairIssueInDb(
  client: SupabaseClient,
  userId: string,
  repair: RepairIssue
): Promise<void> {
  const { error } = await client.from("repair_issues").insert({
    id: repair.id,
    household_id: repair.householdId,
    user_id: userId,
    title: repair.title,
    location: repair.location,
    status: repair.status,
    logged_by_label: repair.loggedByLabel,
    created_at: repair.createdAt,
    reported_at: repair.reportedAt,
    fixed_at: repair.fixedAt,
  });
  throwIfError(error, "Failed to report repair issue");
}

export async function updateRepairIssueStatusInDb(
  client: SupabaseClient,
  repairId: string,
  status: RepairStatus,
  fixedAt: string | null
): Promise<void> {
  const { error } = await client
    .from("repair_issues")
    .update({ status, fixed_at: fixedAt })
    .eq("id", repairId);
  throwIfError(error, "Failed to update repair issue");
}

export async function insertHouseRuleInDb(
  client: SupabaseClient,
  userId: string,
  rule: HouseRule
): Promise<void> {
  const { error } = await client.from("house_rules").insert({
    id: rule.id,
    household_id: rule.householdId,
    user_id: userId,
    title: rule.title,
    subtitle: rule.subtitle,
    checked: rule.checked,
    last_checked_at: rule.lastCheckedAt,
  });
  throwIfError(error, "Failed to add house rule");
}

export async function updateHouseRuleCheckedInDb(
  client: SupabaseClient,
  ruleId: string,
  checked: boolean,
  lastCheckedAt: string | null
): Promise<void> {
  const { error } = await client
    .from("house_rules")
    .update({ checked, last_checked_at: lastCheckedAt })
    .eq("id", ruleId);
  throwIfError(error, "Failed to update house rule");
}

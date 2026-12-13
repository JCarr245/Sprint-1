import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  advanceWeeklyRotation,
  cycleChoreStatus,
  formatElapsed,
  isDishReminderActive,
  isGarbageNight,
} from "@/lib/logic";
import { createSeedState } from "@/lib/seed";
import { getSupabaseConfig, isSupabaseConfigured } from "@/lib/supabaseClient";
import {
  insertDishEntry,
  loadUserHouseFlowState,
  resetUserHouseFlowState,
  upsertUiPreferences,
} from "@/lib/supabaseData";
import { createMockSupabase, createTestUser } from "./mockSupabase";

describe("HouseFlow Supabase client, persistence, and domain logic", () => {
  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalPubKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://demo-project.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_demo_key";
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = originalPubKey;
    vi.restoreAllMocks();
  });

  it("reads public URL and publishable key from env, strips /rest/v1/, and rejects placeholder values", () => {
    expect(isSupabaseConfigured()).toBe(true);
    expect(getSupabaseConfig()).toEqual({
      url: "https://demo-project.supabase.co",
      publishableKey: "sb_publishable_demo_key",
      configured: true,
    });

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://demo-project.supabase.co/rest/v1/";
    expect(getSupabaseConfig().url).toBe("https://demo-project.supabase.co");

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://your-project-ref.supabase.co";
    expect(isSupabaseConfigured()).toBe(false);
  });

  it("seeds Supabase tables on first load and persists mutations without localStorage", async () => {
    const user = createTestUser();
    const mock = createMockSupabase(user);

    const initial = await loadUserHouseFlowState(mock.client, user.id);
    expect(initial.household.name).toBe("Maple St. House");
    expect(mock.tables.households).toHaveLength(1);
    expect(mock.tables.chores).toHaveLength(4);
    expect(mock.tables.supply_items).toHaveLength(4);

    await upsertUiPreferences(mock.client, user.id, initial.household.id, {
      ...initial.preferences,
      theme: "dark",
    });

    const newDish = {
      id: "44444444-4444-4444-8444-444444444499",
      householdId: initial.household.id,
      loggedByLabel: "Alex (You)",
      description: "Blender pitcher",
      createdAt: new Date().toISOString(),
      clearedAt: null,
    };
    await insertDishEntry(mock.client, user.id, newDish);

    const reloaded = await loadUserHouseFlowState(mock.client, user.id);
    expect(reloaded.preferences.theme).toBe("dark");
    expect(reloaded.dishes.some((d) => d.description === "Blender pitcher")).toBe(true);

    const reset = await resetUserHouseFlowState(mock.client, user.id);
    expect(reset.preferences.theme).toBe("light");
    expect(reset.dishes.some((d) => d.description === "Blender pitcher")).toBe(false);
  });

  it("activates dish reminder after 2 hours when uncleaned and cancels when cleared", () => {
    const now = 1_700_000_000_000;
    const seed = createSeedState(now);
    const overdueDish = seed.dishes[0];
    const recentDish = seed.dishes[1];

    expect(isDishReminderActive(overdueDish, now)).toBe(true);
    expect(isDishReminderActive(recentDish, now)).toBe(false);
    expect(
      isDishReminderActive({ ...overdueDish, clearedAt: new Date(now).toISOString() }, now)
    ).toBe(false);
    expect(formatElapsed(overdueDish.createdAt, now)).toBe("3h 20m ago");
  });

  it("detects the night before garbage day", () => {
    const mondayMs = new Date(2026, 10, 23, 20, 0, 0).getTime();
    const wednesdayMs = new Date(2026, 10, 25, 20, 0, 0).getTime();

    expect(isGarbageNight(2, mondayMs, false)).toBe(true);
    expect(isGarbageNight(2, wednesdayMs, false)).toBe(false);
    expect(isGarbageNight(2, wednesdayMs, true)).toBe(true);
  });

  it("cycles chore status and advances weekly rotation fairly", () => {
    expect(cycleChoreStatus("open")).toBe("in_progress");
    expect(cycleChoreStatus("in_progress")).toBe("completed");
    expect(cycleChoreStatus("completed")).toBe("open");

    const seed = createSeedState();
    const nextWeek = advanceWeeklyRotation(seed.chores, seed.household.memberLabels);

    expect(nextWeek[0].assignedToLabel).toBe("Housemate B");
    expect(nextWeek[1].assignedToLabel).toBe("Housemate D");
    expect(nextWeek[1].status).toBe("open");
  });
});

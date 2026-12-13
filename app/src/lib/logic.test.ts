import { describe, expect, it } from "vitest";
import { advanceWeeklyRotation, DISH_REMINDER_THRESHOLD_MS, isDishReminderActive } from "./logic";
import { Chore, DishEntry } from "./types";

describe("US-1 & US-4 chore and dish logic", () => {
  it("US-1: does not trigger dish reminder when cleared, before threshold, or on invalid timestamp", () => {
    const baseMs = Date.parse("2026-12-07T10:00:00.000Z");
    const baseDish: DishEntry = {
      id: "dish-1",
      householdId: "house-1",
      loggedByLabel: "Alex",
      description: "Pasta pot",
      createdAt: "2026-12-07T10:00:00.000Z",
      clearedAt: null,
    };

    expect(isDishReminderActive(baseDish, baseMs + DISH_REMINDER_THRESHOLD_MS - 1)).toBe(false);
    expect(isDishReminderActive(baseDish, baseMs + DISH_REMINDER_THRESHOLD_MS)).toBe(true);
    expect(
      isDishReminderActive(
        { ...baseDish, clearedAt: "2026-12-07T11:00:00.000Z" },
        baseMs + DISH_REMINDER_THRESHOLD_MS
      )
    ).toBe(false);
    expect(
      isDishReminderActive(
        { ...baseDish, createdAt: "not-a-valid-date" },
        baseMs + DISH_REMINDER_THRESHOLD_MS
      )
    ).toBe(false);
  });

  it("US-4: cycles weekly cleaning assignments to the next housemate and resets status", () => {
    const members = ["Alex", "Sam", "Jordan"];
    const chores: Chore[] = [
      {
        id: "chore-weekly",
        householdId: "house-1",
        title: "Bathroom Scrub & Vanity",
        area: "bathroom",
        status: "completed",
        assignedToLabel: "Alex",
        isWeeklyRotation: true,
        rotationIndex: 0,
        completedAt: "2026-12-06T18:00:00.000Z",
      },
      {
        id: "chore-adhoc",
        householdId: "house-1",
        title: "Replace porch light bulb",
        area: "exterior",
        status: "in_progress",
        assignedToLabel: "Sam",
        isWeeklyRotation: false,
        rotationIndex: 0,
        completedAt: null,
      },
    ];

    const rotated = advanceWeeklyRotation(chores, members);
    expect(rotated[0]).toMatchObject({
      rotationIndex: 1,
      assignedToLabel: "Sam",
      status: "open",
      completedAt: null,
    });
    expect(rotated[1]).toEqual(chores[1]);
    expect(advanceWeeklyRotation(chores, [])).toEqual(chores);
  });
});

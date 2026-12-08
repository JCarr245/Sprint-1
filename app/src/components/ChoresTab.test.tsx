import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Chore } from "@/lib/types";
import ChoresTab from "./ChoresTab";

describe("US-4 ChoresTab weekly progress display", () => {
  it("US-4: displays completed count and progress bar for weekly rotating chores", () => {
    const chores: Chore[] = [
      {
        id: "weekly-1",
        householdId: "house-1",
        title: "Kitchen, Microwave & Fridge Cleanout",
        area: "kitchen",
        status: "completed",
        assignedToLabel: "Alex",
        isWeeklyRotation: true,
        rotationIndex: 0,
        completedAt: "2026-12-08T09:00:00.000Z",
      },
      {
        id: "weekly-2",
        householdId: "house-1",
        title: "Bathroom Scrub & Vanity",
        area: "bathroom",
        status: "open",
        assignedToLabel: "Sam",
        isWeeklyRotation: true,
        rotationIndex: 1,
        completedAt: null,
      },
    ];

    render(
      <ChoresTab
        chores={chores}
        memberLabels={["Alex", "Sam"]}
        weekNumber={3}
        garbageDay={2}
        onCycleChore={vi.fn()}
        onAdvanceWeek={vi.fn()}
        onChangeGarbageDay={vi.fn()}
        onOpenAddChore={vi.fn()}
      />
    );

    expect(
      screen.getByText("Week 3 · 1/2 completed · Weekly reminders active")
    ).toBeInTheDocument();

    const progressbar = screen.getByRole("progressbar", {
      name: "Weekly chores progress",
    });
    expect(progressbar).toHaveAttribute("aria-valuenow", "1");
    expect(progressbar).toHaveAttribute("aria-valuemax", "2");
  });
});

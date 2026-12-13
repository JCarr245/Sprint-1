import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import QuickAddModal from "./QuickAddModal";

describe("US-1 QuickAddModal dirty dish logging", () => {
  it("US-1: rejects empty or whitespace-only dish entry without submitting or closing", () => {
    const onClose = vi.fn();
    const onAddDish = vi.fn();
    const onAddChore = vi.fn();

    render(
      <QuickAddModal
        initialMode="dish"
        memberLabels={["Alex", "Sam"]}
        activeMemberLabel="Alex"
        onClose={onClose}
        onAddDish={onAddDish}
        onAddChore={onAddChore}
      />
    );

    const input = screen.getByLabelText("What did you leave in the sink?");
    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Save Dirty Dishes" }));

    expect(onAddDish).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "Skillet and spatula" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Dirty Dishes" }));

    expect(onAddDish).toHaveBeenCalledWith("Skillet and spatula");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

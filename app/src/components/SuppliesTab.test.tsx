import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SupplyItem } from "@/lib/types";
import SuppliesTab from "./SuppliesTab";

describe("US-5 SuppliesTab status summary badges", () => {
  it("US-5: displays Out, Low, and Stocked summary counts and restock badge", () => {
    const supplies: SupplyItem[] = [
      {
        id: "sup-1",
        householdId: "house-1",
        name: "Dish Soap",
        status: "out",
        note: "",
        updatedByLabel: "Alex",
        updatedAt: "2026-12-08T09:00:00.000Z",
      },
      {
        id: "sup-2",
        householdId: "house-1",
        name: "Trash Bags",
        status: "low",
        note: "3 left",
        updatedByLabel: "Sam",
        updatedAt: "2026-12-08T09:00:00.000Z",
      },
      {
        id: "sup-3",
        householdId: "house-1",
        name: "Toilet Paper",
        status: "stocked",
        note: "",
        updatedByLabel: "Jordan",
        updatedAt: "2026-12-08T09:00:00.000Z",
      },
    ];

    render(
      <SuppliesTab
        supplies={supplies}
        onSetSupplyStatus={vi.fn()}
        onAddSupply={vi.fn()}
      />
    );

    expect(screen.getByText("2 need restock")).toBeInTheDocument();
    expect(screen.getByText("Out: 1")).toBeInTheDocument();
    expect(screen.getByText("Low: 1")).toBeInTheDocument();
    expect(screen.getByText("Stocked: 1")).toBeInTheDocument();
  });
});

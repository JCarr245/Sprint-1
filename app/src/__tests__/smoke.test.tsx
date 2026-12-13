import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockSupabase, createTestUser } from "./mockSupabase";

const mockController = createMockSupabase(createTestUser());

vi.mock("@/lib/supabaseClient", () => ({
  getSupabaseClient: () => mockController.client,
  isSupabaseConfigured: () => true,
}));

import HomePage from "@/app/page";

describe("HouseFlow shell and navigation", () => {
  beforeEach(() => {
    mockController.setSignedInUser(createTestUser());
    mockController.resetTables();
    document.documentElement.classList.remove("dark");
  });

  it("renders the household header, daily rules on Today, and switches between all 4 tabs", async () => {
    render(<HomePage />);

    expect(
      await screen.findByRole("heading", { name: "Maple St. House" })
    ).toBeInTheDocument();
    expect(screen.getByText("Dirty Dishes in Sink")).toBeInTheDocument();
    expect(screen.getByText("House Rules & Night Check")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Supplies" }));
    expect(screen.getByText("Shared House Supplies")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Chores" }));
    expect(screen.getByText("Weekly House & Exterior")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Repairs" }));
    expect(screen.getByText("Repairs & Landlord Log")).toBeInTheDocument();
  });

  it("toggles Light and Dark Mode and updates document class", async () => {
    render(<HomePage />);

    await screen.findByRole("heading", { name: "Maple St. House" });
    const modeBtn = screen.getByRole("button", { name: /Mode:/ });
    expect(modeBtn).toHaveTextContent("Mode: Dark");

    fireEvent.click(modeBtn);
    expect(modeBtn).toHaveTextContent("Mode: Light");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});

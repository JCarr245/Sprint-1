import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockSupabase } from "./mockSupabase";

const mockController = createMockSupabase(null);
let returnNullClient = false;

vi.mock("@/lib/supabaseClient", () => ({
  getSupabaseClient: () => (returnNullClient ? null : mockController.client),
  isSupabaseConfigured: () => !returnNullClient,
}));

import HomePage from "@/app/page";

describe("HouseFlow Email Sign-In & Auth Gate", () => {
  beforeEach(() => {
    returnNullClient = false;
    mockController.setSignedInUser(null);
    mockController.resetTables();
    document.documentElement.classList.remove("dark");
  });

  it("shows setup instructions when Supabase env vars are missing", async () => {
    returnNullClient = true;
    render(<HomePage />);

    expect(
      await screen.findByText("Supabase configuration needed")
    ).toBeInTheDocument();
    expect(screen.getByText(/NEXT_PUBLIC_SUPABASE_URL/)).toBeInTheDocument();
  });

  it("blocks unauthenticated visitors and signs in with email and password", async () => {
    render(<HomePage />);

    expect(
      await screen.findByRole("button", { name: "Sign In with Email" })
    ).toBeInTheDocument();
    expect(screen.queryByText("Dirty Dishes in Sink")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "alex@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign In with Email" }));

    expect(
      await screen.findByRole("heading", { name: "Maple St. House" })
    ).toBeInTheDocument();
    expect(screen.queryByText("alex@example.test")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Sign Out" }));
    expect(
      await screen.findByRole("button", { name: "Sign In with Email" })
    ).toBeInTheDocument();
  });

  it("supports sending a one-time magic sign-in link", async () => {
    render(<HomePage />);

    await screen.findByRole("button", { name: "Sign In with Email" });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "alex@example.test" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Send magic sign-in link instead" })
    );

    expect(
      await screen.findByText("Check your inbox for a one-time sign-in link.")
    ).toBeInTheDocument();
  });
});

import { SupabaseClient } from "@supabase/supabase-js";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AuthScreen from "./AuthScreen";

describe("US-8 AuthScreen verified access and error handling", () => {
  it("US-8: shows validation and auth errors when credentials are missing, invalid, or client is unconfigured", async () => {
    const signInWithPassword = vi.fn().mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });
    const fakeClient = {
      auth: {
        signInWithPassword,
        signUp: vi.fn(),
        signInWithOtp: vi.fn(),
      },
    } as unknown as SupabaseClient;

    const { rerender } = render(<AuthScreen client={fakeClient} />);

    // Missing credentials should fail validation locally before calling Supabase Auth
    const submitBtn = screen.getByRole("button", { name: "Sign In with Email" });
    const form = submitBtn.closest("form")!;
    fireEvent.submit(form);
    expect(screen.getByRole("alert")).toHaveTextContent("Enter both your email and password.");
    expect(signInWithPassword).not.toHaveBeenCalled();

    // Failed auth response should surface the error message
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alex@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrongpass" } });
    fireEvent.submit(form);

    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "alex@example.com",
      password: "wrongpass",
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid login credentials");

    // Missing Supabase client should block access and show configuration alert
    rerender(<AuthScreen client={null} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Supabase configuration needed");
  });
});

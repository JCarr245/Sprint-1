"use client";

import { useState } from "react";
import { SupabaseClient } from "@supabase/supabase-js";

interface AuthScreenProps {
  client: SupabaseClient | null;
}

/** Mobile-first email sign-in and account creation screen for HouseFlow. */
export default function AuthScreen({ client }: AuthScreenProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!client) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg("Enter both your email and password.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      if (mode === "signin") {
        const { error } = await client.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          setErrorMsg(error.message);
        }
      } else {
        const { data, error } = await client.auth.signUp({
          email: trimmedEmail,
          password,
        });
        if (error) {
          setErrorMsg(error.message);
        } else if (data.user && !data.session) {
          setInfoMsg(
            "Account created. Check your email for the confirmation link, then sign in."
          );
          setMode("signin");
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to reach Supabase Auth."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMagicLink() {
    if (!client) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg("Enter your email first to receive a sign-in link.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      const { error } = await client.auth.signInWithOtp({
        email: trimmedEmail,
      });
      if (error) {
        setErrorMsg(error.message);
      } else {
        setInfoMsg("Check your inbox for a one-time sign-in link.");
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to send sign-in link."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-200 px-3 py-8 text-gray-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-[390px] overflow-hidden rounded-[28px] border border-gray-200 bg-gray-50 shadow-lg dark:border-slate-700 dark:bg-slate-900">
        <header className="border-b border-gray-200 bg-white px-5 py-4 dark:border-slate-700 dark:bg-slate-800">
          <h1 className="text-lg font-bold">HouseFlow</h1>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-slate-400">
            Sign in with your email to access your household hub.
          </p>
        </header>

        <main className="p-5">
          {!client ? (
            <div
              role="alert"
              className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950"
            >
              <p className="font-bold">Supabase configuration needed</p>
              <p>
                Add your project URL and publishable key to{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                  app/.env.local
                </code>{" "}
                using{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                  NEXT_PUBLIC_SUPABASE_URL
                </code>{" "}
                and{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
                </code>
                , then restart the dev server.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-gray-200 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setErrorMsg(null);
                  }}
                  className={
                    mode === "signin"
                      ? "rounded-lg bg-white py-1.5 text-xs font-semibold text-gray-900 shadow-sm dark:bg-slate-700 dark:text-slate-100"
                      : "rounded-lg py-1.5 text-xs font-semibold text-gray-600 dark:text-slate-400"
                  }
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setErrorMsg(null);
                  }}
                  className={
                    mode === "signup"
                      ? "rounded-lg bg-white py-1.5 text-xs font-semibold text-gray-900 shadow-sm dark:bg-slate-700 dark:text-slate-100"
                      : "rounded-lg py-1.5 text-xs font-semibold text-gray-600 dark:text-slate-400"
                  }
                >
                  Create Account
                </button>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                >
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div
                  role="status"
                  className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-900"
                >
                  {infoMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold text-gray-700 dark:text-slate-200"
                  >
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 focus:border-teal-600 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-semibold text-gray-700 dark:text-slate-200"
                  >
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={
                      mode === "signin" ? "current-password" : "new-password"
                    }
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 focus:border-teal-600 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-teal-700 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-400 dark:text-teal-950"
                >
                  {submitting
                    ? "Working..."
                    : mode === "signin"
                    ? "Sign In with Email"
                    : "Create Account"}
                </button>
              </form>

              <div className="border-t border-gray-200 pt-3 text-center dark:border-slate-700">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleMagicLink}
                  className="text-xs font-medium text-teal-700 hover:underline disabled:opacity-60 dark:text-teal-300"
                >
                  Send magic sign-in link instead
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

import { createClient, SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;

function isPlaceholderValue(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return (
    trimmed.includes("your-project-ref") ||
    trimmed.includes("your_key_here") ||
    trimmed === "https://example.supabase.co"
  );
}

function normalizeSupabaseUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  return trimmed.replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "");
}

/** Reads public Supabase URL and publishable key from Next.js public env vars (never secret keys). */
export function getSupabaseConfig(): {
  url: string | undefined;
  publishableKey: string | undefined;
  configured: boolean;
} {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const publishableKey = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();

  const configured =
    !isPlaceholderValue(url) && !isPlaceholderValue(publishableKey);

  return { url, publishableKey, configured };
}

/** Returns true when app/.env.local has non-placeholder Supabase public credentials. */
export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig().configured;
}

/**
 * Returns a singleton browser Supabase client created with the public URL and publishable key.
 * Returns null when credentials are not yet configured.
 */
export function getSupabaseClient(): SupabaseClient | null {
  const { url, publishableKey, configured } = getSupabaseConfig();
  if (!configured || !url || !publishableKey) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = createClient(url, publishableKey);
  }
  return cachedClient;
}

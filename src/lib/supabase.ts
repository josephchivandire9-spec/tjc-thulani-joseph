import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase browser client. Credentials come from environment variables only
 * (.env at the project root) — nothing is hardcoded, so the project stays
 * fully portable across GitHub / Supabase / any deployment target.
 */
const url = (import.meta.env['VITE_SUPABASE_URL'] as string | undefined)?.trim() ?? "";
const anonKey = (import.meta.env['VITE_SUPABASE_ANON_KEY'] as string | undefined)?.trim() ?? "";

/**
 * Guard: Supabase secret keys (`sb_secret_...`) must never run in a browser.
 * If mistakenly placed in VITE_SUPABASE_ANON_KEY, refuse to initialize the
 * client rather than leaking the key or triggering 401 storms in preview.
 */
export const isSupabaseSecretKeyRejected = anonKey.startsWith("sb_secret_");

if (isSupabaseSecretKeyRejected && typeof console !== "undefined") {
  console.warn(
    "[TJC OS] VITE_SUPABASE_ANON_KEY is set to a server-only sb_secret_ key. Replace it with your public anon / publishable key in environment settings and rotate the secret key in Supabase.",
  );
}

export const isSupabaseConfigured = Boolean(url && anonKey && !isSupabaseSecretKeyRejected);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "tjc-os-auth",
      },
    })
  : null;

export const MISSING_ENV_MESSAGE = isSupabaseSecretKeyRejected
  ? "VITE_SUPABASE_ANON_KEY is set to a secret key (sb_secret_). Replace it with your public anon/publishable key and rotate the secret key in Supabase, then reload."
  : "Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to the .env file at the project root, then reload.";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function readSupabaseConfig() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    throw new Error(
      "Supabase is not configured. Copy apps/app/.env.example to apps/app/.env.local and provide VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.",
    );
  }

  try {
    new URL(url);
  } catch {
    throw new Error("VITE_SUPABASE_URL must be a valid absolute URL.");
  }

  return { url, anonKey };
}

const { url, anonKey } = readSupabaseConfig();

/**
 * Shared browser client. Use only a Supabase publishable key or legacy anon key
 * here. A service_role/secret key must never be exposed to the browser.
 */
export const supabase: SupabaseClient = createClient(url, anonKey, {
  auth: {
    autoRefreshToken: true,
    detectSessionInUrl: true,
    persistSession: true,
  },
});

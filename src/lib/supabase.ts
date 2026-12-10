import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? "";
export const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? "";

export const missingSupabaseVars: string[] = [
  ...(!supabaseUrl ? ["VITE_SUPABASE_URL"] : []),
  ...(!supabaseAnonKey ? ["VITE_SUPABASE_ANON_KEY"] : []),
];

export const isSupabaseConfigured =
  missingSupabaseVars.length === 0 &&
  (supabaseUrl.startsWith("https://") || supabaseUrl.startsWith("http://"));

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

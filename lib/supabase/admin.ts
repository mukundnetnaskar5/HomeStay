/**
 * Admin Supabase client (secret key).
 *
 * BYPASSES Row-Level Security. Use ONLY for trusted server-side operations
 * such as tenant onboarding/provisioning and reading public-safe data for the
 * public marketing site. Never import this from client code — the `server-only`
 * guard will break the build if you try.
 */
import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";
import type { Database } from "@/lib/supabase/database.types";

export function createAdminClient() {
  return createSupabaseClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    serverEnv.SUPABASE_SECRET_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}

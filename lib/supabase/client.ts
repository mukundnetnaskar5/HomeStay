/**
 * Browser Supabase client (publishable key).
 *
 * Safe for the browser ONLY because Row-Level Security is enabled on every
 * table. Use this from Client Components. Authentication state is read from
 * cookies managed by `@supabase/ssr`.
 */
import { createBrowserClient } from "@supabase/ssr";
import { env } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

export function createClient() {
  return createBrowserClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
}

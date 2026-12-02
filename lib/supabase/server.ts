/**
 * Server Supabase client (publishable key + request cookies).
 *
 * Runs as the signed-in user, so Row-Level Security applies normally. Use this
 * from Server Components, Server Actions, and Route Handlers.
 *
 * Note (Cache Components): this reads request cookies, which is runtime data.
 * Call it only in request-time contexts — inside a Server Action / Route
 * Handler, or in a Server Component that sits under a `<Suspense>` boundary.
 */
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { env } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

export async function createClient() {
  // The Supabase auth client reads request cookies and uses Date.now() for
  // token-expiry checks. Opt every consumer into request-time rendering so
  // Cache Components doesn't try to prerender these dynamic reads.
  await connection();
  const cookieStore = await cookies();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // `setAll` was called from a Server Component where cookies are
            // read-only. Safe to ignore — session refresh happens in the proxy
            // (middleware) added in the auth task.
          }
        },
      },
    }
  );
}

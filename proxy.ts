import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { env } from "@/lib/env";

/**
 * Path segments that belong to the authenticated admin portal. Any request
 * whose first segment is one of these requires a signed-in user. Add new
 * admin sections here as they are built.
 */
const ADMIN_SEGMENTS = new Set([
  "dashboard",
  "bookings",
  "menu",
  "services",
  "rooms",
  "seasons",
  "settings",
  "voice",
]);

function isAdminPath(pathname: string): boolean {
  const first = pathname.split("/").filter(Boolean)[0];
  return first ? ADMIN_SEGMENTS.has(first) : false;
}

/**
 * Proxy (formerly Middleware). Refreshes the Supabase auth session on every
 * request and performs optimistic redirects:
 *   - unauthenticated user hitting an admin route  -> /login
 *   - authenticated user hitting /login            -> /dashboard
 * Real authorization is still enforced by RLS and server-side checks.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    }
  );

  // Verify the JWT locally (fast, no network). Only call getUser() — which
  // contacts the auth server and refreshes the cookie — when the token is
  // missing or close to expiry.
  let signedIn = false;
  try {
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims as { sub?: string; exp?: number } | undefined;
    if (claims?.sub) {
      signedIn = true;
      const nearExpiry =
        !claims.exp || claims.exp * 1000 - Date.now() < 60_000;
      if (nearExpiry) {
        const { data: u } = await supabase.auth.getUser();
        signedIn = Boolean(u.user);
      }
    } else {
      const { data: u } = await supabase.auth.getUser();
      signedIn = Boolean(u.user);
    }
  } catch {
    const { data: u } = await supabase.auth.getUser();
    signedIn = Boolean(u.user);
  }

  const { pathname } = request.nextUrl;

  if (!signedIn && isAdminPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect", pathname);
    return NextResponse.redirect(url);
  }

  if (signedIn && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    // Run on everything except Next internals and static asset files.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};

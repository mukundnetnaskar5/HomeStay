/**
 * Tenant & role resolution helpers (server-only).
 *
 * - For the admin portal, the tenant and role come from the signed-in user's
 *   membership (RLS-enforced via the cookie-based server client).
 * - For the public marketing site, the tenant is resolved from the URL slug.
 *   Public reads use the admin client to return only public-safe fields while
 *   a dedicated public RLS policy is added in the public-site phase.
 *
 * Each function is wrapped in `React.cache`, so repeated calls within a single
 * request share one result instead of re-querying.
 */
import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

export type UserRole = Database["public"]["Enums"]["user_role"];

export type CurrentUser = { id: string };

/**
 * Resolve the signed-in user's id using local JWT verification (getClaims),
 * which avoids a network round-trip to the auth server on every call. Falls
 * back to getUser if claims aren't available.
 */
async function resolveUserId(
  supabase: SupabaseClient<Database>
): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getClaims();
    const sub = data?.claims?.sub;
    if (typeof sub === "string" && sub) return sub;
  } catch {
    // fall through to network verification
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export type TenantSummary = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  contactPhone: string | null;
  defaultLocale: string;
  coverImageUrl: string | null;
};

export type CurrentMembership = {
  tenantId: string;
  role: UserRole;
  tenant: TenantSummary;
};

/** The authenticated user's id (local verification), or null if not signed in. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const id = await resolveUserId(supabase);
  return id ? { id } : null;
});

/**
 * The signed-in user's membership: tenant id, role, and tenant details.
 * Returns null when the user is not signed in or has no membership.
 * (First release assumes a single membership per user.)
 */
export const getCurrentMembership = cache(
  async (): Promise<CurrentMembership | null> => {
    const supabase = await createClient();
    const userId = await resolveUserId(supabase);
    if (!userId) return null;

    const { data, error } = await supabase
      .from("memberships")
      .select(
        "tenant_id, role, tenants(id, slug, name, description, contact_phone, default_locale, cover_image_url)"
      )
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle();

    if (error || !data || !data.tenants) return null;

    return {
      tenantId: data.tenant_id,
      role: data.role,
      tenant: {
        id: data.tenants.id,
        slug: data.tenants.slug,
        name: data.tenants.name,
        description: data.tenants.description,
        contactPhone: data.tenants.contact_phone,
        defaultLocale: data.tenants.default_locale,
        coverImageUrl: data.tenants.cover_image_url,
      },
    };
  }
);

/** Convenience helpers built on top of the current membership. */
export const getCurrentTenant = cache(async (): Promise<TenantSummary | null> => {
  const membership = await getCurrentMembership();
  return membership?.tenant ?? null;
});

export const isCurrentUserOwner = cache(async (): Promise<boolean> => {
  const membership = await getCurrentMembership();
  return membership?.role === "owner";
});

/**
 * Resolve an active tenant by its URL slug for the public site.
 * Uses the admin client and returns only public-safe fields.
 */
export const getTenantBySlug = cache(
  async (slug: string): Promise<TenantSummary | null> => {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("tenants")
      .select(
        "id, slug, name, description, contact_phone, default_locale, cover_image_url"
      )
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();

    if (error || !data) return null;

    return {
      id: data.id,
      slug: data.slug,
      name: data.name,
      description: data.description,
      contactPhone: data.contact_phone,
      defaultLocale: data.default_locale,
      coverImageUrl: data.cover_image_url,
    };
  }
);

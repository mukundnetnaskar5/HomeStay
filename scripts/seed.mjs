/**
 * Seed the first tenant (Gratitude Stays) with an owner account.
 *
 * Uses the Supabase secret key (bypasses RLS). Safe to run repeatedly — it
 * creates things only if they don't already exist.
 *
 * Usage: node --env-file=.env.local scripts/seed.mjs
 *
 * Requires: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY,
 *           SEED_TENANT_SLUG, SEED_TENANT_NAME,
 *           SEED_OWNER_EMAIL, SEED_OWNER_PASSWORD
 */
import { WebSocket } from "ws";
import { createClient } from "@supabase/supabase-js";

// Node < 22 has no global WebSocket, which supabase-js requires on startup.
if (!globalThis.WebSocket) {
  globalThis.WebSocket = WebSocket;
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const slug = process.env.SEED_TENANT_SLUG;
const tenantName = process.env.SEED_TENANT_NAME;
const ownerEmail = process.env.SEED_OWNER_EMAIL;
const ownerPassword = process.env.SEED_OWNER_PASSWORD;

for (const [k, v] of Object.entries({
  NEXT_PUBLIC_SUPABASE_URL: url,
  SUPABASE_SECRET_KEY: secret,
  SEED_TENANT_SLUG: slug,
  SEED_TENANT_NAME: tenantName,
  SEED_OWNER_EMAIL: ownerEmail,
  SEED_OWNER_PASSWORD: ownerPassword,
})) {
  if (!v) {
    console.error(`Missing required env var: ${k}`);
    process.exit(1);
  }
}

const supabase = createClient(url, secret, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function findUserByEmail(email) {
  // Small scale: scan the first pages of users.
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) throw error;
    const match = data.users.find(
      (u) => u.email?.toLowerCase() === email.toLowerCase()
    );
    if (match) return match;
    if (data.users.length < 200) break;
  }
  return null;
}

async function main() {
  // 1) Tenant --------------------------------------------------------------
  let { data: tenant, error: tErr } = await supabase
    .from("tenants")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (tErr) throw tErr;

  if (!tenant) {
    const inserted = await supabase
      .from("tenants")
      .insert({ slug, name: tenantName, default_locale: "en" })
      .select("*")
      .single();
    if (inserted.error) throw inserted.error;
    tenant = inserted.data;
    console.log(`Created tenant "${tenant.name}" (${tenant.id}).`);
  } else {
    console.log(`Tenant "${tenant.name}" already exists (${tenant.id}).`);
  }

  // 2) Owner auth user -----------------------------------------------------
  let owner = await findUserByEmail(ownerEmail);
  if (!owner) {
    const created = await supabase.auth.admin.createUser({
      email: ownerEmail,
      password: ownerPassword,
      email_confirm: true,
    });
    if (created.error) throw created.error;
    owner = created.data.user;
    console.log(`Created owner user ${ownerEmail} (${owner.id}).`);
  } else {
    console.log(`Owner user ${ownerEmail} already exists (${owner.id}).`);
  }

  // 3) Profile -------------------------------------------------------------
  const profile = await supabase
    .from("profiles")
    .upsert(
      { id: owner.id, full_name: "Owner", preferred_locale: "en" },
      { onConflict: "id" }
    );
  if (profile.error) throw profile.error;

  // 4) Membership (owner) --------------------------------------------------
  const membership = await supabase
    .from("memberships")
    .upsert(
      { tenant_id: tenant.id, user_id: owner.id, role: "owner" },
      { onConflict: "tenant_id,user_id" }
    );
  if (membership.error) throw membership.error;
  console.log("Ensured owner membership.");

  console.log("\nSeed complete. You can sign in at /login with:");
  console.log(`  email:    ${ownerEmail}`);
  console.log(`  password: (the SEED_OWNER_PASSWORD from .env.local)`);
}

main().catch((err) => {
  console.error("\nSeed failed:", err.message ?? err);
  process.exit(1);
});

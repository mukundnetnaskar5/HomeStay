/**
 * Verifies the schema: lists public tables, confirms RLS is enabled on each,
 * counts policies, and checks the RLS helper functions and enum types exist.
 *
 * Usage: node --env-file=.env.local scripts/db-verify.mjs
 */
import pg from "pg";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const dbPassword = process.env.SUPABASE_DB_PASSWORD;
const projectRef = new URL(supabaseUrl).hostname.split(".")[0];

const client = new pg.Client({
  connectionString:
    process.env.SUPABASE_DB_URL ||
    `postgresql://postgres:${encodeURIComponent(
      dbPassword
    )}@db.${projectRef}.supabase.co:5432/postgres`,
  ssl: { rejectUnauthorized: false },
});

async function main() {
  await client.connect();

  const tables = await client.query(`
    select c.relname as table, c.relrowsecurity as rls,
           (select count(*) from pg_policies p
             where p.schemaname = 'public' and p.tablename = c.relname) as policies
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
    order by c.relname;
  `);

  console.log("\nTable                     RLS    Policies");
  console.log("----------------------------------------------");
  let rlsOff = 0;
  for (const r of tables.rows) {
    if (!r.rls) rlsOff++;
    console.log(
      `${r.table.padEnd(25)} ${String(r.rls).padEnd(6)} ${r.policies}`
    );
  }

  const fns = await client.query(`
    select proname from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and proname in ('is_tenant_member','is_tenant_owner','set_updated_at')
    order by proname;
  `);

  const enums = await client.query(`
    select typname from pg_type
    where typname in ('user_role','booking_status','menu_category','service_unit',
                      'bill_status','entry_kind','entry_source','line_item_type')
    order by typname;
  `);

  console.log(`\nTables: ${tables.rows.length}, with RLS off: ${rlsOff}`);
  console.log(`Helper functions: ${fns.rows.map((r) => r.proname).join(", ")}`);
  console.log(`Enum types: ${enums.rows.length}/8 present`);
  console.log(rlsOff === 0 ? "\nOK: RLS enabled on all tables." : "\nWARNING: some tables have RLS disabled.");
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  })
  .finally(() => client.end());

/**
 * Minimal migration runner.
 *
 * Applies every .sql file in supabase/migrations (in filename order) to the
 * Supabase Postgres database using the direct connection.
 *
 * Usage:
 *   node --env-file=.env.local scripts/db-migrate.mjs
 *
 * Requires in the environment:
 *   NEXT_PUBLIC_SUPABASE_URL  (to derive the project ref)
 *   SUPABASE_DB_PASSWORD
 */
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import pg from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(__dirname, "..", "supabase", "migrations");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const dbPassword = process.env.SUPABASE_DB_PASSWORD;

if (!supabaseUrl || !dbPassword) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_DB_PASSWORD in the environment."
  );
  process.exit(1);
}

// Derive project ref from https://<ref>.supabase.co
const projectRef = new URL(supabaseUrl).hostname.split(".")[0];

// Allow an explicit override (e.g. a session pooler connection string)
const connectionString =
  process.env.SUPABASE_DB_URL ||
  `postgresql://postgres:${encodeURIComponent(
    dbPassword
  )}@db.${projectRef}.supabase.co:5432/postgres`;

const client = new pg.Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

async function main() {
  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  if (files.length === 0) {
    console.log("No migration files found.");
    return;
  }

  console.log(`Connecting to project "${projectRef}"...`);
  await client.connect();
  console.log("Connected.");

  for (const file of files) {
    const sql = readFileSync(join(migrationsDir, file), "utf8");
    process.stdout.write(`Applying ${file} ... `);
    await client.query(sql);
    console.log("done.");
  }

  console.log("All migrations applied successfully.");
}

main()
  .catch((err) => {
    console.error("\nMigration failed:");
    console.error(err.message);
    process.exit(1);
  })
  .finally(() => client.end());

/**
 * Server-only environment variables (secrets).
 *
 * The `server-only` import makes the build fail if this module is ever pulled
 * into a client bundle, so these secrets can never leak to the browser.
 */
import "server-only";
import { z } from "zod";

const serverSchema = z.object({
  // Bypasses RLS — must stay on the server.
  SUPABASE_SECRET_KEY: z.string().min(1),
  // Used only by the local migration scripts.
  SUPABASE_DB_PASSWORD: z.string().min(1).optional(),
  // Needed from Phase 2 (AI entry).
  GROQ_API_KEY: z.string().min(1).optional(),
  // Groq model id; defaults to a current production model if unset.
  GROQ_MODEL: z.string().min(1).optional(),
});

const parsed = serverSchema.safeParse({
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  SUPABASE_DB_PASSWORD: process.env.SUPABASE_DB_PASSWORD,
  GROQ_API_KEY: process.env.GROQ_API_KEY,
  GROQ_MODEL: process.env.GROQ_MODEL,
});

if (!parsed.success) {
  throw new Error(
    `Invalid server environment variables:\n${z.prettifyError(parsed.error)}`
  );
}

export const serverEnv = parsed.data;

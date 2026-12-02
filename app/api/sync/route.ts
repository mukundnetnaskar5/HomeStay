import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMembership, getCurrentUser } from "@/lib/tenant";
import type { Json } from "@/lib/supabase/database.types";
import { normalizeEntryRow, isStale } from "@/lib/offline/sync-resolve";

const itemSchema = z.object({
  id: z.string(),
  kind: z.enum(["entries.add", "entry.updateQty", "entry.remove"]),
  bookingId: z.string(),
  createdAt: z.string(),
  payload: z.any(),
});
const bodySchema = z.object({ items: z.array(itemSchema) });

type ItemResult = { id: string; status: "ok" | "error"; error?: string };

/**
 * Flush a batch of offline outbox items. Idempotent by client UUID:
 *  - entries.add upserts rows by id with ignoreDuplicates (safe to retry).
 *  - updateQty / remove apply last-write-wins by updated_at, logging the
 *    overwritten (or discarded-stale) version to sync_log.
 * Items are processed in order; a failure on one doesn't abort the batch.
 */
export async function POST(request: Request) {
  const membership = await getCurrentMembership();
  if (!membership) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const supabase = await createClient();
  const user = await getCurrentUser();
  const tenantId = membership.tenantId;
  const userId = user?.id ?? null;
  const results: ItemResult[] = [];

  for (const item of body.items) {
    try {
      if (item.kind === "entries.add") {
        const rows = (item.payload?.rows ?? []) as Array<Record<string, unknown>>;
        const inserts = rows.map((r) =>
          normalizeEntryRow(r, tenantId, userId)
        );
        if (inserts.length > 0) {
          const { error } = await supabase
            .from("daily_entries")
            .upsert(inserts, { onConflict: "id", ignoreDuplicates: true });
          if (error) throw new Error(error.message);
        }
        results.push({ id: item.id, status: "ok" });
      } else if (item.kind === "entry.updateQty") {
        const entryId = String(item.payload?.id ?? "");
        const quantity = Number(item.payload?.quantity);
        if (!entryId || !(quantity > 0)) throw new Error("Invalid payload.");
        await applyLww(
          supabase,
          tenantId,
          userId,
          entryId,
          item.createdAt,
          "entry.updateQty",
          { quantity },
          async (prev) => {
            await supabase
              .from("daily_entries")
              .update({ quantity })
              .eq("id", entryId);
            return prev;
          }
        );
        results.push({ id: item.id, status: "ok" });
      } else {
        // entry.remove
        const entryId = String(item.payload?.id ?? "");
        if (!entryId) throw new Error("Invalid payload.");
        await applyLww(
          supabase,
          tenantId,
          userId,
          entryId,
          item.createdAt,
          "entry.remove",
          { is_active: false },
          async () => {
            await supabase
              .from("daily_entries")
              .update({ is_active: false })
              .eq("id", entryId);
          }
        );
        results.push({ id: item.id, status: "ok" });
      }
    } catch (e) {
      results.push({ id: item.id, status: "error", error: (e as Error).message });
    }
  }

  return NextResponse.json({ results });
}

/**
 * Fetch current row, compare updated_at against the client op time, log to
 * sync_log, and apply only when the client change is not stale.
 */
async function applyLww(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  userId: string | null,
  entryId: string,
  opTime: string,
  op: string,
  incoming: Record<string, unknown>,
  apply: (prev: Record<string, unknown> | null) => Promise<unknown>
): Promise<void> {
  const { data: current } = await supabase
    .from("daily_entries")
    .select("id, quantity, is_active, updated_at")
    .eq("id", entryId)
    .maybeSingle();

  if (!current) {
    // Nothing to update yet (e.g., its add failed). Apply is a no-op upsert path.
    return;
  }

  const serverNewer = isStale(current.updated_at, opTime);

  await supabase.from("sync_log").insert({
    tenant_id: tenantId,
    entity: "daily_entries",
    entity_id: entryId,
    op,
    resolution: serverNewer ? "discarded_stale" : "applied",
    previous: current as unknown as Json,
    incoming: incoming as unknown as Json,
    created_by: userId,
  });

  if (!serverNewer) {
    await apply(current);
  }
}

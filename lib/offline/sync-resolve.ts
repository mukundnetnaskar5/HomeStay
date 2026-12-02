/**
 * Pure helpers for offline sync resolution — no DB/framework, fully testable.
 * These underpin the /api/sync endpoint's idempotency and last-write-wins.
 */

export type EntryInsert = {
  id: string;
  tenant_id: string;
  booking_id: string;
  entry_date: string;
  kind: "menu" | "service";
  ref_id: string | null;
  description: string | null;
  quantity: number;
  unit_price: number;
  source: "manual" | "text" | "voice";
  created_by: string | null;
};

/**
 * Normalize a client-supplied entry row into a server insert. The client UUID
 * (`id`) is preserved so upserts are idempotent, while tenant and author are
 * always forced to the authenticated context (never trusted from the client).
 */
export function normalizeEntryRow(
  row: Record<string, unknown>,
  tenantId: string,
  userId: string | null
): EntryInsert {
  const kind = row.kind === "service" ? "service" : "menu";
  const source =
    row.source === "text" || row.source === "voice" ? row.source : "manual";
  return {
    id: String(row.id),
    tenant_id: tenantId,
    booking_id: String(row.booking_id),
    entry_date: String(row.entry_date),
    kind,
    ref_id: (row.ref_id as string | null) ?? null,
    description: (row.description as string | null) ?? null,
    quantity: Number(row.quantity),
    unit_price: Number(row.unit_price),
    source,
    created_by: userId,
  };
}

/** True when the server's row is strictly newer than the client op (stale op). */
export function isStale(serverUpdatedAt: string, opTime: string): boolean {
  const server = new Date(serverUpdatedAt).getTime();
  const op = new Date(opTime).getTime();
  if (Number.isNaN(server) || Number.isNaN(op)) return false;
  return server > op;
}

export function resolution(
  serverUpdatedAt: string,
  opTime: string
): "applied" | "discarded_stale" {
  return isStale(serverUpdatedAt, opTime) ? "discarded_stale" : "applied";
}

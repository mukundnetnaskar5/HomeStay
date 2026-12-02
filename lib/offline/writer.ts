import { getDb, type DailyEntryRow } from "./db";
import { resolveItemPriceLocal } from "./pricing-local";
import { enqueue, applyAddEntriesLocal, applyUpdateQtyLocal, applyRemoveLocal } from "./outbox";
import { refreshOfflineCache } from "./sync";
import {
  addParsedEntries,
  updateEntryQtyAction,
  removeEntryAction,
} from "@/app/(admin)/_actions/ai-entries";

export type WriteResult = { ok: boolean; error: string | null; offline?: boolean };

type EntryItem = { kind: "menu" | "service"; refId: string; quantity: number };

function isOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine !== false;
}

/**
 * Add one or more entries. Online: write to the server, then refresh the local
 * cache. Offline: price locally, apply optimistically to IndexedDB, and queue
 * the write in the outbox for later sync.
 */
export async function saveEntries(args: {
  bookingId: string;
  entryDate: string;
  source: "manual" | "text" | "voice";
  items: EntryItem[];
}): Promise<WriteResult> {
  if (isOnline()) {
    const res = await addParsedEntries({
      bookingId: args.bookingId,
      entryDate: args.entryDate,
      source: args.source === "manual" ? "text" : args.source,
      items: args.items,
    });
    if (res.ok) await refreshOfflineCache().catch(() => {});
    return { ok: res.ok, error: res.error };
  }

  // Offline: build priced rows with client UUIDs.
  const db = getDb();
  const booking = await db.bookings.get(args.bookingId);
  const tenantId = booking?.tenant_id ?? "";
  const now = new Date().toISOString();

  const rows: DailyEntryRow[] = [];
  for (const it of args.items) {
    const { unitPrice, description } = await resolveItemPriceLocal(
      it.kind,
      it.refId,
      args.entryDate
    );
    rows.push({
      id: crypto.randomUUID(),
      tenant_id: tenantId,
      booking_id: args.bookingId,
      entry_date: args.entryDate,
      kind: it.kind,
      ref_id: it.refId,
      description,
      quantity: it.quantity,
      unit_price: unitPrice,
      source: args.source,
      created_by: null,
      is_active: true,
      created_at: now,
      updated_at: now,
    });
  }

  await applyAddEntriesLocal(rows);
  await enqueue("entries.add", args.bookingId, { rows });
  return { ok: true, error: null, offline: true };
}

export async function updateEntryQty(
  id: string,
  bookingId: string,
  quantity: number
): Promise<WriteResult> {
  if (isOnline()) {
    const res = await updateEntryQtyAction({ id, bookingId, quantity });
    if (res.ok) await refreshOfflineCache().catch(() => {});
    return res;
  }
  await applyUpdateQtyLocal(id, quantity);
  await enqueue("entry.updateQty", bookingId, { id, quantity });
  return { ok: true, error: null, offline: true };
}

export async function removeEntry(
  id: string,
  bookingId: string
): Promise<WriteResult> {
  if (isOnline()) {
    const res = await removeEntryAction({ id, bookingId });
    if (res.ok) await refreshOfflineCache().catch(() => {});
    return res;
  }
  await applyRemoveLocal(id);
  await enqueue("entry.remove", bookingId, { id });
  return { ok: true, error: null, offline: true };
}

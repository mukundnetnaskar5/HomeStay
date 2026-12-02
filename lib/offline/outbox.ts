import { getDb, type OutboxKind, type OutboxRow, type DailyEntryRow } from "./db";

function uuid(): string {
  return crypto.randomUUID();
}

export async function enqueue(
  kind: OutboxKind,
  bookingId: string,
  payload: unknown
): Promise<OutboxRow> {
  const row: OutboxRow = {
    id: uuid(),
    kind,
    payload,
    bookingId,
    createdAt: new Date().toISOString(),
    status: "pending",
    attempts: 0,
  };
  await getDb().outbox.put(row);
  return row;
}

export async function pendingOutbox(): Promise<OutboxRow[]> {
  return getDb().outbox.where("status").notEqual("synced").sortBy("createdAt");
}

export async function pendingCount(): Promise<number> {
  return getDb().outbox.where("status").notEqual("synced").count();
}

export async function removeOutbox(id: string): Promise<void> {
  await getDb().outbox.delete(id);
}

export async function markOutboxError(
  id: string,
  error: string
): Promise<void> {
  const table = getDb().outbox;
  const row = await table.get(id);
  if (row) {
    row.status = "error";
    row.attempts += 1;
    row.lastError = error;
    await table.put(row);
  }
}

// --- optimistic local applies ------------------------------------------------

export async function applyAddEntriesLocal(
  rows: DailyEntryRow[]
): Promise<void> {
  await getDb().daily_entries.bulkPut(rows);
}

export async function applyUpdateQtyLocal(
  id: string,
  quantity: number
): Promise<void> {
  const table = getDb().daily_entries;
  const row = await table.get(id);
  if (row) {
    row.quantity = quantity;
    await table.put(row);
  }
}

export async function applyRemoveLocal(id: string): Promise<void> {
  const table = getDb().daily_entries;
  const row = await table.get(id);
  if (row) {
    row.is_active = false;
    await table.put(row);
  }
}

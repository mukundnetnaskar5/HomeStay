import { pendingOutbox, removeOutbox, markOutboxError } from "./outbox";

/**
 * Push queued outbox items to the server. Idempotent: the endpoint upserts by
 * client UUID, so re-sending after a partial failure is safe. Synced items are
 * removed from the outbox; failed ones are marked for the next attempt.
 */
export async function flushOutbox(): Promise<{ synced: number; failed: number }> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { synced: 0, failed: 0 };
  }

  const items = await pendingOutbox();
  if (items.length === 0) return { synced: 0, failed: 0 };

  let res: Response;
  try {
    res = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: items.map((i) => ({
          id: i.id,
          kind: i.kind,
          bookingId: i.bookingId,
          createdAt: i.createdAt,
          payload: i.payload,
        })),
      }),
    });
  } catch {
    return { synced: 0, failed: items.length };
  }

  if (!res.ok) return { synced: 0, failed: items.length };

  const data = (await res.json()) as {
    results?: { id: string; status: string; error?: string }[];
  };

  let synced = 0;
  let failed = 0;
  for (const r of data.results ?? []) {
    if (r.status === "ok") {
      await removeOutbox(r.id);
      synced++;
    } else {
      await markOutboxError(r.id, r.error ?? "Sync failed");
      failed++;
    }
  }
  return { synced, failed };
}

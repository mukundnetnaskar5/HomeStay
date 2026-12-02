"use client";

import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { CloudOff, RefreshCw } from "lucide-react";
import { getDb } from "@/lib/offline/db";
import { saveEntries, updateEntryQty, removeEntry } from "@/lib/offline/writer";
import { AddEntryForm, EntryRow } from "./entry-form";
import { AiEntryPanel } from "./ai-entry-panel";

export function EntriesManager({
  bookingId,
  defaultDate,
  locked,
}: {
  bookingId: string;
  defaultDate: string;
  locked: boolean;
}) {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  const entries = useLiveQuery(async () => {
    const rows = await getDb()
      .daily_entries.where("booking_id")
      .equals(bookingId)
      .toArray();
    return rows
      .filter((e) => e.is_active)
      .sort(
        (a, b) =>
          a.entry_date.localeCompare(b.entry_date) ||
          a.created_at.localeCompare(b.created_at)
      );
  }, [bookingId]);

  const menuItems = useLiveQuery(
    async () =>
      (await getDb().menu_items.toArray())
        .filter((i) => i.is_active)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((i) => ({ id: i.id, name: i.name })),
    []
  );
  const services = useLiveQuery(
    async () =>
      (await getDb().services.toArray())
        .filter((i) => i.is_active)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((i) => ({ id: i.id, name: i.name })),
    []
  );
  const pending = useLiveQuery(
    async () => getDb().outbox.where("status").notEqual("synced").count(),
    []
  );

  const list = entries ?? [];
  const loading = entries === undefined;

  const byDate = new Map<string, typeof list>();
  for (const e of list) {
    const arr = byDate.get(e.entry_date) ?? [];
    arr.push(e);
    byDate.set(e.entry_date, arr);
  }
  const grandTotal = list.reduce((s, e) => s + e.quantity * e.unit_price, 0);

  return (
    <div className="space-y-4">
      {(!online || (pending ?? 0) > 0) && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">
          {!online ? (
            <CloudOff className="size-4" aria-hidden />
          ) : (
            <RefreshCw className="size-4" aria-hidden />
          )}
          <span>
            {!online ? "Offline — changes are saved on this device" : "Online"}
            {(pending ?? 0) > 0
              ? ` · ${pending} change${pending === 1 ? "" : "s"} waiting to sync`
              : ""}
          </span>
        </div>
      )}

      {!locked ? (
        <>
          <AiEntryPanel
            defaultDate={defaultDate}
            menuItems={menuItems ?? []}
            services={services ?? []}
            onConfirm={(args) =>
              saveEntries({
                bookingId,
                entryDate: args.entryDate,
                source: args.source,
                items: args.items,
              })
            }
          />
          <AddEntryForm
            defaultDate={defaultDate}
            menuItems={menuItems ?? []}
            services={services ?? []}
            onAdd={(args) =>
              saveEntries({
                bookingId,
                entryDate: args.entryDate,
                source: "manual",
                items: [
                  { kind: args.kind, refId: args.refId, quantity: args.quantity },
                ],
              })
            }
          />
        </>
      ) : (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          This booking is checked out. Entries are locked.
        </p>
      )}

      {loading ? (
        <div className="h-24 animate-pulse rounded-xl bg-muted" />
      ) : list.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No entries yet.
        </p>
      ) : (
        <div className="space-y-4">
          {[...byDate.entries()].map(([date, items]) => {
            const dayTotal = items.reduce(
              (s, e) => s + e.quantity * e.unit_price,
              0
            );
            return (
              <div key={date} className="rounded-xl border">
                <div className="flex items-center justify-between border-b bg-muted/40 px-4 py-2">
                  <span className="text-sm font-medium">{date}</span>
                  <span className="text-sm text-muted-foreground">
                    ₹{dayTotal.toFixed(0)}
                  </span>
                </div>
                <div className="divide-y px-4">
                  {items.map((e) => (
                    <EntryRow
                      key={e.id}
                      id={e.id}
                      bookingId={bookingId}
                      description={e.description ?? "Item"}
                      quantity={e.quantity}
                      unitPrice={e.unit_price}
                      locked={locked}
                      onUpdateQty={updateEntryQty}
                      onRemove={removeEntry}
                    />
                  ))}
                </div>
              </div>
            );
          })}

          <div className="flex items-center justify-between rounded-xl border bg-card px-4 py-3">
            <span className="font-medium">Entries subtotal</span>
            <span className="font-semibold">₹{grandTotal.toFixed(0)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

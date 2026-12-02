"use client";

import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { WriteResult } from "@/lib/offline/writer";

type Item = { id: string; name: string };

const selectClass =
  "h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function AddEntryForm({
  defaultDate,
  menuItems,
  services,
  onAdd,
}: {
  defaultDate: string;
  menuItems: Item[];
  services: Item[];
  onAdd: (args: {
    kind: "menu" | "service";
    refId: string;
    quantity: number;
    entryDate: string;
  }) => Promise<WriteResult>;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  if (menuItems.length === 0 && services.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        Add active menu items or services first to log entries.
      </p>
    );
  }

  function submit(formData: FormData) {
    const item = String(formData.get("item") ?? "");
    const entryDate = String(formData.get("entryDate") ?? "");
    const quantity = Number(formData.get("quantity") ?? 1);
    if (!/^(menu|service):/.test(item)) {
      setError("Select an item.");
      return;
    }
    if (!(quantity > 0)) {
      setError("Quantity must be greater than 0.");
      return;
    }
    const [kind, refId] = item.split(":") as ["menu" | "service", string];
    setError(null);
    start(async () => {
      const res = await onAdd({ kind, refId, quantity, entryDate });
      if (res.ok) formRef.current?.reset();
      else setError(res.error);
    });
  }

  return (
    <form
      ref={formRef}
      action={submit}
      className="space-y-2 rounded-xl border bg-card p-3"
    >
      <p className="text-sm font-medium">Add entry</p>
      <select name="item" required defaultValue="" className={selectClass}>
        <option value="" disabled>
          Select item…
        </option>
        {menuItems.length > 0 ? (
          <optgroup label="Menu">
            {menuItems.map((m) => (
              <option key={m.id} value={`menu:${m.id}`}>
                {m.name}
              </option>
            ))}
          </optgroup>
        ) : null}
        {services.length > 0 ? (
          <optgroup label="Services">
            {services.map((s) => (
              <option key={s.id} value={`service:${s.id}`}>
                {s.name}
              </option>
            ))}
          </optgroup>
        ) : null}
      </select>

      <div className="flex gap-2">
        <Input
          name="entryDate"
          type="date"
          required
          defaultValue={defaultDate}
          aria-label="Entry date"
        />
        <Input
          name="quantity"
          type="number"
          min={1}
          step="1"
          defaultValue={1}
          required
          aria-label="Quantity"
          className="w-24"
        />
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Adding…" : "Add"}
      </Button>
    </form>
  );
}

export function EntryRow({
  id,
  bookingId,
  description,
  quantity,
  unitPrice,
  locked,
  onUpdateQty,
  onRemove,
}: {
  id: string;
  bookingId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  locked: boolean;
  onUpdateQty: (id: string, bookingId: string, qty: number) => Promise<WriteResult>;
  onRemove: (id: string, bookingId: string) => Promise<WriteResult>;
}) {
  const [pending, start] = useTransition();
  const [qty, setQty] = useState(quantity);
  const lineTotal = qty * unitPrice;

  return (
    <div className="flex items-center justify-between gap-2 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{description}</p>
        <p className="text-xs text-muted-foreground">
          ₹{unitPrice} each · ₹{lineTotal.toFixed(0)}
        </p>
      </div>

      {locked ? (
        <span className="text-sm text-muted-foreground">×{quantity}</span>
      ) : (
        <div className="flex items-center gap-1">
          <Input
            type="number"
            min={1}
            step="1"
            value={qty}
            onChange={(e) => setQty(Number(e.target.value) || 1)}
            aria-label={`Quantity for ${description}`}
            className="h-9 w-16"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending || qty === quantity}
            onClick={() => start(async () => void (await onUpdateQty(id, bookingId, qty)))}
          >
            Save
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive"
            disabled={pending}
            onClick={() => start(async () => void (await onRemove(id, bookingId)))}
          >
            Remove
          </Button>
        </div>
      )}
    </div>
  );
}

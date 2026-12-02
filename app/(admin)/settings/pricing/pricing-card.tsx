"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { idleState } from "@/lib/forms";
import { saveRoomTypeRates } from "./actions";

type Season = { id: string; name: string; isDefault: boolean };

export function PricingCard({
  roomTypeId,
  roomTypeName,
  seasons,
  rates,
}: {
  roomTypeId: string;
  roomTypeName: string;
  seasons: Season[];
  rates: Record<string, number>; // seasonId -> rate
}) {
  const [state, action, pending] = useActionState(saveRoomTypeRates, idleState);

  return (
    <form action={action} className="space-y-3 rounded-xl border bg-card p-4">
      <input type="hidden" name="roomTypeId" value={roomTypeId} />
      <h2 className="font-medium">{roomTypeName}</h2>

      <div className="space-y-2">
        {seasons.map((s) => (
          <div key={s.id} className="flex items-center gap-3">
            <input type="hidden" name="seasonId" value={s.id} />
            <label
              htmlFor={`${roomTypeId}-${s.id}`}
              className="min-w-0 flex-1 truncate text-sm"
            >
              {s.name}
              {s.isDefault ? (
                <span className="ml-1 text-xs text-muted-foreground">
                  (base)
                </span>
              ) : null}
            </label>
            <div className="flex items-center gap-1">
              <span className="text-sm text-muted-foreground">₹</span>
              <Input
                id={`${roomTypeId}-${s.id}`}
                name={`rate_${s.id}`}
                type="number"
                min={0}
                step="1"
                inputMode="numeric"
                defaultValue={rates[s.id] ?? ""}
                placeholder="—"
                className="h-10 w-28"
                aria-label={`${roomTypeName} rate for ${s.name}`}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        {state.error ? (
          <span role="alert" className="text-sm text-destructive">
            {state.error}
          </span>
        ) : state.ok ? (
          <span className="text-sm text-green-600 dark:text-green-400">
            Saved.
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">
            Leave blank to clear a rate.
          </span>
        )}
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

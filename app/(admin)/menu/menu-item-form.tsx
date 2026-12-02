"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VoiceFormFill } from "@/components/voice-form-fill";
import { fillMenuItemAction } from "@/app/(admin)/_actions/ai-fill";
import { idleState, type ActionState } from "@/lib/forms";
import { LOCALES, MENU_CATEGORIES } from "@/lib/locales";

type Season = { id: string; name: string; isDefault: boolean };

const selectClass =
  "h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function MenuItemForm({
  action,
  mode,
  seasons,
  initial,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  mode: "create" | "edit";
  seasons: Season[];
  initial?: {
    id: string;
    name: string;
    category: string;
    names: Record<string, string>;
    prices: Record<string, number>;
  };
}) {
  const [state, formAction, pending] = useActionState(action, idleState);
  const formRef = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? "other");
  const [names, setNames] = useState<Record<string, string>>(
    initial?.names ?? {}
  );
  const [prices, setPrices] = useState<Record<string, string>>(() => {
    const o: Record<string, string> = {};
    for (const [k, v] of Object.entries(initial?.prices ?? {})) o[k] = String(v);
    return o;
  });

  const defaultSeason = seasons.find((s) => s.isDefault) ?? seasons[0];

  useEffect(() => {
    if (state.ok && mode === "create") {
      formRef.current?.reset();
      setName("");
      setCategory("other");
      setNames({});
      setPrices({});
    }
  }, [state.ok, mode]);

  function handleVoice(d: {
    name: string;
    category: string;
    names: { en: string; hi: string; mr: string };
    price: number | null;
  }) {
    if (d.name) setName(d.name);
    if (d.category) setCategory(d.category);
    setNames((prev) => ({
      en: d.names.en || prev.en || "",
      hi: d.names.hi || prev.hi || "",
      mr: d.names.mr || prev.mr || "",
    }));
    if (d.price != null && defaultSeason) {
      setPrices((p) => ({ ...p, [defaultSeason.id]: String(d.price) }));
    }
  }

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}

      {mode === "create" ? (
        <VoiceFormFill
          fill={fillMenuItemAction}
          onFill={handleVoice}
          hint="Say e.g. “Mutton Thali dinner 550”."
        />
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="name" className="text-sm font-medium">
          Item name
        </label>
        <Input
          id="name"
          name="name"
          required
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Dal Bati, Masala Chai"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="category" className="text-sm font-medium">
          Category
        </label>
        <select
          id="category"
          name="category"
          required
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={selectClass}
        >
          {MENU_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">
          Names by language{" "}
          <span className="text-xs font-normal text-muted-foreground">
            (optional, helps voice entry)
          </span>
        </legend>
        {LOCALES.map((l) => (
          <Input
            key={l.code}
            name={`name_${l.code}`}
            value={names[l.code] ?? ""}
            onChange={(e) =>
              setNames((prev) => ({ ...prev, [l.code]: e.target.value }))
            }
            placeholder={l.label}
            aria-label={`Name in ${l.label}`}
          />
        ))}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Price by season</legend>
        {seasons.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No seasons yet. Add seasons in Settings to set prices.
          </p>
        ) : (
          seasons.map((s) => (
            <div key={s.id} className="flex items-center gap-3">
              <input type="hidden" name="seasonId" value={s.id} />
              <label
                htmlFor={`price-${s.id}`}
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
                  id={`price-${s.id}`}
                  name={`price_${s.id}`}
                  type="number"
                  min={0}
                  step="1"
                  inputMode="numeric"
                  value={prices[s.id] ?? ""}
                  onChange={(e) =>
                    setPrices((p) => ({ ...p, [s.id]: e.target.value }))
                  }
                  placeholder="—"
                  className="h-10 w-28"
                />
              </div>
            </div>
          ))
        )}
      </fieldset>

      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      {state.ok && mode === "edit" ? (
        <p className="text-sm text-green-600 dark:text-green-400">Saved.</p>
      ) : null}

      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending
          ? "Saving…"
          : mode === "create"
            ? "Add menu item"
            : "Save changes"}
      </Button>
    </form>
  );
}

"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { idleState, type ActionState } from "@/lib/forms";

export function SeasonForm({
  action,
  mode,
  initial,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  mode: "create" | "edit";
  initial?: {
    id: string;
    name: string;
    startDate: string | null;
    endDate: string | null;
    isDefault: boolean;
  };
}) {
  const [state, formAction, pending] = useActionState(action, idleState);
  const [isDefault, setIsDefault] = useState(initial?.isDefault ?? false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && mode === "create") {
      formRef.current?.reset();
      setIsDefault(false);
    }
  }, [state.ok, mode]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="space-y-3 rounded-lg border p-3"
    >
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="name" className="text-sm font-medium">
          Season name
        </label>
        <Input
          id="name"
          name="name"
          required
          maxLength={100}
          defaultValue={initial?.name}
          placeholder="e.g. Peak, Monsoon, Base"
        />
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="isDefault"
          checked={isDefault}
          onChange={(e) => setIsDefault(e.target.checked)}
          className="size-4 accent-primary"
        />
        Default / base season (applies when no dated season matches)
      </label>

      {!isDefault ? (
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="startDate" className="text-sm font-medium">
              Start date
            </label>
            <Input
              id="startDate"
              name="startDate"
              type="date"
              defaultValue={initial?.startDate ?? ""}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="endDate" className="text-sm font-medium">
              End date
            </label>
            <Input
              id="endDate"
              name="endDate"
              type="date"
              defaultValue={initial?.endDate ?? ""}
            />
          </div>
        </div>
      ) : null}

      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      {state.ok && mode === "edit" ? (
        <p className="text-sm text-green-600 dark:text-green-400">Saved.</p>
      ) : null}

      <Button type="submit" disabled={pending} className="w-full">
        {pending
          ? "Saving…"
          : mode === "create"
            ? "Add season"
            : "Save changes"}
      </Button>
    </form>
  );
}

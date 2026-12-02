"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { idleState, type ActionState } from "@/lib/forms";

type AmenityOption = { id: string; name: string };

export function RoomTypeForm({
  action,
  mode,
  amenities,
  initial,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  mode: "create" | "edit";
  amenities: AmenityOption[];
  initial?: {
    id: string;
    name: string;
    description: string | null;
    capacity: number;
    amenityIds: string[];
  };
}) {
  const [state, formAction, pending] = useActionState(action, idleState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && mode === "create") formRef.current?.reset();
  }, [state.ok, mode]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}

      <Field label="Name" htmlFor="name">
        <Input
          id="name"
          name="name"
          required
          maxLength={100}
          defaultValue={initial?.name}
          placeholder="e.g. Deluxe Room"
        />
      </Field>

      <Field label="Description" htmlFor="description" optional>
        <Textarea
          id="description"
          name="description"
          maxLength={1000}
          defaultValue={initial?.description ?? ""}
          placeholder="A short description of this room type"
        />
      </Field>

      <Field label="Capacity (guests)" htmlFor="capacity">
        <Input
          id="capacity"
          name="capacity"
          type="number"
          min={1}
          required
          defaultValue={initial?.capacity ?? 2}
        />
      </Field>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Amenities</legend>
        {amenities.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No active amenities yet. Add some on the Amenities page.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {amenities.map((a) => (
              <label
                key={a.id}
                className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
              >
                <input
                  type="checkbox"
                  name="amenityIds"
                  value={a.id}
                  defaultChecked={initial?.amenityIds.includes(a.id)}
                  className="size-4 accent-primary"
                />
                <span className="truncate">{a.name}</span>
              </label>
            ))}
          </div>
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
            ? "Add room type"
            : "Save changes"}
      </Button>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  optional,
  children,
}: {
  label: string;
  htmlFor: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
        {optional ? (
          <span className="ml-1 text-xs font-normal text-muted-foreground">
            (optional)
          </span>
        ) : null}
      </label>
      {children}
    </div>
  );
}

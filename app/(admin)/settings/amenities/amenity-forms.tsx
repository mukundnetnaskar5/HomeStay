"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { idleState } from "@/lib/forms";
import { createAmenity, updateAmenity, setAmenityActive } from "./actions";

export function CreateAmenityForm() {
  const [state, action, pending] = useActionState(createAmenity, idleState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state.ok]);

  return (
    <form ref={formRef} action={action} className="space-y-2">
      <div className="flex gap-2">
        <Input
          name="name"
          placeholder="e.g. Wi-Fi, Parking, AC"
          aria-label="Amenity name"
          required
          maxLength={80}
        />
        <Button type="submit" disabled={pending}>
          {pending ? "Adding…" : "Add"}
        </Button>
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

export function AmenityRow({
  id,
  name,
  isActive,
}: {
  id: string;
  name: string;
  isActive: boolean;
}) {
  const [state, action, pending] = useActionState(updateAmenity, idleState);

  return (
    <li className="flex flex-col gap-2 rounded-lg border p-3">
      <form action={action} className="flex items-center gap-2">
        <input type="hidden" name="id" value={id} />
        <Input
          name="name"
          defaultValue={name}
          aria-label="Amenity name"
          required
          maxLength={80}
          className={isActive ? "" : "line-through opacity-60"}
        />
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          Save
        </Button>
      </form>

      <div className="flex items-center justify-between">
        {state.error ? (
          <span role="alert" className="text-xs text-destructive">
            {state.error}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">
            {isActive ? "Active" : "Inactive"}
          </span>
        )}

        <form action={setAmenityActive}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="active" value={(!isActive).toString()} />
          <Button
            type="submit"
            variant={isActive ? "ghost" : "secondary"}
            size="sm"
          >
            {isActive ? "Deactivate" : "Activate"}
          </Button>
        </form>
      </div>
    </li>
  );
}

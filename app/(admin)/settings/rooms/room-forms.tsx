"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { idleState } from "@/lib/forms";
import { createRoom, updateRoom, setRoomActive } from "./actions";

type RoomTypeOption = { id: string; name: string };

const selectClass =
  "h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50";

export function CreateRoomForm({
  roomTypes,
}: {
  roomTypes: RoomTypeOption[];
}) {
  const [state, action, pending] = useActionState(createRoom, idleState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state.ok]);

  if (roomTypes.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        Add an active room type first, then you can add rooms.
      </p>
    );
  }

  return (
    <form ref={formRef} action={action} className="space-y-2 rounded-lg border p-3">
      <Input
        name="name"
        placeholder="Room name / number (e.g. 101, Garden View)"
        aria-label="Room name"
        required
        maxLength={100}
      />
      <select name="roomTypeId" aria-label="Room type" required className={selectClass} defaultValue="">
        <option value="" disabled>
          Select room type…
        </option>
        {roomTypes.map((rt) => (
          <option key={rt.id} value={rt.id}>
            {rt.name}
          </option>
        ))}
      </select>
      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Adding…" : "Add room"}
      </Button>
    </form>
  );
}

export function RoomRow({
  id,
  name,
  roomTypeId,
  isActive,
  roomTypes,
}: {
  id: string;
  name: string;
  roomTypeId: string;
  isActive: boolean;
  roomTypes: RoomTypeOption[];
}) {
  const [state, action, pending] = useActionState(updateRoom, idleState);

  return (
    <li className="space-y-2 rounded-lg border p-3">
      <form action={action} className="space-y-2">
        <input type="hidden" name="id" value={id} />
        <Input
          name="name"
          defaultValue={name}
          aria-label="Room name"
          required
          maxLength={100}
          className={isActive ? "" : "line-through opacity-60"}
        />
        <div className="flex gap-2">
          <select
            name="roomTypeId"
            aria-label="Room type"
            required
            defaultValue={roomTypeId}
            className={selectClass}
          >
            {roomTypes.map((rt) => (
              <option key={rt.id} value={rt.id}>
                {rt.name}
              </option>
            ))}
          </select>
          <Button type="submit" variant="outline" disabled={pending}>
            Save
          </Button>
        </div>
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
        <form action={setRoomActive}>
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

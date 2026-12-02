"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VoiceFormFill } from "@/components/voice-form-fill";
import { fillBookingAction } from "@/app/(admin)/_actions/ai-fill";
import { bookingIdle, type BookingState } from "./types";

type RoomOption = { id: string; label: string };

const selectClass =
  "h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

const STATUSES = [
  { value: "confirmed", label: "Confirmed" },
  { value: "checked_in", label: "Checked in" },
  { value: "checked_out", label: "Checked out" },
  { value: "cancelled", label: "Cancelled" },
];

export function BookingForm({
  action,
  mode,
  rooms,
  initial,
}: {
  action: (prev: BookingState, formData: FormData) => Promise<BookingState>;
  mode: "create" | "edit";
  rooms: RoomOption[];
  initial?: {
    id: string;
    guestName: string;
    guestPhone: string | null;
    guestCount: number;
    checkIn: string;
    checkOut: string;
    advance: number;
    status: string;
    roomIds: string[];
  };
}) {
  const [state, formAction, pending] = useActionState(action, bookingIdle);

  const [guestName, setGuestName] = useState(initial?.guestName ?? "");
  const [guestPhone, setGuestPhone] = useState(initial?.guestPhone ?? "");
  const [guestCount, setGuestCount] = useState(String(initial?.guestCount ?? 2));
  const [checkIn, setCheckIn] = useState(initial?.checkIn ?? "");
  const [checkOut, setCheckOut] = useState(initial?.checkOut ?? "");
  const [advance, setAdvance] = useState(String(initial?.advance ?? 0));
  const [status, setStatus] = useState(initial?.status ?? "confirmed");
  const [roomIds, setRoomIds] = useState<string[]>(initial?.roomIds ?? []);
  const [unmatched, setUnmatched] = useState<string[]>([]);

  function toggleRoom(id: string) {
    setRoomIds((prev) =>
      prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]
    );
  }

  function handleVoice(d: {
    guestName: string;
    guestPhone: string;
    guestCount: number | null;
    checkIn: string | null;
    checkOut: string | null;
    advance: number | null;
    roomIds: string[];
    unmatchedRooms: string[];
  }) {
    if (d.guestName) setGuestName(d.guestName);
    if (d.guestPhone) setGuestPhone(d.guestPhone);
    if (d.guestCount) setGuestCount(String(d.guestCount));
    if (d.checkIn) setCheckIn(d.checkIn);
    if (d.checkOut) setCheckOut(d.checkOut);
    if (d.advance != null) setAdvance(String(d.advance));
    if (d.roomIds.length > 0) setRoomIds(d.roomIds);
    setUnmatched(d.unmatchedRooms);
  }

  return (
    <form action={formAction} className="space-y-4">
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}

      <VoiceFormFill
        fill={fillBookingAction}
        onFill={handleVoice}
        hint="Say e.g. “Ramesh 2 guests room 101 from tomorrow for 3 nights advance 2000”."
      />

      <Field label="Guest name" htmlFor="guestName">
        <Input
          id="guestName"
          name="guestName"
          required
          maxLength={120}
          value={guestName}
          onChange={(e) => setGuestName(e.target.value)}
          placeholder="Full name"
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Phone" htmlFor="guestPhone" optional>
          <Input
            id="guestPhone"
            name="guestPhone"
            type="tel"
            maxLength={30}
            value={guestPhone}
            onChange={(e) => setGuestPhone(e.target.value)}
            placeholder="WhatsApp number"
          />
        </Field>
        <Field label="Guests" htmlFor="guestCount">
          <Input
            id="guestCount"
            name="guestCount"
            type="number"
            min={1}
            required
            value={guestCount}
            onChange={(e) => setGuestCount(e.target.value)}
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Check-in" htmlFor="checkIn">
          <Input
            id="checkIn"
            name="checkIn"
            type="date"
            required
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
          />
        </Field>
        <Field label="Check-out" htmlFor="checkOut">
          <Input
            id="checkOut"
            name="checkOut"
            type="date"
            required
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
          />
        </Field>
      </div>

      <Field label="Advance paid (₹)" htmlFor="advance" optional>
        <Input
          id="advance"
          name="advance"
          type="number"
          min={0}
          step="1"
          inputMode="numeric"
          value={advance}
          onChange={(e) => setAdvance(e.target.value)}
        />
      </Field>

      {mode === "edit" ? (
        <Field label="Status" htmlFor="status">
          <select
            id="status"
            name="status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className={selectClass}
          >
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
      ) : null}

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Rooms</legend>
        {unmatched.length > 0 ? (
          <p className="text-xs text-amber-600 dark:text-amber-400">
            Couldn&apos;t match: {unmatched.join(", ")}. Pick the room(s) below.
          </p>
        ) : null}
        {rooms.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No active rooms. Add rooms in Settings first.
          </p>
        ) : (
          <div className="space-y-2">
            {rooms.map((r) => (
              <label
                key={r.id}
                className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
              >
                <input
                  type="checkbox"
                  name="roomIds"
                  value={r.id}
                  checked={roomIds.includes(r.id)}
                  onChange={() => toggleRoom(r.id)}
                  className="size-4 accent-primary"
                />
                <span className="truncate">{r.label}</span>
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

      {state.warning ? (
        <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
          <p className="text-sm text-amber-700 dark:text-amber-400">
            {state.warning}
          </p>
          <Button
            type="submit"
            name="confirm"
            value="true"
            variant="secondary"
            size="sm"
            disabled={pending}
          >
            Save anyway
          </Button>
        </div>
      ) : null}

      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending
          ? "Saving…"
          : mode === "create"
            ? "Create booking"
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

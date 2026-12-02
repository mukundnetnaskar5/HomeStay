"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireMembership } from "@/lib/server/auth";
import { getCurrentUser } from "@/lib/tenant";
import { friendlyDbError } from "@/lib/forms";
import type { BookingState } from "./types";

const PATH = "/bookings";

const schema = z
  .object({
    guestName: z.string().trim().min(1, "Guest name is required").max(120),
    guestPhone: z.string().trim().max(30).optional(),
    guestCount: z.coerce.number().int().min(1, "At least 1 guest"),
    checkIn: z.string().min(1, "Check-in date is required"),
    checkOut: z.string().min(1, "Check-out date is required"),
    advance: z.coerce.number().min(0).default(0),
    roomIds: z.array(z.uuid()).min(1, "Select at least one room"),
    status: z
      .enum(["confirmed", "checked_in", "checked_out", "cancelled"])
      .default("confirmed"),
  })
  .refine((v) => v.checkOut > v.checkIn, {
    message: "Check-out must be after check-in.",
    path: ["checkOut"],
  });

function parse(formData: FormData) {
  return schema.safeParse({
    guestName: formData.get("guestName"),
    guestPhone: (formData.get("guestPhone") as string) || undefined,
    guestCount: formData.get("guestCount"),
    checkIn: formData.get("checkIn"),
    checkOut: formData.get("checkOut"),
    advance: formData.get("advance") ?? 0,
    roomIds: formData.getAll("roomIds").map(String),
    status: (formData.get("status") as string) || "confirmed",
  });
}

/** Returns a human-readable conflict message, or null if no overlap. */
async function findOverlap(
  supabase: Awaited<ReturnType<typeof createClient>>,
  roomIds: string[],
  checkIn: string,
  checkOut: string,
  excludeBookingId?: string
): Promise<string | null> {
  let query = supabase
    .from("booking_rooms")
    .select(
      "room_id, rooms!inner(name), bookings!inner(id, guest_name, check_in, check_out, status)"
    )
    .in("room_id", roomIds)
    .neq("bookings.status", "cancelled")
    .lt("bookings.check_in", checkOut)
    .gt("bookings.check_out", checkIn);

  if (excludeBookingId) {
    query = query.neq("booking_id", excludeBookingId);
  }

  const { data } = await query;
  if (!data || data.length === 0) return null;

  const parts = data.map(
    (row) =>
      `${row.rooms.name} (overlaps ${row.bookings.guest_name}, ${row.bookings.check_in}→${row.bookings.check_out})`
  );
  return `These rooms conflict with existing bookings: ${parts.join("; ")}.`;
}

export async function createBooking(
  _prev: BookingState,
  formData: FormData
): Promise<BookingState> {
  let membership;
  try {
    membership = await requireMembership();
  } catch (e) {
    return { ok: false, error: (e as Error).message, warning: null };
  }

  const parsed = parse(formData);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message, warning: null };
  }
  const v = parsed.data;
  const supabase = await createClient();

  const overlap = await findOverlap(supabase, v.roomIds, v.checkIn, v.checkOut);
  if (overlap && formData.get("confirm") !== "true") {
    return { ok: false, error: null, warning: overlap };
  }

  const user = await getCurrentUser();
  const { data: booking, error } = await supabase
    .from("bookings")
    .insert({
      tenant_id: membership.tenantId,
      guest_name: v.guestName,
      guest_phone: v.guestPhone ?? null,
      guest_count: v.guestCount,
      check_in: v.checkIn,
      check_out: v.checkOut,
      advance_amount: v.advance,
      status: "confirmed",
      created_by: user?.id ?? null,
      updated_by: user?.id ?? null,
    })
    .select("id")
    .single();

  if (error || !booking) {
    return { ok: false, error: friendlyDbError(error, "booking"), warning: null };
  }

  const { error: roomsErr } = await supabase.from("booking_rooms").insert(
    v.roomIds.map((room_id) => ({
      tenant_id: membership.tenantId,
      booking_id: booking.id,
      room_id,
    }))
  );
  if (roomsErr) {
    // Roll back the orphaned booking.
    await supabase.from("bookings").delete().eq("id", booking.id);
    return { ok: false, error: friendlyDbError(roomsErr, "room"), warning: null };
  }

  revalidatePath(PATH);
  redirect(`${PATH}/${booking.id}`);
}

export async function updateBooking(
  _prev: BookingState,
  formData: FormData
): Promise<BookingState> {
  let membership;
  try {
    membership = await requireMembership();
  } catch (e) {
    return { ok: false, error: (e as Error).message, warning: null };
  }

  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Missing booking id.", warning: null };

  const parsed = parse(formData);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message, warning: null };
  }
  const v = parsed.data;
  const supabase = await createClient();

  const overlap = await findOverlap(
    supabase,
    v.roomIds,
    v.checkIn,
    v.checkOut,
    id
  );
  if (overlap && formData.get("confirm") !== "true") {
    return { ok: false, error: null, warning: overlap };
  }

  const user = await getCurrentUser();
  const { error } = await supabase
    .from("bookings")
    .update({
      guest_name: v.guestName,
      guest_phone: v.guestPhone ?? null,
      guest_count: v.guestCount,
      check_in: v.checkIn,
      check_out: v.checkOut,
      advance_amount: v.advance,
      status: v.status,
      updated_by: user?.id ?? null,
    })
    .eq("id", id);

  if (error) {
    return { ok: false, error: friendlyDbError(error, "booking"), warning: null };
  }

  // Replace room assignments.
  await supabase.from("booking_rooms").delete().eq("booking_id", id);
  const { error: roomsErr } = await supabase.from("booking_rooms").insert(
    v.roomIds.map((room_id) => ({
      tenant_id: membership.tenantId,
      booking_id: id,
      room_id,
    }))
  );
  if (roomsErr) {
    return { ok: false, error: friendlyDbError(roomsErr, "room"), warning: null };
  }

  revalidatePath(PATH);
  revalidatePath(`${PATH}/${id}`);
  redirect(`${PATH}/${id}`);
}

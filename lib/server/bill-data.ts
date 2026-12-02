import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { PricingSeason, NightlyRate } from "@/lib/pricing";
import type { BillRoomInput, BillEntryInput } from "@/lib/billing";

export type BillBooking = {
  id: string;
  guestName: string;
  guestPhone: string | null;
  checkIn: string;
  checkOut: string;
  advance: number;
  status: string;
};

export type BillInputs = {
  booking: BillBooking;
  rooms: BillRoomInput[];
  entries: BillEntryInput[];
  seasons: PricingSeason[];
  rates: NightlyRate[];
};

/** Load everything needed to compute a booking's bill. */
export async function loadBillInputs(
  bookingId: string
): Promise<BillInputs | null> {
  const supabase = await createClient();

  const { data: booking } = await supabase
    .from("bookings")
    .select(
      "id, guest_name, guest_phone, check_in, check_out, advance_amount, status, booking_rooms(rooms(name, room_type_id, room_types(name)))"
    )
    .eq("id", bookingId)
    .maybeSingle();

  if (!booking) return null;

  const [{ data: entries }, { data: seasons }, { data: rates }] =
    await Promise.all([
      supabase
        .from("daily_entries")
        .select("kind, description, quantity, unit_price")
        .eq("booking_id", bookingId)
        .eq("is_active", true)
        .order("entry_date")
        .order("created_at"),
      supabase
        .from("seasons")
        .select("id, name, start_date, end_date, is_default"),
      supabase
        .from("room_type_rates")
        .select("room_type_id, season_id, nightly_rate"),
    ]);

  const rooms: BillRoomInput[] = booking.booking_rooms
    .map((br) => br.rooms)
    .filter((r): r is NonNullable<typeof r> => Boolean(r))
    .map((r) => ({
      roomTypeId: r.room_type_id,
      roomName: r.name,
      roomTypeName: r.room_types?.name ?? null,
    }));

  const entryInputs: BillEntryInput[] = (entries ?? []).map((e) => ({
    kind: e.kind,
    description: e.description ?? "Item",
    quantity: e.quantity,
    unitPrice: e.unit_price,
  }));

  const seasonInputs: PricingSeason[] = (seasons ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    startDate: s.start_date,
    endDate: s.end_date,
    isDefault: s.is_default,
  }));

  const rateInputs: NightlyRate[] = (rates ?? []).map((r) => ({
    roomTypeId: r.room_type_id,
    seasonId: r.season_id,
    nightlyRate: r.nightly_rate,
  }));

  return {
    booking: {
      id: booking.id,
      guestName: booking.guest_name,
      guestPhone: booking.guest_phone,
      checkIn: booking.check_in,
      checkOut: booking.check_out,
      advance: booking.advance_amount,
      status: booking.status,
    },
    rooms,
    entries: entryInputs,
    seasons: seasonInputs,
    rates: rateInputs,
  };
}

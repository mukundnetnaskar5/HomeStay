import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { BookingForm } from "../../booking-form";
import { updateBooking } from "../../actions";

export default async function EditBookingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: b }, { data: rooms }] = await Promise.all([
    supabase
      .from("bookings")
      .select(
        "id, guest_name, guest_phone, guest_count, check_in, check_out, advance_amount, status, booking_rooms(room_id)"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("rooms")
      .select("id, name, is_active, room_types(name)")
      .order("name"),
  ]);

  if (!b) notFound();

  const selectedRoomIds = b.booking_rooms.map((br) => br.room_id);

  // Offer active rooms plus any already-assigned (even if later deactivated).
  const options = (rooms ?? [])
    .filter((r) => r.is_active || selectedRoomIds.includes(r.id))
    .map((r) => ({
      id: r.id,
      label: r.room_types
        ? `${r.name} · ${r.room_types.name}${r.is_active ? "" : " (inactive)"}`
        : r.name,
    }));

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <Link
          href={`/bookings/${id}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden />
          Booking
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Edit booking</h1>
      </div>

      <BookingForm
        action={updateBooking}
        mode="edit"
        rooms={options}
        initial={{
          id: b.id,
          guestName: b.guest_name,
          guestPhone: b.guest_phone,
          guestCount: b.guest_count,
          checkIn: b.check_in,
          checkOut: b.check_out,
          advance: b.advance_amount,
          status: b.status,
          roomIds: selectedRoomIds,
        }}
      />
    </div>
  );
}

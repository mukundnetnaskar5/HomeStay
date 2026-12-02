import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { BookingForm } from "../booking-form";
import { createBooking } from "../actions";

export default async function NewBookingPage() {
  const supabase = await createClient();
  const { data: rooms } = await supabase
    .from("rooms")
    .select("id, name, room_types(name)")
    .eq("is_active", true)
    .order("name");

  const options = (rooms ?? []).map((r) => ({
    id: r.id,
    label: r.room_types ? `${r.name} · ${r.room_types.name}` : r.name,
  }));

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <Link
          href="/bookings"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden />
          Bookings
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">New booking</h1>
      </div>

      <BookingForm action={createBooking} mode="create" rooms={options} />
    </div>
  );
}

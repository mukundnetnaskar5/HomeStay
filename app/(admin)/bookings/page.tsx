import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { BookingTabs, type BookingItem } from "./booking-tabs";

type BookingRow = {
  id: string;
  guest_name: string;
  guest_count: number;
  check_in: string;
  check_out: string;
  status: string;
  booking_rooms: { rooms: { name: string } | null }[];
};

export default async function BookingsPage() {
  const t = await getTranslations("bookings");
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <Button render={<Link href="/bookings/new" />} size="sm">
          <Plus className="size-4" aria-hidden />
          {t("new")}
        </Button>
      </div>

      <Suspense fallback={<Skeleton />}>
        <BookingsList />
      </Suspense>
    </div>
  );
}

function toItem(b: BookingRow): BookingItem {
  return {
    id: b.id,
    guestName: b.guest_name,
    guestCount: b.guest_count,
    checkIn: b.check_in,
    checkOut: b.check_out,
    status: b.status,
    rooms: b.booking_rooms
      .map((br) => br.rooms?.name)
      .filter(Boolean)
      .join(", "),
  };
}

async function BookingsList() {
  await connection();
  const today = new Date().toISOString().slice(0, 10);

  const supabase = await createClient();
  const { data } = await supabase
    .from("bookings")
    .select(
      "id, guest_name, guest_count, check_in, check_out, status, booking_rooms(rooms(name))"
    );

  const bookings = (data ?? []) as BookingRow[];

  // Upcoming/current = not cancelled and not yet checked out. Ascending by date.
  const upcoming = bookings
    .filter(
      (b) =>
        b.status !== "cancelled" &&
        b.status !== "checked_out" &&
        b.check_out > today
    )
    .sort((a, b) => a.check_in.localeCompare(b.check_in))
    .map(toItem);

  // Past = checked out, past dates, or cancelled. Descending (latest on top).
  const past = bookings
    .filter(
      (b) =>
        b.status === "checked_out" ||
        b.status === "cancelled" ||
        b.check_out <= today
    )
    .sort((a, b) => b.check_in.localeCompare(a.check_in))
    .map(toItem);

  return <BookingTabs upcoming={upcoming} past={past} />;
}

function Skeleton() {
  return (
    <div className="space-y-2">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-20 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  );
}

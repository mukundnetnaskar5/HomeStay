import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Pencil } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { eachNight } from "@/lib/pricing";
import { StatusBadge } from "../status-badge";
import { EntriesManager } from "./entries-manager";

export default async function BookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: b } = await supabase
    .from("bookings")
    .select(
      "id, guest_name, guest_phone, guest_count, check_in, check_out, advance_amount, status, booking_rooms(rooms(name, room_types(name)))"
    )
    .eq("id", id)
    .maybeSingle();

  if (!b) notFound();

  const nights = eachNight(b.check_in, b.check_out).length;
  const rooms = b.booking_rooms.flatMap((br) => (br.rooms ? [br.rooms] : []));

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <Link
            href="/bookings"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronLeft className="size-4" aria-hidden />
            Bookings
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">
            {b.guest_name}
          </h1>
          <StatusBadge status={b.status} />
        </div>
        <Button
          render={<Link href={`/bookings/${b.id}/edit`} />}
          variant="outline"
          size="sm"
        >
          <Pencil className="size-4" aria-hidden />
          Edit
        </Button>
      </div>

      <dl className="divide-y rounded-xl border">
        <Row label="Dates">
          {b.check_in} → {b.check_out}{" "}
          <span className="text-muted-foreground">
            ({nights} night{nights === 1 ? "" : "s"})
          </span>
        </Row>
        <Row label="Guests">{b.guest_count}</Row>
        <Row label="Rooms">
          {rooms.length > 0
            ? rooms
                .map((r) =>
                  r.room_types ? `${r.name} (${r.room_types.name})` : r.name
                )
                .join(", ")
            : "—"}
        </Row>
        <Row label="Phone">
          {b.guest_phone ? (
            <a
              href={`https://wa.me/${b.guest_phone.replace(/[^0-9]/g, "")}`}
              className="text-primary underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              {b.guest_phone}
            </a>
          ) : (
            "—"
          )}
        </Row>
        <Row label="Advance paid">₹{b.advance_amount}</Row>
      </dl>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">
          Meals &amp; services
        </h2>
        <EntriesManager
          bookingId={b.id}
          defaultDate={b.check_in}
          locked={b.status === "checked_out"}
        />
      </section>

      {b.status === "checked_out" ? (
        <Button
          render={<Link href={`/bookings/${b.id}/bill`} />}
          size="lg"
          className="w-full"
        >
          View bill
        </Button>
      ) : (
        <Button
          render={<Link href={`/bookings/${b.id}/checkout`} />}
          size="lg"
          className="w-full"
        >
          Checkout &amp; generate bill
        </Button>
      )}
    </div>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { computeBill } from "@/lib/billing";
import { loadBillInputs } from "@/lib/server/bill-data";
import { CheckoutForm } from "./checkout-form";

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // If already finalized, show the bill instead.
  const supabase = await createClient();
  const { data: existingBill } = await supabase
    .from("bills")
    .select("status")
    .eq("booking_id", id)
    .maybeSingle();
  if (existingBill?.status === "finalized") {
    redirect(`/bookings/${id}/bill`);
  }

  const inputs = await loadBillInputs(id);
  if (!inputs) notFound();

  const draft = computeBill({
    checkIn: inputs.booking.checkIn,
    checkOut: inputs.booking.checkOut,
    rooms: inputs.rooms,
    entries: inputs.entries,
    seasons: inputs.seasons,
    rates: inputs.rates,
    advance: inputs.booking.advance,
  });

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
        <h1 className="text-2xl font-semibold tracking-tight">Checkout</h1>
        <p className="text-sm text-muted-foreground">
          {inputs.booking.guestName} · {inputs.booking.checkIn} →{" "}
          {inputs.booking.checkOut}
        </p>
      </div>

      <section className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Charges
        </h2>
        <ul className="divide-y rounded-xl border">
          {draft.lines.map((line, i) => (
            <li
              key={i}
              className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
            >
              <span className="min-w-0">
                <span className="block truncate">{line.description}</span>
                <span className="text-xs text-muted-foreground">
                  {line.quantity} × ₹{line.unitPrice}
                </span>
              </span>
              <span className="font-medium">₹{line.amount.toFixed(0)}</span>
            </li>
          ))}
          {draft.lines.length === 0 ? (
            <li className="px-4 py-3 text-sm text-muted-foreground">
              No charges found for this booking.
            </li>
          ) : null}
        </ul>

        {draft.warnings.length > 0 ? (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">
            {draft.warnings.map((w, i) => (
              <p key={i}>{w}</p>
            ))}
          </div>
        ) : null}
      </section>

      <CheckoutForm
        bookingId={id}
        subtotal={draft.subtotal}
        advance={inputs.booking.advance}
      />
    </div>
  );
}

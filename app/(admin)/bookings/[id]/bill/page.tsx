import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentTenant } from "@/lib/tenant";
import { BillActions } from "./bill-actions";

export default async function BillPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: booking } = await supabase
    .from("bookings")
    .select("id, guest_name, guest_phone, check_in, check_out")
    .eq("id", id)
    .maybeSingle();
  if (!booking) notFound();

  const { data: bill } = await supabase
    .from("bills")
    .select(
      "id, subtotal, discount, tax, total, advance_amount, balance, status, finalized_at, bill_line_items(type, description, quantity, unit_price, amount)"
    )
    .eq("booking_id", id)
    .maybeSingle();

  if (!bill || bill.status !== "finalized") {
    redirect(`/bookings/${id}/checkout`);
  }

  const tenant = await getCurrentTenant();
  const lines = bill.bill_line_items;

  const message = buildMessage({
    tenantName: tenant?.name ?? "Homestay",
    guestName: booking.guest_name,
    checkIn: booking.check_in,
    checkOut: booking.check_out,
    lines,
    subtotal: bill.subtotal,
    discount: bill.discount,
    tax: bill.tax,
    total: bill.total,
    advance: bill.advance_amount,
    balance: bill.balance,
  });

  return (
    <div className="space-y-5">
      <Link
        href={`/bookings/${id}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground print:hidden"
      >
        <ChevronLeft className="size-4" aria-hidden />
        Booking
      </Link>

      <div className="space-y-5 rounded-xl border p-5">
        <header className="space-y-1 text-center">
          <h1 className="text-xl font-semibold tracking-tight">
            {tenant?.name ?? "Homestay"}
          </h1>
          <p className="text-sm text-muted-foreground">Checkout bill</p>
        </header>

        <div className="space-y-0.5 text-sm">
          <p>
            <span className="text-muted-foreground">Guest: </span>
            {booking.guest_name}
          </p>
          <p>
            <span className="text-muted-foreground">Stay: </span>
            {booking.check_in} → {booking.check_out}
          </p>
        </div>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-1.5 font-medium">Item</th>
              <th className="py-1.5 text-right font-medium">Qty</th>
              <th className="py-1.5 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i} className="border-b last:border-0">
                <td className="py-1.5">{l.description}</td>
                <td className="py-1.5 text-right text-muted-foreground">
                  {l.quantity}
                </td>
                <td className="py-1.5 text-right">₹{l.amount.toFixed(0)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="space-y-1 border-t pt-3 text-sm">
          <Row label="Subtotal">₹{bill.subtotal.toFixed(0)}</Row>
          {bill.discount > 0 ? (
            <Row label="Discount">−₹{bill.discount.toFixed(0)}</Row>
          ) : null}
          {bill.tax > 0 ? <Row label="Tax / GST">₹{bill.tax.toFixed(0)}</Row> : null}
          <Row label="Total" strong>
            ₹{bill.total.toFixed(0)}
          </Row>
          <Row label="Advance paid">−₹{bill.advance_amount.toFixed(0)}</Row>
          <Row label="Balance due" strong>
            ₹{bill.balance.toFixed(0)}
          </Row>
        </dl>

        <p className="text-center text-xs text-muted-foreground">
          Thank you for staying with us.
        </p>
      </div>

      <BillActions phone={booking.guest_phone} message={message} />
    </div>
  );
}

function Row({
  label,
  children,
  strong,
}: {
  label: string;
  children: React.ReactNode;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <dt className={strong ? "font-semibold" : "text-muted-foreground"}>
        {label}
      </dt>
      <dd className={strong ? "font-semibold" : ""}>{children}</dd>
    </div>
  );
}

function buildMessage(b: {
  tenantName: string;
  guestName: string;
  checkIn: string;
  checkOut: string;
  lines: { description: string; amount: number }[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  advance: number;
  balance: number;
}): string {
  const lines = b.lines
    .map((l) => `• ${l.description}: ₹${l.amount.toFixed(0)}`)
    .join("\n");
  const parts = [
    `*${b.tenantName}* — Bill`,
    `Guest: ${b.guestName}`,
    `Stay: ${b.checkIn} to ${b.checkOut}`,
    "",
    lines,
    "",
    `Subtotal: ₹${b.subtotal.toFixed(0)}`,
  ];
  if (b.discount > 0) parts.push(`Discount: -₹${b.discount.toFixed(0)}`);
  if (b.tax > 0) parts.push(`Tax/GST: ₹${b.tax.toFixed(0)}`);
  parts.push(
    `Total: ₹${b.total.toFixed(0)}`,
    `Advance paid: -₹${b.advance.toFixed(0)}`,
    `*Balance due: ₹${b.balance.toFixed(0)}*`,
    "",
    "Thank you for staying with us!"
  );
  return parts.join("\n");
}

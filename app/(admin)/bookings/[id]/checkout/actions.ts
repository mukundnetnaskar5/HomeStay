"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireMembership } from "@/lib/server/auth";
import { getCurrentUser } from "@/lib/tenant";
import { friendlyDbError } from "@/lib/forms";
import { computeBill } from "@/lib/billing";
import { loadBillInputs } from "@/lib/server/bill-data";
import type { CheckoutState } from "./types";

const schema = z.object({
  bookingId: z.uuid(),
  discount: z.coerce.number().min(0).default(0),
  tax: z.coerce.number().min(0).default(0),
});

export async function finalizeCheckout(
  _prev: CheckoutState,
  formData: FormData
): Promise<CheckoutState> {
  let membership;
  try {
    membership = await requireMembership();
  } catch (e) {
    return { ok: false, error: (e as Error).message, warning: null };
  }

  const parsed = schema.safeParse({
    bookingId: formData.get("bookingId"),
    discount: formData.get("discount") ?? 0,
    tax: formData.get("tax") ?? 0,
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message, warning: null };
  }
  const { bookingId, discount, tax } = parsed.data;

  const supabase = await createClient();

  // Already finalized? Go to the bill instead of double-charging.
  const { data: existing } = await supabase
    .from("bills")
    .select("id, status")
    .eq("booking_id", bookingId)
    .maybeSingle();
  if (existing?.status === "finalized") {
    redirect(`/bookings/${bookingId}/bill`);
  }

  const inputs = await loadBillInputs(bookingId);
  if (!inputs) {
    return { ok: false, error: "Booking not found.", warning: null };
  }

  const bill = computeBill({
    checkIn: inputs.booking.checkIn,
    checkOut: inputs.booking.checkOut,
    rooms: inputs.rooms,
    entries: inputs.entries,
    seasons: inputs.seasons,
    rates: inputs.rates,
    discount,
    tax,
    advance: inputs.booking.advance,
  });

  // Surface pricing gaps and require an explicit confirmation.
  if (bill.warnings.length > 0 && formData.get("confirm") !== "true") {
    return {
      ok: false,
      error: null,
      warning: `${bill.warnings.join(" ")} Finalize anyway?`,
    };
  }

  const user = await getCurrentUser();

  // Replace any existing draft bill for this booking.
  if (existing) {
    await supabase.from("bills").delete().eq("id", existing.id);
  }

  const { data: billRow, error: billErr } = await supabase
    .from("bills")
    .insert({
      tenant_id: membership.tenantId,
      booking_id: bookingId,
      subtotal: bill.subtotal,
      discount: bill.discount,
      tax: bill.tax,
      total: bill.total,
      advance_amount: bill.advance,
      balance: bill.balance,
      status: "finalized",
      finalized_at: new Date().toISOString(),
      created_by: user?.id ?? null,
    })
    .select("id")
    .single();

  if (billErr || !billRow) {
    return { ok: false, error: friendlyDbError(billErr, "bill"), warning: null };
  }

  if (bill.lines.length > 0) {
    const { error: linesErr } = await supabase.from("bill_line_items").insert(
      bill.lines.map((l) => ({
        tenant_id: membership.tenantId,
        bill_id: billRow.id,
        type: l.type,
        description: l.description,
        quantity: l.quantity,
        unit_price: l.unitPrice,
        amount: l.amount,
      }))
    );
    if (linesErr) {
      return { ok: false, error: friendlyDbError(linesErr, "bill"), warning: null };
    }
  }

  // Lock the booking (entries become read-only in the UI).
  await supabase
    .from("bookings")
    .update({ status: "checked_out" })
    .eq("id", bookingId);

  revalidatePath(`/bookings/${bookingId}`);
  redirect(`/bookings/${bookingId}/bill`);
}

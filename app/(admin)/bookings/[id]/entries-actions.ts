"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireMembership } from "@/lib/server/auth";
import { getCurrentUser } from "@/lib/tenant";
import { friendlyDbError } from "@/lib/forms";
import { resolveItemPrice } from "@/lib/server/price-lookup";
import type { EntryState } from "./entry-types";

const addSchema = z.object({
  bookingId: z.uuid(),
  entryDate: z.string().min(1, "Date is required"),
  item: z.string().regex(/^(menu|service):[0-9a-f-]{36}$/, "Select an item"),
  quantity: z.coerce.number().positive("Quantity must be greater than 0"),
});

export async function addEntry(
  _prev: EntryState,
  formData: FormData
): Promise<EntryState> {
  let membership;
  try {
    membership = await requireMembership();
  } catch (e) {
    return { ok: false, error: (e as Error).message, warning: null };
  }

  const parsed = addSchema.safeParse({
    bookingId: formData.get("bookingId"),
    entryDate: formData.get("entryDate"),
    item: formData.get("item"),
    quantity: formData.get("quantity"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message, warning: null };
  }

  const [kind, refId] = parsed.data.item.split(":") as [
    "menu" | "service",
    string,
  ];
  const supabase = await createClient();

  const { unitPrice, description, warning } = await resolveItemPrice(
    supabase,
    kind,
    refId,
    parsed.data.entryDate
  );

  const user = await getCurrentUser();
  const { error } = await supabase.from("daily_entries").insert({
    tenant_id: membership.tenantId,
    booking_id: parsed.data.bookingId,
    entry_date: parsed.data.entryDate,
    kind,
    ref_id: refId,
    description,
    quantity: parsed.data.quantity,
    unit_price: unitPrice,
    source: "manual",
    created_by: user?.id ?? null,
  });

  if (error) {
    return { ok: false, error: friendlyDbError(error, "entry"), warning: null };
  }

  revalidatePath(`/bookings/${parsed.data.bookingId}`);
  return { ok: true, error: null, warning };
}

export async function updateEntryQuantity(
  _prev: EntryState,
  formData: FormData
): Promise<EntryState> {
  try {
    await requireMembership();
  } catch (e) {
    return { ok: false, error: (e as Error).message, warning: null };
  }

  const id = String(formData.get("id") ?? "");
  const bookingId = String(formData.get("bookingId") ?? "");
  const quantity = Number(formData.get("quantity"));
  if (!id) return { ok: false, error: "Missing entry id.", warning: null };
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { ok: false, error: "Quantity must be greater than 0.", warning: null };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("daily_entries")
    .update({ quantity })
    .eq("id", id);

  if (error) {
    return { ok: false, error: friendlyDbError(error, "entry"), warning: null };
  }

  revalidatePath(`/bookings/${bookingId}`);
  return { ok: true, error: null, warning: null };
}

export async function removeEntry(formData: FormData): Promise<void> {
  await requireMembership();
  const id = String(formData.get("id") ?? "");
  const bookingId = String(formData.get("bookingId") ?? "");
  if (!id) return;

  const supabase = await createClient();
  // Soft-delete so history is preserved.
  await supabase.from("daily_entries").update({ is_active: false }).eq("id", id);
  revalidatePath(`/bookings/${bookingId}`);
}

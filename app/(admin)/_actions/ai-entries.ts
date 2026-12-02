"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireMembership } from "@/lib/server/auth";
import { getCurrentUser } from "@/lib/tenant";
import { friendlyDbError } from "@/lib/forms";
import { resolveItemPrice } from "@/lib/server/price-lookup";

const parsedEntriesSchema = z.object({
  bookingId: z.uuid(),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  source: z.enum(["text", "voice"]).default("text"),
  items: z
    .array(
      z.object({
        kind: z.enum(["menu", "service"]),
        refId: z.uuid(),
        quantity: z.coerce.number().positive(),
      })
    )
    .min(1, "Nothing to add"),
});

export type AddParsedResult = {
  ok: boolean;
  error: string | null;
  count: number;
};

/**
 * Persist a batch of owner-confirmed entries from the AI text/voice flow.
 * Prices are resolved server-side at save time, so the AI never sets money
 * directly. Called only after the owner confirms in the UI.
 */
export async function addParsedEntries(payload: {
  bookingId: string;
  entryDate: string;
  source?: "text" | "voice";
  items: { kind: "menu" | "service"; refId: string; quantity: number }[];
}): Promise<AddParsedResult> {
  let membership;
  try {
    membership = await requireMembership();
  } catch (e) {
    return { ok: false, error: (e as Error).message, count: 0 };
  }

  const parsed = parsedEntriesSchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message, count: 0 };
  }
  const { bookingId, entryDate, source, items } = parsed.data;

  const supabase = await createClient();
  const user = await getCurrentUser();

  const rows = [];
  for (const item of items) {
    const { unitPrice, description } = await resolveItemPrice(
      supabase,
      item.kind,
      item.refId,
      entryDate
    );
    rows.push({
      tenant_id: membership.tenantId,
      booking_id: bookingId,
      entry_date: entryDate,
      kind: item.kind,
      ref_id: item.refId,
      description,
      quantity: item.quantity,
      unit_price: unitPrice,
      source,
      created_by: user?.id ?? null,
    });
  }

  const { error } = await supabase.from("daily_entries").insert(rows);
  if (error) {
    return { ok: false, error: friendlyDbError(error, "entry"), count: 0 };
  }

  revalidatePath(`/bookings/${bookingId}`);
  return { ok: true, error: null, count: rows.length };
}

export async function updateEntryQtyAction(payload: {
  id: string;
  bookingId: string;
  quantity: number;
}): Promise<{ ok: boolean; error: string | null }> {
  try {
    await requireMembership();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (!payload.id || !(payload.quantity > 0)) {
    return { ok: false, error: "Invalid quantity." };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("daily_entries")
    .update({ quantity: payload.quantity })
    .eq("id", payload.id);
  if (error) return { ok: false, error: friendlyDbError(error, "entry") };
  revalidatePath(`/bookings/${payload.bookingId}`);
  return { ok: true, error: null };
}

export async function removeEntryAction(payload: {
  id: string;
  bookingId: string;
}): Promise<{ ok: boolean; error: string | null }> {
  try {
    await requireMembership();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("daily_entries")
    .update({ is_active: false })
    .eq("id", payload.id);
  if (error) return { ok: false, error: friendlyDbError(error, "entry") };
  revalidatePath(`/bookings/${payload.bookingId}`);
  return { ok: true, error: null };
}

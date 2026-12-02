"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/server/auth";
import { friendlyDbError, type ActionState } from "@/lib/forms";

const PATH = "/settings/amenities";
const nameSchema = z.string().trim().min(1, "Name is required").max(80);

export async function createAmenity(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  let membership;
  try {
    membership = await requireOwner();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const parsed = nameSchema.safeParse(formData.get("name"));
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("amenities")
    .insert({ tenant_id: membership.tenantId, name: parsed.data });

  if (error) return { ok: false, error: friendlyDbError(error, "amenity") };

  revalidatePath(PATH);
  return { ok: true, error: null };
}

export async function updateAmenity(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireOwner();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const id = String(formData.get("id") ?? "");
  const parsed = nameSchema.safeParse(formData.get("name"));
  if (!id) return { ok: false, error: "Missing amenity id." };
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("amenities")
    .update({ name: parsed.data })
    .eq("id", id);

  if (error) return { ok: false, error: friendlyDbError(error, "amenity") };

  revalidatePath(PATH);
  return { ok: true, error: null };
}

export async function setAmenityActive(formData: FormData): Promise<void> {
  await requireOwner();
  const id = String(formData.get("id") ?? "");
  const active = String(formData.get("active")) === "true";
  if (!id) return;

  const supabase = await createClient();
  await supabase.from("amenities").update({ is_active: active }).eq("id", id);
  revalidatePath(PATH);
}

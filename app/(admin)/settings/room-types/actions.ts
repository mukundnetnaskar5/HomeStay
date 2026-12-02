"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/server/auth";
import { friendlyDbError, type ActionState } from "@/lib/forms";

const PATH = "/settings/room-types";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  description: z.string().trim().max(1000).optional(),
  capacity: z.coerce.number().int().min(1, "Capacity must be at least 1"),
  amenityIds: z.array(z.uuid()).default([]),
});

function parse(formData: FormData) {
  return schema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    capacity: formData.get("capacity"),
    amenityIds: formData.getAll("amenityIds").map(String),
  });
}

export async function createRoomType(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  let membership;
  try {
    membership = await requireOwner();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const parsed = parse(formData);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }
  const { name, description, capacity, amenityIds } = parsed.data;

  const supabase = await createClient();
  const { data: roomType, error } = await supabase
    .from("room_types")
    .insert({
      tenant_id: membership.tenantId,
      name,
      description: description ?? null,
      capacity,
    })
    .select("id")
    .single();

  if (error || !roomType) {
    return { ok: false, error: friendlyDbError(error, "room type") };
  }

  if (amenityIds.length > 0) {
    const { error: joinErr } = await supabase
      .from("room_type_amenities")
      .insert(
        amenityIds.map((amenity_id) => ({
          tenant_id: membership.tenantId,
          room_type_id: roomType.id,
          amenity_id,
        }))
      );
    if (joinErr) return { ok: false, error: friendlyDbError(joinErr, "amenity") };
  }

  revalidatePath(PATH);
  return { ok: true, error: null };
}

export async function updateRoomType(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  let membership;
  try {
    membership = await requireOwner();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Missing room type id." };

  const parsed = parse(formData);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }
  const { name, description, capacity, amenityIds } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("room_types")
    .update({ name, description: description ?? null, capacity })
    .eq("id", id);

  if (error) return { ok: false, error: friendlyDbError(error, "room type") };

  // Replace the amenity set.
  await supabase.from("room_type_amenities").delete().eq("room_type_id", id);
  if (amenityIds.length > 0) {
    const { error: joinErr } = await supabase
      .from("room_type_amenities")
      .insert(
        amenityIds.map((amenity_id) => ({
          tenant_id: membership.tenantId,
          room_type_id: id,
          amenity_id,
        }))
      );
    if (joinErr) return { ok: false, error: friendlyDbError(joinErr, "amenity") };
  }

  revalidatePath(PATH);
  revalidatePath(`${PATH}/${id}`);
  return { ok: true, error: null };
}

export async function setRoomTypeActive(formData: FormData): Promise<void> {
  await requireOwner();
  const id = String(formData.get("id") ?? "");
  const active = String(formData.get("active")) === "true";
  if (!id) return;

  const supabase = await createClient();
  await supabase.from("room_types").update({ is_active: active }).eq("id", id);
  revalidatePath(PATH);
}

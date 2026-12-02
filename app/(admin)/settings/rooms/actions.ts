"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/server/auth";
import { friendlyDbError, type ActionState } from "@/lib/forms";

const PATH = "/settings/rooms";

const schema = z.object({
  name: z.string().trim().min(1, "Room name is required").max(100),
  roomTypeId: z.uuid("Select a room type"),
});

export async function createRoom(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  let membership;
  try {
    membership = await requireOwner();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const parsed = schema.safeParse({
    name: formData.get("name"),
    roomTypeId: formData.get("roomTypeId"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("rooms").insert({
    tenant_id: membership.tenantId,
    name: parsed.data.name,
    room_type_id: parsed.data.roomTypeId,
  });

  if (error) return { ok: false, error: friendlyDbError(error, "room") };

  revalidatePath(PATH);
  return { ok: true, error: null };
}

export async function updateRoom(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireOwner();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Missing room id." };

  const parsed = schema.safeParse({
    name: formData.get("name"),
    roomTypeId: formData.get("roomTypeId"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("rooms")
    .update({ name: parsed.data.name, room_type_id: parsed.data.roomTypeId })
    .eq("id", id);

  if (error) return { ok: false, error: friendlyDbError(error, "room") };

  revalidatePath(PATH);
  return { ok: true, error: null };
}

export async function setRoomActive(formData: FormData): Promise<void> {
  await requireOwner();
  const id = String(formData.get("id") ?? "");
  const active = String(formData.get("active")) === "true";
  if (!id) return;

  const supabase = await createClient();
  await supabase.from("rooms").update({ is_active: active }).eq("id", id);
  revalidatePath(PATH);
}

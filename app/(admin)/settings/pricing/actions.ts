"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/server/auth";
import { friendlyDbError, type ActionState } from "@/lib/forms";

const PATH = "/settings/pricing";

/**
 * Save all nightly rates for one room type across seasons.
 * A blank value clears that (room type, season) rate; a number upserts it.
 */
export async function saveRoomTypeRates(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  let membership;
  try {
    membership = await requireOwner();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const roomTypeId = String(formData.get("roomTypeId") ?? "");
  if (!roomTypeId) return { ok: false, error: "Missing room type." };

  const seasonIds = formData.getAll("seasonId").map(String);
  const supabase = await createClient();

  const toUpsert: {
    tenant_id: string;
    room_type_id: string;
    season_id: string;
    nightly_rate: number;
  }[] = [];
  const toDelete: string[] = [];

  for (const seasonId of seasonIds) {
    const raw = String(formData.get(`rate_${seasonId}`) ?? "").trim();
    if (raw === "") {
      toDelete.push(seasonId);
      continue;
    }
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0) {
      return { ok: false, error: "Rates must be zero or a positive number." };
    }
    toUpsert.push({
      tenant_id: membership.tenantId,
      room_type_id: roomTypeId,
      season_id: seasonId,
      nightly_rate: value,
    });
  }

  if (toUpsert.length > 0) {
    const { error } = await supabase
      .from("room_type_rates")
      .upsert(toUpsert, { onConflict: "room_type_id,season_id" });
    if (error) return { ok: false, error: friendlyDbError(error, "rate") };
  }

  for (const seasonId of toDelete) {
    await supabase
      .from("room_type_rates")
      .delete()
      .eq("room_type_id", roomTypeId)
      .eq("season_id", seasonId);
  }

  revalidatePath(PATH);
  return { ok: true, error: null };
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/server/auth";
import { friendlyDbError, type ActionState } from "@/lib/forms";

const PATH = "/settings/seasons";

const schema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(100),
    isDefault: z.boolean(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  })
  .refine(
    (v) => v.isDefault || (!!v.startDate && !!v.endDate),
    { message: "Start and end dates are required.", path: ["startDate"] }
  )
  .refine(
    (v) => v.isDefault || !v.startDate || !v.endDate || v.endDate >= v.startDate,
    { message: "End date must be on or after the start date.", path: ["endDate"] }
  );

function parse(formData: FormData) {
  return schema.safeParse({
    name: formData.get("name"),
    isDefault: formData.get("isDefault") === "on",
    startDate: (formData.get("startDate") as string) || undefined,
    endDate: (formData.get("endDate") as string) || undefined,
  });
}

function friendlySeasonError(
  error: { code?: string; message?: string } | null
): string | null {
  if (!error) return null;
  if (error.code === "23505") return "A default/base season already exists.";
  if (error.code === "23514")
    return "Invalid dates for this season configuration.";
  return friendlyDbError(error, "season");
}

export async function createSeason(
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
  const { name, isDefault, startDate, endDate } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("seasons").insert({
    tenant_id: membership.tenantId,
    name,
    is_default: isDefault,
    start_date: isDefault ? null : startDate!,
    end_date: isDefault ? null : endDate!,
  });

  if (error) return { ok: false, error: friendlySeasonError(error) };

  revalidatePath(PATH);
  return { ok: true, error: null };
}

export async function updateSeason(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireOwner();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Missing season id." };

  const parsed = parse(formData);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }
  const { name, isDefault, startDate, endDate } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("seasons")
    .update({
      name,
      is_default: isDefault,
      start_date: isDefault ? null : startDate!,
      end_date: isDefault ? null : endDate!,
    })
    .eq("id", id);

  if (error) return { ok: false, error: friendlySeasonError(error) };

  revalidatePath(PATH);
  revalidatePath(`${PATH}/${id}`);
  return { ok: true, error: null };
}

export async function deleteSeason(formData: FormData): Promise<void> {
  await requireOwner();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const supabase = await createClient();
  await supabase.from("seasons").delete().eq("id", id);
  revalidatePath(PATH);
}

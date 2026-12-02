"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/server/auth";
import { friendlyDbError, type ActionState } from "@/lib/forms";
import { parseLocaleNames, parseSeasonPrices } from "@/lib/reference-forms";

const PATH = "/settings/services";

const coreSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  unit: z.enum(["per_person", "per_item", "flat"]),
});

async function writeNamesAndPrices(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  serviceId: string,
  formData: FormData,
  { replace }: { replace: boolean }
): Promise<string | null> {
  const names = parseLocaleNames(formData);
  if (replace) {
    await supabase.from("service_names").delete().eq("service_id", serviceId);
  }
  if (names.length > 0) {
    const { error } = await supabase.from("service_names").insert(
      names.map((n) => ({
        tenant_id: tenantId,
        service_id: serviceId,
        locale: n.locale,
        display_name: n.displayName,
      }))
    );
    if (error) return friendlyDbError(error, "name");
  }

  const seasonIds = formData.getAll("seasonId").map(String);
  const prices = parseSeasonPrices(formData, seasonIds);
  if (!prices.ok) return prices.error;

  if (prices.priced.length > 0) {
    const { error } = await supabase.from("service_prices").upsert(
      prices.priced.map((p) => ({
        tenant_id: tenantId,
        service_id: serviceId,
        season_id: p.seasonId,
        price: p.price,
      })),
      { onConflict: "service_id,season_id" }
    );
    if (error) return friendlyDbError(error, "price");
  }
  for (const seasonId of prices.cleared) {
    await supabase
      .from("service_prices")
      .delete()
      .eq("service_id", serviceId)
      .eq("season_id", seasonId);
  }

  return null;
}

export async function createService(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  let membership;
  try {
    membership = await requireOwner();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const parsed = coreSchema.safeParse({
    name: formData.get("name"),
    unit: formData.get("unit"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { data: service, error } = await supabase
    .from("services")
    .insert({
      tenant_id: membership.tenantId,
      name: parsed.data.name,
      unit: parsed.data.unit,
    })
    .select("id")
    .single();

  if (error || !service) {
    return { ok: false, error: friendlyDbError(error, "service") };
  }

  const err = await writeNamesAndPrices(
    supabase,
    membership.tenantId,
    service.id,
    formData,
    { replace: false }
  );
  if (err) return { ok: false, error: err };

  revalidatePath(PATH);
  return { ok: true, error: null };
}

export async function updateService(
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
  if (!id) return { ok: false, error: "Missing service id." };

  const parsed = coreSchema.safeParse({
    name: formData.get("name"),
    unit: formData.get("unit"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("services")
    .update({ name: parsed.data.name, unit: parsed.data.unit })
    .eq("id", id);
  if (error) return { ok: false, error: friendlyDbError(error, "service") };

  const err = await writeNamesAndPrices(
    supabase,
    membership.tenantId,
    id,
    formData,
    { replace: true }
  );
  if (err) return { ok: false, error: err };

  revalidatePath(PATH);
  revalidatePath(`${PATH}/${id}`);
  return { ok: true, error: null };
}

export async function setServiceActive(formData: FormData): Promise<void> {
  await requireOwner();
  const id = String(formData.get("id") ?? "");
  const active = String(formData.get("active")) === "true";
  if (!id) return;

  const supabase = await createClient();
  await supabase.from("services").update({ is_active: active }).eq("id", id);
  revalidatePath(PATH);
}

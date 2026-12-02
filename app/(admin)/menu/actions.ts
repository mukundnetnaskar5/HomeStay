"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/server/auth";
import { friendlyDbError, type ActionState } from "@/lib/forms";
import { parseLocaleNames, parseSeasonPrices } from "@/lib/reference-forms";

const PATH = "/menu";

const coreSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  category: z.enum(["breakfast", "lunch", "dinner", "beverage", "other"]),
});

async function writeNamesAndPrices(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  menuItemId: string,
  formData: FormData,
  { replace }: { replace: boolean }
): Promise<string | null> {
  // Localized names (replace strategy: clear then insert).
  const names = parseLocaleNames(formData);
  if (replace) {
    await supabase
      .from("menu_item_names")
      .delete()
      .eq("menu_item_id", menuItemId);
  }
  if (names.length > 0) {
    const { error } = await supabase.from("menu_item_names").insert(
      names.map((n) => ({
        tenant_id: tenantId,
        menu_item_id: menuItemId,
        locale: n.locale,
        display_name: n.displayName,
      }))
    );
    if (error) return friendlyDbError(error, "name");
  }

  // Per-season prices.
  const seasonIds = formData.getAll("seasonId").map(String);
  const prices = parseSeasonPrices(formData, seasonIds);
  if (!prices.ok) return prices.error;

  if (prices.priced.length > 0) {
    const { error } = await supabase.from("menu_item_prices").upsert(
      prices.priced.map((p) => ({
        tenant_id: tenantId,
        menu_item_id: menuItemId,
        season_id: p.seasonId,
        price: p.price,
      })),
      { onConflict: "menu_item_id,season_id" }
    );
    if (error) return friendlyDbError(error, "price");
  }
  for (const seasonId of prices.cleared) {
    await supabase
      .from("menu_item_prices")
      .delete()
      .eq("menu_item_id", menuItemId)
      .eq("season_id", seasonId);
  }

  return null;
}

export async function createMenuItem(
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
    category: formData.get("category"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { data: item, error } = await supabase
    .from("menu_items")
    .insert({
      tenant_id: membership.tenantId,
      name: parsed.data.name,
      category: parsed.data.category,
    })
    .select("id")
    .single();

  if (error || !item) {
    return { ok: false, error: friendlyDbError(error, "menu item") };
  }

  const err = await writeNamesAndPrices(
    supabase,
    membership.tenantId,
    item.id,
    formData,
    { replace: false }
  );
  if (err) return { ok: false, error: err };

  revalidatePath(PATH);
  return { ok: true, error: null };
}

export async function updateMenuItem(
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
  if (!id) return { ok: false, error: "Missing menu item id." };

  const parsed = coreSchema.safeParse({
    name: formData.get("name"),
    category: formData.get("category"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("menu_items")
    .update({ name: parsed.data.name, category: parsed.data.category })
    .eq("id", id);
  if (error) return { ok: false, error: friendlyDbError(error, "menu item") };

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

export async function setMenuItemActive(formData: FormData): Promise<void> {
  await requireOwner();
  const id = String(formData.get("id") ?? "");
  const active = String(formData.get("active")) === "true";
  if (!id) return;

  const supabase = await createClient();
  await supabase.from("menu_items").update({ is_active: active }).eq("id", id);
  revalidatePath(PATH);
}

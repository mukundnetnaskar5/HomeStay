import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { resolveSeasonForDate, type PricingSeason } from "@/lib/pricing";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

async function loadSeasons(supabase: ServerClient): Promise<PricingSeason[]> {
  const { data } = await supabase
    .from("seasons")
    .select("id, name, start_date, end_date, is_default");
  return (data ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    startDate: s.start_date,
    endDate: s.end_date,
    isDefault: s.is_default,
  }));
}

/** Resolve the unit price + display name for a menu item / service on a date. */
export async function resolveItemPrice(
  supabase: ServerClient,
  kind: "menu" | "service",
  refId: string,
  date: string
): Promise<{ unitPrice: number; description: string; warning: string | null }> {
  const seasons = await loadSeasons(supabase);
  const season = resolveSeasonForDate(date, seasons);

  let description = kind === "menu" ? "Menu item" : "Service";
  if (kind === "menu") {
    const { data } = await supabase
      .from("menu_items")
      .select("name")
      .eq("id", refId)
      .maybeSingle();
    if (data) description = data.name;
  } else {
    const { data } = await supabase
      .from("services")
      .select("name")
      .eq("id", refId)
      .maybeSingle();
    if (data) description = data.name;
  }

  if (!season.seasonId) {
    return { unitPrice: 0, description, warning: season.warning };
  }

  const priceRow =
    kind === "menu"
      ? (
          await supabase
            .from("menu_item_prices")
            .select("price")
            .eq("menu_item_id", refId)
            .eq("season_id", season.seasonId)
            .maybeSingle()
        ).data
      : (
          await supabase
            .from("service_prices")
            .select("price")
            .eq("service_id", refId)
            .eq("season_id", season.seasonId)
            .maybeSingle()
        ).data;

  if (!priceRow) {
    return {
      unitPrice: 0,
      description,
      warning: `No price set for "${description}" in season "${season.seasonName}"; recorded as ₹0. You can edit it.`,
    };
  }

  return { unitPrice: priceRow.price, description, warning: null };
}

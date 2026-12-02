import { getDb } from "./db";
import { resolveSeasonForDate, type PricingSeason } from "@/lib/pricing";

/**
 * Resolve the unit price + display name for an item on a date using the local
 * cache, so entries can be priced while offline.
 */
export async function resolveItemPriceLocal(
  kind: "menu" | "service",
  refId: string,
  date: string
): Promise<{ unitPrice: number; description: string }> {
  const db = getDb();
  const seasonRows = await db.seasons.toArray();
  const seasons: PricingSeason[] = seasonRows.map((s) => ({
    id: s.id,
    name: s.name,
    startDate: s.start_date,
    endDate: s.end_date,
    isDefault: s.is_default,
  }));
  const season = resolveSeasonForDate(date, seasons);

  let description = kind === "menu" ? "Menu item" : "Service";
  let unitPrice = 0;

  if (kind === "menu") {
    const item = await db.menu_items.get(refId);
    if (item) description = item.name;
    if (season.seasonId) {
      const prices = await db.menu_item_prices
        .where("menu_item_id")
        .equals(refId)
        .toArray();
      const p = prices.find((x) => x.season_id === season.seasonId);
      if (p) unitPrice = p.price;
    }
  } else {
    const item = await db.services.get(refId);
    if (item) description = item.name;
    if (season.seasonId) {
      const prices = await db.service_prices
        .where("service_id")
        .equals(refId)
        .toArray();
      const p = prices.find((x) => x.season_id === season.seasonId);
      if (p) unitPrice = p.price;
    }
  }

  return { unitPrice, description };
}

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMembership } from "@/lib/tenant";
import { parseEntryText } from "@/lib/ai/groq";
import { resolveSeasonForDate, type PricingSeason } from "@/lib/pricing";
import type { TenantItem } from "@/lib/ai/schema";
import type { EntryProposal, ParseResponse } from "@/lib/ai/proposal";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parse a free-text (or transcribed voice) sentence into proposed consumption
 * entries. This route ONLY proposes — it never writes to the database. The UI
 * must have the owner confirm before anything is persisted.
 */
export async function POST(request: Request): Promise<NextResponse<ParseResponse>> {
  const membership = await getCurrentMembership();
  if (!membership) {
    return NextResponse.json({ ok: false, error: "Not signed in." }, { status: 401 });
  }

  let body: { text?: string; date?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  const text = (body.text ?? "").trim();
  if (!text) {
    return NextResponse.json({ ok: false, error: "Nothing to parse." }, { status: 400 });
  }

  const today = new Date().toISOString().slice(0, 10);
  const requestedDate =
    body.date && ISO_DATE.test(body.date) ? body.date : today;

  const supabase = await createClient();

  // Load the tenant's active catalog with localized names.
  const [{ data: menuItems }, { data: services }, { data: seasons }] =
    await Promise.all([
      supabase
        .from("menu_items")
        .select("id, name, menu_item_names(locale, display_name)")
        .eq("is_active", true),
      supabase
        .from("services")
        .select("id, name, service_names(locale, display_name)")
        .eq("is_active", true),
      supabase
        .from("seasons")
        .select("id, name, start_date, end_date, is_default"),
    ]);

  const menuMap = new Map<string, string>();
  const serviceMap = new Map<string, string>();
  const items: TenantItem[] = [];

  for (const m of menuItems ?? []) {
    menuMap.set(m.id, m.name);
    items.push({
      id: m.id,
      kind: "menu",
      names: [m.name, ...m.menu_item_names.map((n) => n.display_name)],
    });
  }
  for (const s of services ?? []) {
    serviceMap.set(s.id, s.name);
    items.push({
      id: s.id,
      kind: "service",
      names: [s.name, ...s.service_names.map((n) => n.display_name)],
    });
  }

  const parsed = await parseEntryText(text, items, { today: requestedDate });
  if (!parsed.ok) {
    // AI unavailable / failed — 200 so the client can fall back to manual entry.
    return NextResponse.json({ ok: false, error: parsed.error });
  }

  const effectiveDate = parsed.batch.entryDate ?? requestedDate;

  // Resolve the season once, then look up prices for the matched items.
  const pricingSeasons: PricingSeason[] = (seasons ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    startDate: s.start_date,
    endDate: s.end_date,
    isDefault: s.is_default,
  }));
  const season = resolveSeasonForDate(effectiveDate, pricingSeasons);

  const matchedMenuIds = parsed.batch.items
    .filter((i) => i.kind === "menu" && i.matchedId)
    .map((i) => i.matchedId!);
  const matchedServiceIds = parsed.batch.items
    .filter((i) => i.kind === "service" && i.matchedId)
    .map((i) => i.matchedId!);

  const priceMap = new Map<string, number>();
  if (season.seasonId) {
    if (matchedMenuIds.length > 0) {
      const { data } = await supabase
        .from("menu_item_prices")
        .select("menu_item_id, price")
        .eq("season_id", season.seasonId)
        .in("menu_item_id", matchedMenuIds);
      for (const r of data ?? []) priceMap.set(`menu:${r.menu_item_id}`, r.price);
    }
    if (matchedServiceIds.length > 0) {
      const { data } = await supabase
        .from("service_prices")
        .select("service_id, price")
        .eq("season_id", season.seasonId)
        .in("service_id", matchedServiceIds);
      for (const r of data ?? []) priceMap.set(`service:${r.service_id}`, r.price);
    }
  }

  const proposals: EntryProposal[] = parsed.batch.items.map((item) => {
    const matched = Boolean(item.matchedId && item.kind);
    let displayName = item.rawText;
    let unitPrice: number | null = null;

    if (matched) {
      displayName =
        item.kind === "menu"
          ? (menuMap.get(item.matchedId!) ?? item.rawText)
          : (serviceMap.get(item.matchedId!) ?? item.rawText);
      unitPrice = priceMap.get(`${item.kind}:${item.matchedId}`) ?? null;
    }

    return {
      rawText: item.rawText,
      kind: item.kind,
      matchedId: item.matchedId,
      displayName,
      quantity: item.quantity,
      unitPrice,
      matched,
    };
  });

  return NextResponse.json({ ok: true, entryDate: effectiveDate, items: proposals });
}

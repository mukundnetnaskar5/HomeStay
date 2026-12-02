import { createClient } from "@/lib/supabase/client";
import { getDb } from "./db";

/**
 * Pull the current tenant's data into the local IndexedDB mirror. Called when
 * the admin app loads online (and when connectivity is regained). Safe no-op
 * when offline. Each table is fully replaced to keep the cache consistent.
 */
export async function refreshOfflineCache(): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return false;
  }

  const supabase = createClient();
  const db = getDb();

  const [
    rooms,
    roomTypes,
    seasons,
    rates,
    menuItems,
    menuNames,
    menuPrices,
    services,
    serviceNames,
    servicePrices,
    bookings,
    bookingRooms,
    dailyEntries,
  ] = await Promise.all([
    supabase.from("rooms").select("*"),
    supabase.from("room_types").select("*"),
    supabase.from("seasons").select("*"),
    supabase.from("room_type_rates").select("*"),
    supabase.from("menu_items").select("*"),
    supabase.from("menu_item_names").select("*"),
    supabase.from("menu_item_prices").select("*"),
    supabase.from("services").select("*"),
    supabase.from("service_names").select("*"),
    supabase.from("service_prices").select("*"),
    supabase.from("bookings").select("*"),
    supabase.from("booking_rooms").select("*"),
    supabase.from("daily_entries").select("*"),
  ]);

  // If any request failed (e.g. auth/network), skip to avoid a partial cache.
  const results = [
    rooms, roomTypes, seasons, rates, menuItems, menuNames, menuPrices,
    services, serviceNames, servicePrices, bookings, bookingRooms, dailyEntries,
  ];
  if (results.some((r) => r.error)) return false;

  await db.transaction(
    "rw",
    [
      db.rooms, db.room_types, db.seasons, db.room_type_rates, db.menu_items,
      db.menu_item_names, db.menu_item_prices, db.services, db.service_names,
      db.service_prices, db.bookings, db.booking_rooms, db.daily_entries,
      db.meta,
    ],
    async () => {
      await Promise.all([
        replace(db.rooms, rooms.data),
        replace(db.room_types, roomTypes.data),
        replace(db.seasons, seasons.data),
        replace(db.room_type_rates, rates.data),
        replace(db.menu_items, menuItems.data),
        replace(db.menu_item_names, menuNames.data),
        replace(db.menu_item_prices, menuPrices.data),
        replace(db.services, services.data),
        replace(db.service_names, serviceNames.data),
        replace(db.service_prices, servicePrices.data),
        replace(db.bookings, bookings.data),
        replace(db.booking_rooms, bookingRooms.data),
        replace(db.daily_entries, dailyEntries.data),
      ]);
      await db.meta.put({ key: "lastSync", value: new Date().toISOString() });
    }
  );

  return true;
}

async function replace<T, K>(
  table: import("dexie").Table<T, K>,
  rows: T[] | null
): Promise<void> {
  await table.clear();
  if (rows && rows.length > 0) await table.bulkPut(rows);
}

export async function getLastSync(): Promise<string | null> {
  const row = await getDb().meta.get("lastSync");
  return row?.value ?? null;
}

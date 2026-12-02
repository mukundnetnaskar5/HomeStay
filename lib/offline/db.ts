import Dexie, { type Table } from "dexie";
import type { Database } from "@/lib/supabase/database.types";

type Tables = Database["public"]["Tables"];

export type RoomRow = Tables["rooms"]["Row"];
export type RoomTypeRow = Tables["room_types"]["Row"];
export type SeasonRow = Tables["seasons"]["Row"];
export type RoomTypeRateRow = Tables["room_type_rates"]["Row"];
export type MenuItemRow = Tables["menu_items"]["Row"];
export type MenuItemNameRow = Tables["menu_item_names"]["Row"];
export type MenuItemPriceRow = Tables["menu_item_prices"]["Row"];
export type ServiceRow = Tables["services"]["Row"];
export type ServiceNameRow = Tables["service_names"]["Row"];
export type ServicePriceRow = Tables["service_prices"]["Row"];
export type BookingRow = Tables["bookings"]["Row"];
export type BookingRoomRow = Tables["booking_rooms"]["Row"];
export type DailyEntryRow = Tables["daily_entries"]["Row"];

export type MetaRow = { key: string; value: string };

export type OutboxKind =
  | "entries.add"
  | "entry.updateQty"
  | "entry.remove";

export type OutboxRow = {
  id: string; // client-generated UUID
  kind: OutboxKind;
  payload: unknown;
  bookingId: string;
  createdAt: string;
  status: "pending" | "synced" | "error";
  attempts: number;
  lastError?: string;
};

/**
 * Local mirror of the data the admin portal needs offline. Reference tables are
 * read-only caches; bookings and daily_entries are also mirrored and become
 * writable through the outbox (Task 19). The browser Supabase client already
 * scopes reads to the current tenant via RLS, so everything here is one
 * tenant's data.
 */
export class OfflineDB extends Dexie {
  rooms!: Table<RoomRow, string>;
  room_types!: Table<RoomTypeRow, string>;
  seasons!: Table<SeasonRow, string>;
  room_type_rates!: Table<RoomTypeRateRow, string>;
  menu_items!: Table<MenuItemRow, string>;
  menu_item_names!: Table<MenuItemNameRow, string>;
  menu_item_prices!: Table<MenuItemPriceRow, string>;
  services!: Table<ServiceRow, string>;
  service_names!: Table<ServiceNameRow, string>;
  service_prices!: Table<ServicePriceRow, string>;
  bookings!: Table<BookingRow, string>;
  booking_rooms!: Table<BookingRoomRow, [string, string]>;
  daily_entries!: Table<DailyEntryRow, string>;
  meta!: Table<MetaRow, string>;
  outbox!: Table<OutboxRow, string>;

  constructor() {
    super("aangan-offline");
    this.version(1).stores({
      rooms: "id, tenant_id, room_type_id",
      room_types: "id, tenant_id",
      seasons: "id, tenant_id",
      room_type_rates: "id, tenant_id, room_type_id, season_id",
      menu_items: "id, tenant_id",
      menu_item_names: "id, menu_item_id",
      menu_item_prices: "id, menu_item_id, season_id",
      services: "id, tenant_id",
      service_names: "id, service_id",
      service_prices: "id, service_id, season_id",
      bookings: "id, tenant_id, check_in, check_out, status",
      booking_rooms: "[booking_id+room_id], booking_id, room_id",
      daily_entries: "id, booking_id, tenant_id, entry_date",
      meta: "key",
    });
    // v2: outbox for offline writes.
    this.version(2).stores({
      outbox: "id, status, createdAt, bookingId",
    });
  }
}

let _db: OfflineDB | null = null;

/** Lazily create the Dexie instance (only in the browser). */
export function getDb(): OfflineDB {
  if (typeof window === "undefined") {
    throw new Error("Offline DB is only available in the browser.");
  }
  if (!_db) _db = new OfflineDB();
  return _db;
}

import { getDb } from "./db";

/**
 * Typed reads from the local mirror. These work whether online or offline —
 * the UI can call them to render from cache and stay usable during outages.
 */

export async function localActiveRooms() {
  const rooms = await getDb().rooms.toArray();
  return rooms
    .filter((r) => r.is_active)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function localActiveRoomTypes() {
  const types = await getDb().room_types.toArray();
  return types
    .filter((t) => t.is_active)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function localSeasons() {
  const seasons = await getDb().seasons.toArray();
  return seasons.sort((a, b) => {
    if (a.is_default !== b.is_default) return a.is_default ? -1 : 1;
    return (a.start_date ?? "").localeCompare(b.start_date ?? "");
  });
}

export async function localRoomTypeRates() {
  return getDb().room_type_rates.toArray();
}

export async function localActiveMenuItems() {
  const items = await getDb().menu_items.toArray();
  return items
    .filter((i) => i.is_active)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function localActiveServices() {
  const items = await getDb().services.toArray();
  return items
    .filter((i) => i.is_active)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function localBookings() {
  const bookings = await getDb().bookings.toArray();
  return bookings.sort((a, b) => a.check_in.localeCompare(b.check_in));
}

export async function localBooking(id: string) {
  return getDb().bookings.get(id);
}

export async function localBookingRooms(bookingId: string) {
  return getDb().booking_rooms.where("booking_id").equals(bookingId).toArray();
}

export async function localDailyEntries(bookingId: string) {
  const entries = await getDb()
    .daily_entries.where("booking_id")
    .equals(bookingId)
    .toArray();
  return entries
    .filter((e) => e.is_active)
    .sort(
      (a, b) =>
        a.entry_date.localeCompare(b.entry_date) ||
        a.created_at.localeCompare(b.created_at)
    );
}

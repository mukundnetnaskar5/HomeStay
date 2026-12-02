"use server";

import { createClient } from "@/lib/supabase/server";
import { requireMembership } from "@/lib/server/auth";
import {
  fillMenuItem,
  fillService,
  fillBooking,
  type FillResult,
  type MenuFill,
  type ServiceFill,
} from "@/lib/ai/form-fill";

export async function fillMenuItemAction(
  text: string
): Promise<FillResult<MenuFill>> {
  try {
    await requireMembership();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (!text.trim()) return { ok: false, error: "Nothing to read." };
  return fillMenuItem(text);
}

export async function fillServiceAction(
  text: string
): Promise<FillResult<ServiceFill>> {
  try {
    await requireMembership();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (!text.trim()) return { ok: false, error: "Nothing to read." };
  return fillService(text);
}

export type BookingFillData = {
  guestName: string;
  guestPhone: string;
  guestCount: number | null;
  checkIn: string | null;
  checkOut: string | null;
  advance: number | null;
  roomIds: string[];
  unmatchedRooms: string[];
};

export async function fillBookingAction(
  text: string
): Promise<FillResult<BookingFillData>> {
  try {
    await requireMembership();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (!text.trim()) return { ok: false, error: "Nothing to read." };

  const today = new Date().toISOString().slice(0, 10);
  const res = await fillBooking(text, today);
  if (!res.ok) return res;

  const supabase = await createClient();
  const { data: rooms } = await supabase
    .from("rooms")
    .select("id, name")
    .eq("is_active", true);
  const roomList = rooms ?? [];

  const roomIds: string[] = [];
  const unmatchedRooms: string[] = [];
  for (const rn of res.data.roomNames) {
    const norm = rn.trim().toLowerCase();
    if (!norm) continue;
    const match =
      roomList.find((r) => r.name.toLowerCase() === norm) ??
      roomList.find(
        (r) =>
          r.name.toLowerCase().includes(norm) ||
          norm.includes(r.name.toLowerCase())
      );
    if (match && !roomIds.includes(match.id)) roomIds.push(match.id);
    else if (!match) unmatchedRooms.push(rn);
  }

  return {
    ok: true,
    data: {
      guestName: res.data.guestName,
      guestPhone: res.data.guestPhone,
      guestCount: res.data.guestCount,
      checkIn: res.data.checkIn,
      checkOut: res.data.checkOut,
      advance: res.data.advance,
      roomIds,
      unmatchedRooms,
    },
  };
}

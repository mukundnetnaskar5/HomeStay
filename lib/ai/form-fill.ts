import "server-only";
import { z } from "zod";
import { groqJson } from "./groq";

const DEV_DIGITS: Record<string, string> = {
  "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
  "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
};

function toNumberOrNull(v: unknown): number | null {
  if (v == null || v === "") return null;
  const s = String(v).replace(/[०-९]/g, (d) => DEV_DIGITS[d] ?? d);
  const m = s.match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

function isIsoDate(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

export type FillResult<T> = { ok: true; data: T } | { ok: false; error: string };

// ---------------------------------------------------------------- Menu item
export type MenuFill = {
  name: string;
  category: "breakfast" | "lunch" | "dinner" | "beverage" | "other";
  names: { en: string; hi: string; mr: string };
  price: number | null;
};

const MENU_CATS = ["breakfast", "lunch", "dinner", "beverage", "other"] as const;

const looseMenu = z.object({
  name: z.string().optional(),
  category: z.string().optional(),
  name_en: z.string().optional(),
  name_hi: z.string().optional(),
  name_mr: z.string().optional(),
  price: z.union([z.number(), z.string(), z.null()]).optional(),
});

export async function fillMenuItem(text: string): Promise<FillResult<MenuFill>> {
  const res = await groqJson(
    `You extract a homestay MENU ITEM from the owner's sentence (Marathi, Hindi or English).
Return JSON only: {"name": string, "category": string, "name_en": string, "name_hi": string, "name_mr": string, "price": number|null}.
- category is one of: breakfast, lunch, dinner, beverage, other. Infer it; default "other".
- Translate/transliterate the item name into English (name_en), Hindi in Devanagari (name_hi) and Marathi in Devanagari (name_mr).
- "name" is the best single display name.
- "price" is the amount mentioned (digits may be Devanagari) or null.`,
    text
  );
  if (!res.ok) return res;

  const parsed = looseMenu.safeParse(res.data);
  if (!parsed.success) return { ok: false, error: "Could not understand that." };
  const d = parsed.data;
  const category = (MENU_CATS as readonly string[]).includes(d.category ?? "")
    ? (d.category as MenuFill["category"])
    : "other";

  return {
    ok: true,
    data: {
      name: (d.name || d.name_en || "").trim(),
      category,
      names: {
        en: (d.name_en ?? "").trim(),
        hi: (d.name_hi ?? "").trim(),
        mr: (d.name_mr ?? "").trim(),
      },
      price: toNumberOrNull(d.price),
    },
  };
}

// ------------------------------------------------------------------ Service
export type ServiceFill = {
  name: string;
  unit: "per_person" | "per_item" | "flat";
  names: { en: string; hi: string; mr: string };
  price: number | null;
};

const UNITS = ["per_person", "per_item", "flat"] as const;

const looseService = z.object({
  name: z.string().optional(),
  unit: z.string().optional(),
  name_en: z.string().optional(),
  name_hi: z.string().optional(),
  name_mr: z.string().optional(),
  price: z.union([z.number(), z.string(), z.null()]).optional(),
});

export async function fillService(text: string): Promise<FillResult<ServiceFill>> {
  const res = await groqJson(
    `You extract a homestay extra SERVICE from the owner's sentence (Marathi, Hindi or English).
Return JSON only: {"name": string, "unit": string, "name_en": string, "name_hi": string, "name_mr": string, "price": number|null}.
- unit is one of: per_person, per_item, flat. Infer it; default "per_item".
- Translate/transliterate the service name into English (name_en), Hindi in Devanagari (name_hi) and Marathi in Devanagari (name_mr).
- "name" is the best single display name.
- "price" is the amount mentioned (digits may be Devanagari) or null.`,
    text
  );
  if (!res.ok) return res;

  const parsed = looseService.safeParse(res.data);
  if (!parsed.success) return { ok: false, error: "Could not understand that." };
  const d = parsed.data;
  const unit = (UNITS as readonly string[]).includes(d.unit ?? "")
    ? (d.unit as ServiceFill["unit"])
    : "per_item";

  return {
    ok: true,
    data: {
      name: (d.name || d.name_en || "").trim(),
      unit,
      names: {
        en: (d.name_en ?? "").trim(),
        hi: (d.name_hi ?? "").trim(),
        mr: (d.name_mr ?? "").trim(),
      },
      price: toNumberOrNull(d.price),
    },
  };
}

// ------------------------------------------------------------------ Booking
export type BookingFill = {
  guestName: string;
  guestPhone: string;
  guestCount: number | null;
  checkIn: string | null;
  checkOut: string | null;
  advance: number | null;
  roomNames: string[];
};

const looseBooking = z.object({
  guestName: z.string().optional(),
  guestPhone: z.string().optional(),
  guestCount: z.union([z.number(), z.string(), z.null()]).optional(),
  checkIn: z.string().optional(),
  checkOut: z.string().optional(),
  advance: z.union([z.number(), z.string(), z.null()]).optional(),
  roomNames: z.array(z.string()).optional(),
});

export async function fillBooking(
  text: string,
  today: string
): Promise<FillResult<BookingFill>> {
  const res = await groqJson(
    `You extract a homestay BOOKING from the owner's sentence (Marathi, Hindi or English).
Today is ${today}. Return JSON only:
{"guestName": string, "guestPhone": string, "guestCount": number, "checkIn": "YYYY-MM-DD", "checkOut": "YYYY-MM-DD", "advance": number|null, "roomNames": string[]}.
- Resolve relative dates (today, tomorrow, "3 nights", आज, उद्या, कल) against today.
- guestCount is an integer (default 1). guestPhone is digits only or "".
- advance is the amount paid in advance or null.
- roomNames lists any room names/numbers mentioned (e.g. ["101","Garden View"]), else [].
- Digits may be Devanagari.`,
    text
  );
  if (!res.ok) return res;

  const parsed = looseBooking.safeParse(res.data);
  if (!parsed.success) return { ok: false, error: "Could not understand that." };
  const d = parsed.data;
  const count = toNumberOrNull(d.guestCount);

  return {
    ok: true,
    data: {
      guestName: (d.guestName ?? "").trim(),
      guestPhone: (d.guestPhone ?? "").replace(/[^0-9+]/g, ""),
      guestCount: count && count >= 1 ? Math.floor(count) : null,
      checkIn: isIsoDate(d.checkIn) ? d.checkIn : null,
      checkOut: isIsoDate(d.checkOut) ? d.checkOut : null,
      advance: toNumberOrNull(d.advance),
      roomNames: Array.isArray(d.roomNames) ? d.roomNames : [],
    },
  };
}

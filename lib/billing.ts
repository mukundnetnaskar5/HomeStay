/**
 * Pure bill computation. Combines seasonal room charges (via the pricing
 * module) with logged meal/service entries, then applies discount, tax and the
 * advance to produce the itemized bill and final balance.
 *
 * No DB or framework dependencies, so it is fully unit-testable and is the
 * single source of truth for checkout totals (used by the finalize action).
 */
import {
  computeRoomCharge,
  type PricingSeason,
  type NightlyRate,
} from "./pricing";

export type BillRoomInput = {
  roomTypeId: string;
  roomName: string;
  roomTypeName?: string | null;
};

export type BillEntryInput = {
  kind: "menu" | "service";
  description: string;
  quantity: number;
  unitPrice: number;
};

export type BillLine = {
  type: "room" | "menu" | "service";
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
};

export type BillComputation = {
  lines: BillLine[];
  nights: number;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  advance: number;
  balance: number;
  warnings: string[];
};

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function computeBill(input: {
  checkIn: string;
  checkOut: string;
  rooms: BillRoomInput[];
  entries: BillEntryInput[];
  seasons: PricingSeason[];
  rates: NightlyRate[];
  discount?: number;
  tax?: number;
  advance?: number;
}): BillComputation {
  const discount = Math.max(0, input.discount ?? 0);
  const tax = Math.max(0, input.tax ?? 0);
  const advance = Math.max(0, input.advance ?? 0);

  const lines: BillLine[] = [];
  const warnings: string[] = [];

  // Room charges (seasonal, per assigned room).
  let nights = 0;
  for (const room of input.rooms) {
    const charge = computeRoomCharge(
      input.checkIn,
      input.checkOut,
      room.roomTypeId,
      input.seasons,
      input.rates
    );
    nights = charge.nights;
    for (const w of charge.warnings) warnings.push(w);

    const label = room.roomTypeName
      ? `${room.roomName} (${room.roomTypeName})`
      : room.roomName;
    lines.push({
      type: "room",
      description: `${label} — ${charge.nights} night${charge.nights === 1 ? "" : "s"}`,
      quantity: charge.nights,
      unitPrice: charge.nights > 0 ? round2(charge.total / charge.nights) : 0,
      amount: round2(charge.total),
    });
  }

  // Meal / service entries.
  for (const e of input.entries) {
    lines.push({
      type: e.kind,
      description: e.description,
      quantity: e.quantity,
      unitPrice: e.unitPrice,
      amount: round2(e.quantity * e.unitPrice),
    });
  }

  const subtotal = round2(lines.reduce((sum, l) => sum + l.amount, 0));
  const total = round2(subtotal - discount + tax);
  const balance = round2(total - advance);

  return {
    lines,
    nights,
    subtotal,
    discount,
    tax,
    total,
    advance,
    balance,
    warnings,
  };
}

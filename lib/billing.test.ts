import { describe, it, expect } from "vitest";
import { computeBill } from "./billing";
import type { PricingSeason, NightlyRate } from "./pricing";

const base: PricingSeason = {
  id: "base",
  name: "Base",
  startDate: null,
  endDate: null,
  isDefault: true,
};
const peak: PricingSeason = {
  id: "peak",
  name: "Peak",
  startDate: "2026-12-20",
  endDate: "2026-12-31",
  isDefault: false,
};

const rates: NightlyRate[] = [
  { roomTypeId: "deluxe", seasonId: "base", nightlyRate: 2000 },
  { roomTypeId: "deluxe", seasonId: "peak", nightlyRate: 3500 },
];

describe("computeBill", () => {
  it("sums room nights, meals and services, then applies discount/tax/advance", () => {
    const bill = computeBill({
      checkIn: "2026-03-10",
      checkOut: "2026-03-12", // 2 base nights @ 2000 = 4000
      rooms: [
        { roomTypeId: "deluxe", roomName: "101", roomTypeName: "Deluxe" },
      ],
      entries: [
        { kind: "menu", description: "Dal Bati", quantity: 2, unitPrice: 180 }, // 360
        { kind: "service", description: "Laundry", quantity: 1, unitPrice: 50 }, // 50
      ],
      seasons: [base, peak],
      rates,
      discount: 200,
      tax: 0,
      advance: 1000,
    });

    expect(bill.nights).toBe(2);
    expect(bill.subtotal).toBe(4410); // 4000 + 360 + 50
    expect(bill.total).toBe(4210); // - 200 discount
    expect(bill.balance).toBe(3210); // - 1000 advance
    expect(bill.lines).toHaveLength(3);
    expect(bill.lines[0]).toMatchObject({ type: "room", amount: 4000 });
    expect(bill.warnings).toHaveLength(0);
  });

  it("charges each assigned room and handles a season boundary", () => {
    const bill = computeBill({
      checkIn: "2026-12-19", // base 2000
      checkOut: "2026-12-21", // + peak 3500 => 5500 per room
      rooms: [
        { roomTypeId: "deluxe", roomName: "101" },
        { roomTypeId: "deluxe", roomName: "102" },
      ],
      entries: [],
      seasons: [base, peak],
      rates,
    });

    expect(bill.subtotal).toBe(11000); // 5500 x 2 rooms
    expect(bill.total).toBe(11000);
    expect(bill.balance).toBe(11000);
    expect(bill.lines).toHaveLength(2);
  });

  it("flags a warning and charges 0 when a room has no rate", () => {
    const bill = computeBill({
      checkIn: "2026-03-10",
      checkOut: "2026-03-11",
      rooms: [{ roomTypeId: "suite", roomName: "201" }],
      entries: [],
      seasons: [base],
      rates, // no suite rate
    });

    expect(bill.subtotal).toBe(0);
    expect(bill.warnings.length).toBeGreaterThan(0);
  });

  it("adds tax and never lets negatives flip the inputs", () => {
    const bill = computeBill({
      checkIn: "2026-03-10",
      checkOut: "2026-03-11", // 2000
      rooms: [{ roomTypeId: "deluxe", roomName: "101" }],
      entries: [],
      seasons: [base],
      rates,
      discount: -50, // clamped to 0
      tax: 100,
      advance: -10, // clamped to 0
    });

    expect(bill.discount).toBe(0);
    expect(bill.advance).toBe(0);
    expect(bill.total).toBe(2100);
    expect(bill.balance).toBe(2100);
  });
});

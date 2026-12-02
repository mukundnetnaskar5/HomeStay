import { describe, it, expect } from "vitest";
import {
  resolveSeasonForDate,
  resolveNightlyRate,
  eachNight,
  computeRoomCharge,
  type PricingSeason,
  type NightlyRate,
} from "./pricing";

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
const monsoon: PricingSeason = {
  id: "monsoon",
  name: "Monsoon",
  startDate: "2026-06-01",
  endDate: "2026-09-30",
  isDefault: false,
};

describe("resolveSeasonForDate", () => {
  it("matches a single dated season", () => {
    const r = resolveSeasonForDate("2026-12-25", [base, peak, monsoon]);
    expect(r.seasonId).toBe("peak");
    expect(r.warning).toBeNull();
  });

  it("includes the season boundaries (inclusive)", () => {
    expect(resolveSeasonForDate("2026-12-20", [base, peak]).seasonId).toBe("peak");
    expect(resolveSeasonForDate("2026-12-31", [base, peak]).seasonId).toBe("peak");
  });

  it("falls back to the default season with no warning for ordinary dates", () => {
    const r = resolveSeasonForDate("2026-03-15", [base, peak, monsoon]);
    expect(r.seasonId).toBe("base");
    expect(r.warning).toBeNull();
  });

  it("warns and uses default when seasons overlap", () => {
    const overlap: PricingSeason = {
      id: "overlap",
      name: "Overlap",
      startDate: "2026-12-25",
      endDate: "2027-01-05",
      isDefault: false,
    };
    const r = resolveSeasonForDate("2026-12-25", [base, peak, overlap]);
    expect(r.seasonId).toBe("base");
    expect(r.warning).toMatch(/overlapping/i);
  });

  it("returns null with a warning when nothing matches and there is no default", () => {
    const r = resolveSeasonForDate("2026-03-15", [peak, monsoon]);
    expect(r.seasonId).toBeNull();
    expect(r.warning).toMatch(/no season/i);
  });
});

describe("resolveNightlyRate", () => {
  const rates: NightlyRate[] = [
    { roomTypeId: "deluxe", seasonId: "base", nightlyRate: 2000 },
    { roomTypeId: "deluxe", seasonId: "peak", nightlyRate: 3500 },
  ];

  it("returns the seasonal rate", () => {
    expect(
      resolveNightlyRate("2026-12-25", "deluxe", [base, peak], rates).rate
    ).toBe(3500);
    expect(
      resolveNightlyRate("2026-03-15", "deluxe", [base, peak], rates).rate
    ).toBe(2000);
  });

  it("warns when a rate is missing for the resolved season", () => {
    const r = resolveNightlyRate("2026-12-25", "suite", [base, peak], rates);
    expect(r.rate).toBeNull();
    expect(r.warning).toMatch(/no nightly rate/i);
  });
});

describe("eachNight", () => {
  it("lists nights excluding the checkout day", () => {
    expect(eachNight("2026-12-24", "2026-12-27")).toEqual([
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
    ]);
  });

  it("handles month boundaries", () => {
    expect(eachNight("2026-01-31", "2026-02-02")).toEqual([
      "2026-01-31",
      "2026-02-01",
    ]);
  });

  it("returns empty for invalid or zero-length ranges", () => {
    expect(eachNight("2026-05-10", "2026-05-10")).toEqual([]);
    expect(eachNight("2026-05-10", "2026-05-09")).toEqual([]);
  });
});

describe("computeRoomCharge", () => {
  const rates: NightlyRate[] = [
    { roomTypeId: "deluxe", seasonId: "base", nightlyRate: 2000 },
    { roomTypeId: "deluxe", seasonId: "peak", nightlyRate: 3500 },
  ];

  it("sums seasonal rates across a stay spanning two seasons", () => {
    // 2026-12-19 (base) + 2026-12-20 (peak) + 2026-12-21 (peak) = 2000+3500+3500
    const r = computeRoomCharge(
      "2026-12-19",
      "2026-12-22",
      "deluxe",
      [base, peak],
      rates
    );
    expect(r.nights).toBe(3);
    expect(r.total).toBe(9000);
    expect(r.warnings).toHaveLength(0);
  });

  it("collects warnings and charges 0 for nights with no rate", () => {
    const r = computeRoomCharge(
      "2026-12-24",
      "2026-12-26",
      "suite",
      [base, peak],
      rates
    );
    expect(r.total).toBe(0);
    expect(r.warnings.length).toBeGreaterThan(0);
  });
});

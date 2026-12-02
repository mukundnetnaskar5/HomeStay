/**
 * Pure price-resolution logic. No database or framework dependencies, so it is
 * fully unit-testable and reusable by both the pricing UI and the checkout
 * billing (Task 10).
 *
 * Dates are ISO `YYYY-MM-DD` strings. String comparison is valid for this
 * format, and all date math is done in UTC to avoid timezone drift.
 */

export type PricingSeason = {
  id: string;
  name: string;
  startDate: string | null; // null for the default/base season
  endDate: string | null;
  isDefault: boolean;
};

export type NightlyRate = {
  roomTypeId: string;
  seasonId: string;
  nightlyRate: number;
};

export type SeasonResolution = {
  seasonId: string | null;
  seasonName: string | null;
  warning: string | null;
};

export type RateResolution = {
  seasonId: string | null;
  seasonName: string | null;
  rate: number | null;
  warning: string | null;
};

export type RoomChargeLine = {
  date: string;
  seasonId: string | null;
  seasonName: string | null;
  rate: number | null;
};

export type RoomChargeResult = {
  nights: number;
  total: number;
  lines: RoomChargeLine[];
  warnings: string[];
};

/**
 * Resolve which season applies to a given date.
 * - Exactly one dated season contains the date -> that season.
 * - No dated season matches -> the default/base season (normal off-peak case).
 * - Multiple dated seasons match (overlap, a misconfiguration) -> default, with
 *   a warning.
 * - When no default exists and nothing matches (or overlaps), returns null and
 *   a warning so the caller can flag the gap.
 */
export function resolveSeasonForDate(
  date: string,
  seasons: PricingSeason[]
): SeasonResolution {
  const dated = seasons.filter(
    (s) => !s.isDefault && s.startDate && s.endDate
  );
  const matches = dated.filter(
    (s) => s.startDate! <= date && date <= s.endDate!
  );
  const def = seasons.find((s) => s.isDefault) ?? null;

  if (matches.length === 1) {
    return {
      seasonId: matches[0].id,
      seasonName: matches[0].name,
      warning: null,
    };
  }

  if (matches.length > 1) {
    const names = matches.map((m) => `"${m.name}"`).join(", ");
    if (def) {
      return {
        seasonId: def.id,
        seasonName: def.name,
        warning: `Overlapping seasons (${names}) on ${date}; applied the default season "${def.name}".`,
      };
    }
    return {
      seasonId: null,
      seasonName: null,
      warning: `Overlapping seasons (${names}) on ${date} and no default season is defined.`,
    };
  }

  // No dated season matches.
  if (def) {
    return { seasonId: def.id, seasonName: def.name, warning: null };
  }
  return {
    seasonId: null,
    seasonName: null,
    warning: `No season covers ${date} and no default season is defined.`,
  };
}

/** Resolve the nightly rate for a room type on a specific date. */
export function resolveNightlyRate(
  date: string,
  roomTypeId: string,
  seasons: PricingSeason[],
  rates: NightlyRate[]
): RateResolution {
  const season = resolveSeasonForDate(date, seasons);

  if (season.seasonId === null) {
    return {
      seasonId: null,
      seasonName: null,
      rate: null,
      warning: season.warning,
    };
  }

  const match = rates.find(
    (r) => r.roomTypeId === roomTypeId && r.seasonId === season.seasonId
  );

  if (!match) {
    return {
      seasonId: season.seasonId,
      seasonName: season.seasonName,
      rate: null,
      warning: `No nightly rate set for this room type in season "${season.seasonName}" (date ${date}).`,
    };
  }

  return {
    seasonId: season.seasonId,
    seasonName: season.seasonName,
    rate: match.nightlyRate,
    warning: season.warning,
  };
}

/** Return each chargeable night from check-in up to (but not including) check-out. */
export function eachNight(checkIn: string, checkOut: string): string[] {
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return [];

  const nights: string[] = [];
  const dayMs = 24 * 60 * 60 * 1000;
  for (let t = start; t < end; t += dayMs) {
    nights.push(new Date(t).toISOString().slice(0, 10));
  }
  return nights;
}

/**
 * Compute the room charge for a single room type across a stay.
 * Sums the seasonal nightly rate for each night and collects any warnings
 * (missing rates, overlaps, gaps). Nights with no resolvable rate contribute 0
 * and raise a warning so nothing is silently undercharged.
 */
export function computeRoomCharge(
  checkIn: string,
  checkOut: string,
  roomTypeId: string,
  seasons: PricingSeason[],
  rates: NightlyRate[]
): RoomChargeResult {
  const nights = eachNight(checkIn, checkOut);
  const lines: RoomChargeLine[] = [];
  const warnings: string[] = [];
  let total = 0;

  for (const date of nights) {
    const res = resolveNightlyRate(date, roomTypeId, seasons, rates);
    if (res.warning) warnings.push(res.warning);
    if (res.rate !== null) total += res.rate;
    lines.push({
      date,
      seasonId: res.seasonId,
      seasonName: res.seasonName,
      rate: res.rate,
    });
  }

  return { nights: nights.length, total, lines, warnings };
}

import { LOCALES } from "@/lib/locales";

/** Extract non-empty localized display names from form fields `name_<locale>`. */
export function parseLocaleNames(
  formData: FormData
): { locale: string; displayName: string }[] {
  const out: { locale: string; displayName: string }[] = [];
  for (const { code } of LOCALES) {
    const value = String(formData.get(`name_${code}`) ?? "").trim();
    if (value) out.push({ locale: code, displayName: value });
  }
  return out;
}

export type ParsedPrices =
  | {
      ok: true;
      priced: { seasonId: string; price: number }[];
      cleared: string[];
    }
  | { ok: false; error: string };

/**
 * Extract per-season prices from `price_<seasonId>` fields given the list of
 * season ids present in the form. Blank clears; a number sets. Invalid numbers
 * produce an error.
 */
export function parseSeasonPrices(
  formData: FormData,
  seasonIds: string[]
): ParsedPrices {
  const priced: { seasonId: string; price: number }[] = [];
  const cleared: string[] = [];

  for (const seasonId of seasonIds) {
    const raw = String(formData.get(`price_${seasonId}`) ?? "").trim();
    if (raw === "") {
      cleared.push(seasonId);
      continue;
    }
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0) {
      return { ok: false, error: "Prices must be zero or a positive number." };
    }
    priced.push({ seasonId, price: value });
  }

  return { ok: true, priced, cleared };
}

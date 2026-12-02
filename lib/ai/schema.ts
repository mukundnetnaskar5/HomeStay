/**
 * Pure schemas and validation for AI-parsed consumption entries.
 * No network or framework dependencies, so it is fully unit-testable.
 */
import { z } from "zod";

/** An item from the tenant's catalog that the model is allowed to match. */
export type TenantItem = {
  id: string;
  kind: "menu" | "service";
  /** Primary name plus any localized names, used only to help matching. */
  names: string[];
};

export type ParsedItem = {
  rawText: string;
  kind: "menu" | "service" | null;
  matchedId: string | null;
  quantity: number;
};

export type ParsedBatch = {
  entryDate: string | null;
  items: ParsedItem[];
};

export type ValidationResult =
  | { ok: true; batch: ParsedBatch }
  | { ok: false; error: string };

const rawItemSchema = z.object({
  rawText: z.string().default(""),
  kind: z.enum(["menu", "service"]).nullable().default(null),
  matchedId: z.string().nullable().default(null),
  quantity: z.coerce.number().default(1),
});

const rawBatchSchema = z.object({
  entryDate: z.string().nullable().default(null),
  items: z.array(rawItemSchema).default([]),
});

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function normalizeQuantity(q: number): number {
  if (!Number.isFinite(q) || q <= 0) return 1;
  return q;
}

/**
 * Parse and validate the model's raw JSON string. Crucially, this enforces
 * that any `matchedId` actually belongs to the tenant's catalog; anything else
 * is reset to null so an unknown item cannot be silently charged. The `kind`
 * is derived from which catalog the id belongs to.
 */
export function validateParseOutput(
  raw: string,
  menuIds: Set<string>,
  serviceIds: Set<string>
): ValidationResult {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: "AI returned invalid JSON." };
  }

  const parsed = rawBatchSchema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, error: "AI response did not match the expected shape." };
  }

  const items: ParsedItem[] = parsed.data.items.map((item) => {
    let matchedId = item.matchedId;
    let kind: "menu" | "service" | null = item.kind;

    if (matchedId && menuIds.has(matchedId)) {
      kind = "menu";
    } else if (matchedId && serviceIds.has(matchedId)) {
      kind = "service";
    } else {
      // Unknown or hallucinated id — never trust it.
      matchedId = null;
    }

    return {
      rawText: item.rawText,
      kind,
      matchedId,
      quantity: normalizeQuantity(item.quantity),
    };
  });

  const entryDate =
    parsed.data.entryDate && ISO_DATE.test(parsed.data.entryDate)
      ? parsed.data.entryDate
      : null;

  return { ok: true, batch: { entryDate, items } };
}

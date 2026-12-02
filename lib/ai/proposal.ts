/** Shape returned by /api/ai/parse-entry and consumed by the confirmation UI. */
export type EntryProposal = {
  rawText: string;
  kind: "menu" | "service" | null;
  matchedId: string | null;
  displayName: string;
  quantity: number;
  /** Seasonal price preview; null when unmatched or no rate is set. */
  unitPrice: number | null;
  matched: boolean;
};

export type ParseResponse =
  | { ok: true; entryDate: string; items: EntryProposal[] }
  | { ok: false; error: string };

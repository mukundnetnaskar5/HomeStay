/**
 * Pure prompt builder for entry parsing. Kept separate from the network call
 * so it can be unit-tested deterministically.
 */
import type { TenantItem } from "./schema";

export type PromptMessages = { system: string; user: string };

const SYSTEM = `You convert a homestay owner's spoken or typed sentence into structured consumption entries for a guest's bill.
The sentence may be in Marathi, Hindi, or English (or a mix).

Rules:
- Only use item ids from the provided CATALOG. Never invent an id.
- If you are not confident which catalog item is meant, set "matchedId" to null and "kind" to null, but still include the item with its "rawText" and quantity so a human can resolve it.
- "quantity" is a positive number; default to 1 if unspecified.
- "entryDate" is the date mentioned in the sentence as YYYY-MM-DD, or null if none is mentioned.
- Respond with a single JSON object ONLY, no prose, matching exactly:
{"entryDate": string|null, "items": [{"rawText": string, "kind": "menu"|"service"|null, "matchedId": string|null, "quantity": number}]}`;

export function buildParsePrompt(input: {
  text: string;
  items: TenantItem[];
  today?: string;
}): PromptMessages {
  const catalog = input.items
    .map(
      (i) => `- id=${i.id} | kind=${i.kind} | names: ${i.names.join(" / ")}`
    )
    .join("\n");

  const todayLine = input.today
    ? `Today's date is ${input.today}. Resolve relative dates (e.g. "today", "yesterday", "आज", "काल") against it.\n\n`
    : "";

  const user = `${todayLine}CATALOG:\n${catalog || "(empty)"}\n\nSENTENCE:\n${input.text}`;

  return { system: SYSTEM, user };
}

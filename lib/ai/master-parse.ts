/**
 * Pure helper to split a spoken master-data phrase into a name and an optional
 * price. Example: "Mutton Thali for 550" -> { name: "Mutton Thali", price: 550 }.
 * Handles Devanagari digits (e.g. "मटण थाळी ५५०").
 */

const DEV_DIGITS: Record<string, string> = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

const FILLER =
  /\b(for|at|price|cost|rupees?|rs|inr|each|per|का|की|के|रुपये|रुपया|रुपए)\b/gi;

function titleCaseAscii(s: string): string {
  return s
    .split(" ")
    .map((w) =>
      /^[a-z]/i.test(w) ? w.charAt(0).toUpperCase() + w.slice(1) : w
    )
    .join(" ");
}

export function parseMasterSpeech(text: string): {
  name: string;
  price: number | null;
} {
  const norm = text.replace(/[०-९]/g, (d) => DEV_DIGITS[d] ?? d);
  const match = norm.match(/(\d+(?:\.\d+)?)/);

  let price: number | null = null;
  let nameRaw = norm;
  if (match && match.index !== undefined) {
    price = Number(match[1]);
    const before = norm.slice(0, match.index).trim();
    const after = norm.slice(match.index + match[1].length).trim();
    nameRaw = before || after;
  }

  const name = titleCaseAscii(
    nameRaw
      .replace(FILLER, " ")
      .replace(/[-–:,.]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );

  return { name, price };
}

import { describe, it, expect } from "vitest";
import { validateParseOutput } from "./schema";

const menuIds = new Set(["m1", "m2"]);
const serviceIds = new Set(["s1"]);

describe("validateParseOutput", () => {
  it("keeps a valid matched menu id and derives kind", () => {
    const raw = JSON.stringify({
      entryDate: "2026-12-25",
      items: [{ rawText: "2 chai", kind: "menu", matchedId: "m1", quantity: 2 }],
    });
    const res = validateParseOutput(raw, menuIds, serviceIds);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.batch.entryDate).toBe("2026-12-25");
      expect(res.batch.items[0]).toMatchObject({
        matchedId: "m1",
        kind: "menu",
        quantity: 2,
      });
    }
  });

  it("derives service kind from the id even if the model said menu", () => {
    const raw = JSON.stringify({
      entryDate: null,
      items: [{ rawText: "laundry", kind: "menu", matchedId: "s1", quantity: 1 }],
    });
    const res = validateParseOutput(raw, menuIds, serviceIds);
    expect(res.ok && res.batch.items[0].kind).toBe("service");
  });

  it("nulls out a hallucinated id that is not in the catalog", () => {
    const raw = JSON.stringify({
      items: [{ rawText: "pizza", kind: "menu", matchedId: "zzz", quantity: 1 }],
    });
    const res = validateParseOutput(raw, menuIds, serviceIds);
    expect(res.ok && res.batch.items[0].matchedId).toBeNull();
  });

  it("defaults invalid quantities to 1", () => {
    const raw = JSON.stringify({
      items: [
        { rawText: "chai", matchedId: "m1", quantity: 0 },
        { rawText: "chai", matchedId: "m2", quantity: -3 },
      ],
    });
    const res = validateParseOutput(raw, menuIds, serviceIds);
    expect(res.ok && res.batch.items.map((i) => i.quantity)).toEqual([1, 1]);
  });

  it("rejects non-JSON", () => {
    expect(validateParseOutput("not json", menuIds, serviceIds).ok).toBe(false);
  });

  it("drops a malformed date to null", () => {
    const raw = JSON.stringify({
      entryDate: "25/12/2026",
      items: [],
    });
    const res = validateParseOutput(raw, menuIds, serviceIds);
    expect(res.ok && res.batch.entryDate).toBeNull();
  });
});

describe("validateParseOutput — matching safety edge cases", () => {
  it("handles a mixed batch: keeps valid, nulls the unknown", () => {
    const raw = JSON.stringify({
      items: [
        { rawText: "chai", kind: "menu", matchedId: "m1", quantity: 2 },
        { rawText: "pizza", kind: "menu", matchedId: "unknown", quantity: 1 },
      ],
    });
    const res = validateParseOutput(raw, menuIds, serviceIds);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.batch.items[0].matchedId).toBe("m1");
      expect(res.batch.items[1].matchedId).toBeNull();
    }
  });

  it("corrects kind when the model mislabels a menu id as service", () => {
    const raw = JSON.stringify({
      items: [{ rawText: "chai", kind: "service", matchedId: "m1", quantity: 1 }],
    });
    const res = validateParseOutput(raw, menuIds, serviceIds);
    expect(res.ok && res.batch.items[0].kind).toBe("menu");
  });

  it("preserves multilingual rawText for unmatched items", () => {
    const raw = JSON.stringify({
      items: [
        { rawText: "डाळ बाटी", kind: null, matchedId: null, quantity: 3 },
      ],
    });
    const res = validateParseOutput(raw, menuIds, serviceIds);
    expect(res.ok && res.batch.items[0].rawText).toBe("डाळ बाटी");
    expect(res.ok && res.batch.items[0].matchedId).toBeNull();
  });

  it("keeps duplicate matches as separate lines", () => {
    const raw = JSON.stringify({
      items: [
        { rawText: "chai", kind: "menu", matchedId: "m1", quantity: 1 },
        { rawText: "one more chai", kind: "menu", matchedId: "m1", quantity: 1 },
      ],
    });
    const res = validateParseOutput(raw, menuIds, serviceIds);
    expect(res.ok && res.batch.items).toHaveLength(2);
  });

  it("preserves a fractional quantity", () => {
    const raw = JSON.stringify({
      items: [{ rawText: "half plate", matchedId: "m1", quantity: 1.5 }],
    });
    const res = validateParseOutput(raw, menuIds, serviceIds);
    expect(res.ok && res.batch.items[0].quantity).toBe(1.5);
  });

  it("never trusts an id outside the catalog even with a confident kind", () => {
    const raw = JSON.stringify({
      items: [
        { rawText: "whatever", kind: "service", matchedId: "m1", quantity: 1 },
        { rawText: "ghost", kind: "service", matchedId: "s-not-real", quantity: 1 },
      ],
    });
    const res = validateParseOutput(raw, menuIds, serviceIds);
    if (res.ok) {
      // m1 is a menu id -> corrected to menu, kept
      expect(res.batch.items[0].matchedId).toBe("m1");
      expect(res.batch.items[0].kind).toBe("menu");
      // bogus service id -> nulled
      expect(res.batch.items[1].matchedId).toBeNull();
    }
  });
});

import { describe, it, expect } from "vitest";
import { parseMasterSpeech } from "./master-parse";

describe("parseMasterSpeech", () => {
  it("splits an English name and price", () => {
    expect(parseMasterSpeech("Mutton Thali for 550")).toEqual({
      name: "Mutton Thali",
      price: 550,
    });
  });

  it("handles 'rupees' and extra words", () => {
    expect(parseMasterSpeech("masala chai 20 rupees")).toEqual({
      name: "Masala Chai",
      price: 20,
    });
  });

  it("handles Devanagari digits", () => {
    expect(parseMasterSpeech("मटण थाळी ५५०")).toEqual({
      name: "मटण थाळी",
      price: 550,
    });
  });

  it("returns null price when none is spoken", () => {
    expect(parseMasterSpeech("Paneer Tikka")).toEqual({
      name: "Paneer Tikka",
      price: null,
    });
  });

  it("recovers the name when the number comes first", () => {
    const r = parseMasterSpeech("550 mutton thali");
    expect(r.price).toBe(550);
    expect(r.name).toBe("Mutton Thali");
  });
});

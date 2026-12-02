import { describe, it, expect } from "vitest";
import { buildParsePrompt } from "./prompt";
import type { TenantItem } from "./schema";

const items: TenantItem[] = [
  { id: "m1", kind: "menu", names: ["Masala Chai", "मसाला चाय"] },
  { id: "s1", kind: "service", names: ["Laundry", "कपडे धुणे"] },
];

describe("buildParsePrompt", () => {
  it("lists every catalog id, kind and names", () => {
    const { user } = buildParsePrompt({ text: "2 chai", items });
    expect(user).toContain("id=m1");
    expect(user).toContain("kind=menu");
    expect(user).toContain("Masala Chai");
    expect(user).toContain("मसाला चाय");
    expect(user).toContain("id=s1");
  });

  it("includes the sentence", () => {
    const { user } = buildParsePrompt({ text: "room 2 la 2 chai", items });
    expect(user).toContain("room 2 la 2 chai");
  });

  it("adds a today line only when provided", () => {
    expect(buildParsePrompt({ text: "x", items }).user).not.toContain(
      "Today's date"
    );
    expect(
      buildParsePrompt({ text: "x", items, today: "2026-11-25" }).user
    ).toContain("2026-11-25");
  });

  it("always instructs JSON-only output", () => {
    expect(buildParsePrompt({ text: "x", items }).system).toMatch(
      /JSON/i
    );
  });
});

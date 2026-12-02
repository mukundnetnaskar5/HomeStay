import { describe, it, expect } from "vitest";
import { normalizeEntryRow, isStale, resolution } from "./sync-resolve";

describe("normalizeEntryRow", () => {
  const raw = {
    id: "client-uuid-1",
    tenant_id: "SPOOFED",
    booking_id: "bk1",
    entry_date: "2026-12-10",
    kind: "service",
    ref_id: "svc1",
    description: "Laundry",
    quantity: "2",
    unit_price: "50",
    source: "voice",
  };

  it("preserves the client id (idempotency key)", () => {
    expect(normalizeEntryRow(raw, "tenant1", "user1").id).toBe("client-uuid-1");
  });

  it("forces tenant and author from context, ignoring client values", () => {
    const out = normalizeEntryRow(raw, "tenant1", "user1");
    expect(out.tenant_id).toBe("tenant1");
    expect(out.created_by).toBe("user1");
  });

  it("coerces numbers and keeps valid enums", () => {
    const out = normalizeEntryRow(raw, "t", null);
    expect(out.quantity).toBe(2);
    expect(out.unit_price).toBe(50);
    expect(out.kind).toBe("service");
    expect(out.source).toBe("voice");
  });

  it("defaults unknown kind/source safely", () => {
    const out = normalizeEntryRow(
      { ...raw, kind: "weird", source: "hacker" },
      "t",
      null
    );
    expect(out.kind).toBe("menu");
    expect(out.source).toBe("manual");
  });

  it("is deterministic for the same input (safe to replay)", () => {
    const a = normalizeEntryRow(raw, "t", "u");
    const b = normalizeEntryRow(raw, "t", "u");
    expect(a).toEqual(b);
  });
});

describe("isStale / resolution (last-write-wins)", () => {
  it("marks the op stale when the server row is newer", () => {
    expect(isStale("2026-12-10T12:00:00Z", "2026-12-10T10:00:00Z")).toBe(true);
    expect(resolution("2026-12-10T12:00:00Z", "2026-12-10T10:00:00Z")).toBe(
      "discarded_stale"
    );
  });

  it("applies the op when it is newer than or equal to the server row", () => {
    expect(isStale("2026-12-10T10:00:00Z", "2026-12-10T12:00:00Z")).toBe(false);
    expect(resolution("2026-12-10T10:00:00Z", "2026-12-10T12:00:00Z")).toBe(
      "applied"
    );
  });

  it("does not treat equal timestamps as stale", () => {
    expect(isStale("2026-12-10T10:00:00Z", "2026-12-10T10:00:00Z")).toBe(false);
  });

  it("falls back to applied on unparseable timestamps", () => {
    expect(isStale("not-a-date", "2026-12-10T10:00:00Z")).toBe(false);
  });
});

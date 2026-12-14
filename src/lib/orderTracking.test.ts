import { describe, expect, it } from "vitest";
import { isDeliveryOverdue, normalizeEmail, normalizeOrderNumber, orderDeliveryWindow } from "./orderTracking";

describe("order lookup input", () => {
  it("accepts 1009, #1009 and padded #1009", () => {
    for (const raw of ["1009", "#1009", " #1009 "]) expect(normalizeOrderNumber(raw)).toBe("1009");
  });
  it("ignores case and surrounding spaces in the e-mail", () => {
    expect(normalizeEmail("  Jan.Jansen@Example.COM ")).toBe("jan.jansen@example.com");
  });
});

describe("overdue delivery", () => {
  // Besteld vrijdag 13 nov 2026: + 14 werkdagen = donderdag 3 dec 2026.
  const created = "2026-11-13T10:00:00Z";
  it("ends 14 workdays after the order date", () => {
    expect(orderDeliveryWindow(created).to.toISOString().slice(0, 10)).toBe("2026-12-03");
  });
  it("is not overdue on the end date itself", () => {
    expect(isDeliveryOverdue(created, false, new Date("2026-12-03T20:00:00Z"))).toBe(false);
  });
  it("is overdue the day after the end date when not delivered", () => {
    expect(isDeliveryOverdue(created, false, new Date("2026-12-04T08:00:00Z"))).toBe(true);
  });
  it("is never overdue once delivered", () => {
    expect(isDeliveryOverdue(created, true, new Date("2026-12-14T08:00:00Z"))).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { safeNext } from "./safeNext";

describe("safeNext", () => {
  it("laat eigen paden door", () => {
    expect(safeNext("/admin/dashboard")).toBe("/admin/dashboard");
    expect(safeNext("/admin/dashboard?tab=ads#x")).toBe("/admin/dashboard?tab=ads#x");
  });
  it("valt terug op / bij leeg", () => {
    expect(safeNext(null)).toBe("/");
    expect(safeNext("")).toBe("/");
  });
  it.each([
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "/%09/evil.com",
    "/%2F/evil.com",
    "/\t/evil.com",
    "javascript:alert(1)",
    "evil.com",
    "/%E0%A4%A",
  ])("weigert %s", (raw) => {
    expect(safeNext(raw)).toBe("/");
  });
});

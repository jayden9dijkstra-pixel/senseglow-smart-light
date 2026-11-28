import { describe, it, expect } from "vitest";
import { productQuestions, boxContents, supportsUsbCharging } from "./productQuestions";

const ids = (html: string) => productQuestions(html).map((q) => q.id);
describe("uitsluitend brongebonden productvragen", () => {
  it("laat montage, laden en daglicht weg zonder bewijs", () => {
    expect(ids("<p>Warm licht voor de gang.</p>")).toEqual(["delivery", "damage", "returns"]);
  });
  it("neemt montage en USB-C uit Shopify over, zonder daglicht te verzinnen", () => {
    const html = "<ul><li>Bevestiging: magneet + plakstrip (inbegrepen)</li><li>Voeding: USB-C (kabel inbegrepen)</li></ul>";
    expect(ids(html)).toEqual(["mounting", "charging", "delivery", "damage", "returns"]);
    expect(boxContents(html)).toHaveLength(2);
    expect(supportsUsbCharging(html)).toBe(true);
  });
  it("solar bewijst daglicht en zonne-energie, maar geen USB-C of meegeleverde schroeven", () => {
    const html = "<p>Geen elektricien. Geen kabel. Twee schroeven en je bent klaar.</p><p>Overdag laadt hij zichzelf op via zonnepaneel.</p><ul><li>Automatisch aan bij schemering, uit bij daglicht</li><li>Batterij: ingebouwd, oplaadbaar via zon</li></ul>";
    expect(ids(html)).toEqual(["mounting", "charging", "daylight", "delivery", "damage", "returns"]);
    expect(supportsUsbCharging(html)).toBe(false);
    expect(boxContents(html)).toEqual([]);
  });
  it("geen inhoud aannemen voor zelfklevende Wall Lamp zonder vermelding van accessoires", () => {
    expect(boxContents("<li>Montage: zelfklevend (geen boren)</li><li>Voeding: USB-C oplaadbaar (per lamp)</li>")).toEqual([]);
  });
  it("gebruikt de Amsterdamse werkdagen voor bezorging", () => {
    const delivery = productQuestions("", new Date("2026-11-28T22:21:00Z")).find((q) => q.id === "delivery");
    expect(delivery?.answer).toContain("di 8 dec – do 17 dec");
  });
});
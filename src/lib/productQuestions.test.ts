import { describe, it, expect } from "vitest";
import { productQuestions, productFaqSchema, boxContents, supportsUsbCharging } from "./productQuestions";
import { RETURN_POLICY_TEXT } from "./purchaseTrust";

const ids = (html: string) => productQuestions(html).map((q) => q.id);
describe("uitsluitend brongebonden productvragen", () => {
  it("laat montage, laden en daglicht weg zonder bewijs", () => {
    expect(ids("<p>Warm licht voor de gang.</p>")).toEqual(["delivery", "damage", "returns"]);
  });
  it("neemt montage en USB-C uit Shopify over, zonder daglicht te verzinnen", () => {
    const html = "<ul><li>Bevestiging: magneet + plakstrip (inbegrepen)</li><li>Voeding: USB-C (kabel inbegrepen)</li></ul>";
    expect(ids(html)).toEqual(["mounting", "drilling", "charging", "batteries", "delivery", "damage", "returns"]);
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
  it("herstelt drie brongebonden vragen zonder dubbele ids of vragen", () => {
    const html = "<li>Bevestiging: magneet + plakstrip (inbegrepen)</li><li>USB-C oplaadbaar — geen losse batterijen nodig</li><li>Bewegingssensor tot 5 meter</li><li>3 lichtmodi: aan bij beweging / altijd aan / altijd uit</li>";
    const qs = productQuestions(html);
    expect(qs.map((q) => q.id)).toEqual(["mounting", "drilling", "charging", "activation", "batteries", "delivery", "damage", "returns"]);
    expect(new Set(qs.map((q) => q.question)).size).toBe(8);
  });
  it("geeft het schema exact dezelfde geordende antwoorden als de FAQ", () => {
    const qs = productQuestions("<li>Bevestiging: magneet + plakstrip (inbegrepen)</li>");
    expect(productFaqSchema(qs).mainEntity.map((q) => [q.name, q.acceptedAnswer.text])).toEqual(qs.map((q) => [q.question, q.answer]));
    expect(qs.find((q) => q.id === "returns")?.answer).toBe(RETURN_POLICY_TEXT);
  });
  it("laat een USB-C-batterijvraag bij solar weg, maar bewaart de onderbouwde aan/uit-vraag", () => {
    const html = "<p>Overdag laadt hij via zonnepaneel. 's Avonds gaat hij aan bij beweging — en uit als er niemand is.</p>";
    expect(ids(html)).toEqual(["charging", "activation", "delivery", "damage", "returns"]);
  });
});
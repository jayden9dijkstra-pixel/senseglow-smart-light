/**
 * Tests voor scripts/import-reviews.ts.
 * De fixture in ./fixtures is FICTIEVE TESTDATA (titel TESTDATA, e-mail @example.com)
 * en mag nooit in src/data/reviews.ts terechtkomen.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";
import {
  convertJudgeMeCsv,
  looksLikeTestData,
  parseCsv,
  parseReviewDate,
  replaceReviewsArray,
  shortName,
} from "../import-reviews";
import { REVIEWS } from "../../src/data/reviews";

const FIXTURE = resolve(__dirname, "fixtures/judgeme-export.TESTDATA.csv");
const fixture = readFileSync(FIXTURE, "utf8");
const today = new Date("2026-12-01T12:00:00Z");
const HEADER = "title,body,rating,review_date,source,curated,reviewer_name,reviewer_email,product_id,product_handle,picture_urls";
const row = (over: Partial<Record<string, string>> = {}) => {
  const v = {
    title: "TESTDATA", body: "Fictieve testtekst", rating: "5", review_date: "20/11/2026", source: "email", curated: "ok",
    reviewer_name: "Testpersoon Een", reviewer_email: "t@example.com", product_id: "1", product_handle: "senseglow_wave", picture_urls: "",
    ...over,
  };
  return HEADER.split(",").map((k) => v[k as keyof typeof v]).join(",");
};
const csv = (...rows: string[]) => [HEADER, ...rows].join("\n");

describe("CSV lezen", () => {
  it("leest aanhalingstekens, komma's en regeleinden binnen een veld, met het startregelnummer", () => {
    const rows = parseCsv('a,b\n"x, ""y""\nz",2\n3,4\n');
    expect(rows).toEqual([
      { line: 1, cells: ["a", "b"] },
      { line: 2, cells: ['x, "y"\nz', "2"] },
      { line: 4, cells: ["3", "4"] },
    ]);
  });
  it("negeert een BOM (Excel) aan het begin", () => {
    expect(parseCsv(`${String.fromCharCode(0xfeff)}body\nx`)[0].cells).toEqual(["body"]);
  });
  it("weigert een niet-gesloten aanhalingsteken", () => {
    expect(() => parseCsv('a\n"open')).toThrow();
  });
});

describe("hulpfuncties", () => {
  it("kort de naam in tot voornaam + eerste letter achternaam", () => {
    expect(shortName("Testpersoon van Twee")).toBe("Testpersoon T.");
    expect(shortName("  Testpersoon  ")).toBe("Testpersoon");
    expect(shortName("Testpersoon T.")).toBe("Testpersoon T.");
  });
  it("accepteert dd/mm/yyyy en yyyy-mm-dd, weigert onmogelijke datums", () => {
    expect(parseReviewDate("12/11/2026")).toBe("2026-11-12");
    expect(parseReviewDate("2026-11-25 14:03:00 UTC")).toBe("2026-11-25");
    expect(parseReviewDate("31/02/2026")).toBeNull();
    expect(parseReviewDate("vorige week")).toBeNull();
  });
});

describe("Judge.me-export omzetten (fictieve testdata)", () => {
  const result = convertJudgeMeCsv(fixture, { today });

  it("neemt alleen gepubliceerde, geverifieerde reviews van actieve producten over", () => {
    expect(result.errors).toEqual([]);
    expect(result.reviews.map((r) => r.product)).toEqual([
      "senseglow_ambient_motion_bar",
      "senseglow_wall_lamp",
      "senseglow_solar_lantern",
    ]);
    expect(result.skipped.map((s) => s.line)).toEqual([5, 6, 7, 8, 9]);
    expect(result.skipped.find((s) => s.line === 7)?.reason).toMatch(/geen geverifieerde aankoop/);
    expect(result.skipped.find((s) => s.line === 8)?.reason).toMatch(/geen actief product/);
    expect(result.skipped.find((s) => s.line === 9)?.reason).toMatch(/archived/);
  });

  it("laat de reviewtekst ongewijzigd en vult het bestaande type", () => {
    expect(result.reviews[1]).toEqual({
      name: "Testpersoon T.",
      product: "senseglow_wall_lamp",
      date: "2026-11-20",
      stars: 4,
      text: 'Fictieve testtekst met komma, "aanhalingstekens"\r\nen een tweede regel.',
      label: "Geverifieerde aankoop",
    });
    expect(result.reviews[2]).toMatchObject({ name: "Testpersoon", date: "2026-11-25", stars: 3 });
  });

  it("neemt nooit e-mail, IP of locatie over en foto's alleen met --photos", () => {
    const json = JSON.stringify(result.reviews);
    expect(json).not.toMatch(/@example\.com|192\.0\.2\.1|Testdorp/);
    expect(result.reviews[0].photo).toBeUndefined();
    const withPhotos = convertJudgeMeCsv(fixture, { today, photos: true });
    expect(withPhotos.reviews[0].photo).toBe("https://example.com/testfoto-1.jpg");
  });
});

describe("weigeren", () => {
  const errorsOf = (text: string) => convertJudgeMeCsv(text, { today });

  it("weigert een lege regel en importeert dan niets", () => {
    const r = errorsOf(csv(row(), ",,,,,,,,,,", row({ reviewer_name: "Testpersoon Twee" })));
    expect(r.errors).toEqual([{ line: 3, reason: "lege regel" }]);
    expect(r.reviews).toEqual([]);
  });
  it("weigert dubbele reviews", () => {
    const r = errorsOf(csv(row(), row({ review_date: "21/11/2026" })));
    expect(r.errors).toEqual([{ line: 3, reason: "dubbele review (zelfde als regel 2)" }]);
    expect(r.reviews).toEqual([]);
  });
  it("weigert lege tekst, ongeldige score, ongeldige of toekomstige datum en lege naam", () => {
    expect(errorsOf(csv(row({ body: "   " }))).errors[0].reason).toMatch(/reviewtekst is leeg/);
    expect(errorsOf(csv(row({ rating: "6" }))).errors[0].reason).toMatch(/ongeldige score/);
    expect(errorsOf(csv(row({ rating: "4.5" }))).errors[0].reason).toMatch(/ongeldige score/);
    expect(errorsOf(csv(row({ review_date: "31/02/2026" }))).errors[0].reason).toMatch(/ongeldige datum/);
    expect(errorsOf(csv(row({ review_date: "02/12/2026" }))).errors[0].reason).toMatch(/toekomst/);
    expect(errorsOf(csv(row({ reviewer_name: "" }))).errors[0].reason).toMatch(/naam is leeg/);
  });
  it("weigert een export zonder verplichte kolommen", () => {
    const r = errorsOf("title,body,rating\nTESTDATA,x,5");
    expect(r.errors[0].reason).toMatch(/kolom ontbreekt: review_date, source, curated, reviewer_name, product_handle/);
  });
});

describe("testdata blijft buiten src/data", () => {
  it("herkent de fixture als testdata, een gewone export niet", () => {
    expect(looksLikeTestData(FIXTURE, fixture)).toBe(true);
    expect(looksLikeTestData("/tmp/export.csv", "reviewer_email\nklant@senseglow-klant.nl")).toBe(false);
    expect(looksLikeTestData("/tmp/export.csv", "reviewer_email\nklant@voorbeeld.test")).toBe(true);
  });
  it("src/data/reviews.ts is leeg en bevat niets uit de fixture", () => {
    const src = readFileSync(resolve(__dirname, "../../src/data/reviews.ts"), "utf8");
    expect(REVIEWS).toHaveLength(0);
    expect(src).not.toMatch(/TESTDATA|Testpersoon|example\.com|Fictieve testtekst/);
  });
  it("vervangt alleen de REVIEWS-array (zonder iets te schrijven)", () => {
    const src = readFileSync(resolve(__dirname, "../../src/data/reviews.ts"), "utf8");
    const review = convertJudgeMeCsv(csv(row()), { today }).reviews;
    const out = replaceReviewsArray(src, review);
    expect(out).toContain('"product":"senseglow_wave"');
    expect(out.replace(/export const REVIEWS[\s\S]*?\n\];/, "")).toBe(src.replace("export const REVIEWS: Review[] = [];", ""));
    expect(replaceReviewsArray(out, [])).toBe(src);
    const tricky = convertJudgeMeCsv(csv(row({ body: "Fictieve testtekst ]; met haakjes" })), { today }).reviews;
    expect(replaceReviewsArray(replaceReviewsArray(src, tricky), [])).toBe(src);
  });
});

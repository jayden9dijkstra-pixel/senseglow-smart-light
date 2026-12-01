/**
 * Zet een Judge.me review-export (CSV) om naar het Review-type uit src/data/reviews.ts.
 *
 * Alleen gepubliceerde reviews van geverifieerde kopers voor een actief product komen mee.
 * De reviewtekst wordt nooit bewerkt. Lege of dubbele regels en ongeldige waarden
 * laten het hele bestand weigeren: er wordt dan niets geschreven.
 *
 * Kolommen volgens Judge.me (help center, geraadpleegd 1 dec 2026):
 * - Export: https://judge.me/help/en/articles/8236266-exporting-reviews
 *   (curated: ok = gepubliceerd, spam = verborgen, not-yet = wacht; kolom status alleen bij
 *   'Export all reviews': Published/Hidden/Pending/Archived; geverifieerd = bron e-mail/sms,
 *   geïmporteerde bronnen niet).
 * - Kolomnamen: https://judge.me/help/en/articles/8415368-importing-reviews-using-judge-me-template
 *   en https://judge.me/help/en/articles/8223415-fixing-errors-when-importing-reviews-via-csv
 *   (title, body, rating, review_date, source, curated, reviewer_name, reviewer_email,
 *   product_id, product_handle, reply, reply_date, picture_urls, ip_address, location).
 *
 * Gebruik:
 *   npx tsx scripts/import-reviews.ts <export.csv>           toont het resultaat, schrijft niets
 *   npx tsx scripts/import-reviews.ts <export.csv> --write   vervangt REVIEWS in src/data/reviews.ts
 *   --photos                    neemt de eerste https-foto van de klant mee
 *   --verified-source <bron>    extra Judge.me-bron die als geverifieerde aankoop telt (herhaalbaar)
 *
 * E-mail, IP-adres en locatie worden nooit overgenomen.
 */
import { readFileSync, writeFileSync } from "fs";
import { resolve } from "path";
import { pathToFileURL } from "url";
import { ENABLED_PRODUCT_HANDLES } from "../src/lib/productConfig";
import type { Review } from "../src/data/reviews";

/** Judge.me: reviews die via een e-mail- of sms-verzoek binnenkomen zijn van geverifieerde kopers. */
export const DEFAULT_VERIFIED_SOURCES = ["email", "sms"];

const REQUIRED_COLUMNS = ["body", "rating", "review_date", "source", "curated", "reviewer_name", "product_handle"] as const;

export interface CsvRow {
  /** Regelnummer in het bestand waar deze rij begint (1 = kopregel). */
  line: number;
  cells: string[];
}

export interface Problem {
  line: number;
  reason: string;
}

export interface ImportResult {
  reviews: Review[];
  /** Bewust overgeslagen (niet gepubliceerd, niet geverifieerd, geen actief product). */
  skipped: Problem[];
  /** Fouten: bij één fout wordt niets geïmporteerd. */
  errors: Problem[];
}

export interface ImportOptions {
  verifiedSources?: string[];
  activeHandles?: string[];
  photos?: boolean;
  /** Vandaag (voor de controle op datums in de toekomst). */
  today?: Date;
}

/** RFC 4180-CSV: aanhalingstekens, "" binnen een veld, komma's en regeleinden in velden, BOM. */
export function parseCsv(text: string): CsvRow[] {
  const src = text.replace(/^\uFEFF/, "");
  const rows: CsvRow[] = [];
  let cells: string[] = [];
  let field = "";
  let quoted = false;
  let line = 1;
  let rowStart = 1;
  let i = 0;
  const endRow = () => {
    cells.push(field);
    rows.push({ line: rowStart, cells });
    cells = [];
    field = "";
  };
  while (i < src.length) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i += 2; continue; }
        quoted = false; i++; continue;
      }
      if (ch === "\n") line++;
      field += ch; i++; continue;
    }
    if (ch === '"') { quoted = true; i++; continue; }
    if (ch === ",") { cells.push(field); field = ""; i++; continue; }
    if (ch === "\r" && src[i + 1] === "\n") { i++; continue; }
    if (ch === "\n" || ch === "\r") {
      endRow();
      line++;
      rowStart = line;
      i++;
      continue;
    }
    field += ch; i++;
  }
  if (quoted) throw new Error(`CSV ongeldig: aanhalingsteken niet gesloten (rij vanaf regel ${rowStart}).`);
  // Laatste rij zonder afsluitend regeleinde.
  if (field !== "" || cells.length > 0) endRow();
  return rows;
}

/** "Anja van Vliet" → "Anja V."; één naam blijft zoals hij is. */
export function shortName(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] ?? "";
  const last = parts[parts.length - 1];
  return `${parts[0]} ${last.charAt(0).toUpperCase()}.`;
}

/** dd/mm/yyyy (Judge.me-sjabloon) of yyyy-mm-dd (eventueel met tijd) → yyyy-mm-dd, anders null. */
export function parseReviewDate(raw: string): string | null {
  const s = raw.trim();
  let y: number, m: number, d: number;
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T].*)?$/);
  if (dmy) { d = +dmy[1]; m = +dmy[2]; y = +dmy[3]; }
  else if (iso) { y = +iso[1]; m = +iso[2]; d = +iso[3]; }
  else return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const norm = (s: string | undefined) => (s ?? "").trim().toLowerCase();

export function convertJudgeMeCsv(text: string, opts: ImportOptions = {}): ImportResult {
  const verified = (opts.verifiedSources ?? DEFAULT_VERIFIED_SOURCES).map(norm);
  const active = opts.activeHandles ?? ENABLED_PRODUCT_HANDLES;
  const today = (opts.today ?? new Date()).toISOString().slice(0, 10);
  const result: ImportResult = { reviews: [], skipped: [], errors: [] };

  const rows = parseCsv(text);
  const header = rows.shift();
  if (!header) {
    result.errors.push({ line: 1, reason: "leeg bestand" });
    return result;
  }
  const col: Record<string, number> = {};
  header.cells.forEach((name, i) => { col[norm(name)] = i; });
  const missing = REQUIRED_COLUMNS.filter((c) => col[c] === undefined);
  if (missing.length) {
    result.errors.push({ line: 1, reason: `kolom ontbreekt: ${missing.join(", ")}` });
    return result;
  }
  const get = (row: CsvRow, name: string) => (col[name] === undefined ? "" : row.cells[col[name]] ?? "");

  const seen = new Map<string, number>();
  for (const row of rows) {
    if (row.cells.every((c) => c.trim() === "")) {
      result.errors.push({ line: row.line, reason: "lege regel" });
      continue;
    }

    const curated = norm(get(row, "curated"));
    const status = norm(get(row, "status"));
    if (curated !== "ok" || (status !== "" && status !== "published")) {
      result.skipped.push({ line: row.line, reason: `niet gepubliceerd (curated=${curated || "leeg"}${status ? `, status=${status}` : ""})` });
      continue;
    }
    const source = norm(get(row, "source"));
    if (!verified.includes(source)) {
      result.skipped.push({ line: row.line, reason: `bron '${source || "leeg"}' is geen geverifieerde aankoop` });
      continue;
    }
    const handle = get(row, "product_handle").trim();
    if (!handle) {
      result.errors.push({ line: row.line, reason: "product_handle is leeg" });
      continue;
    }
    if (!active.includes(handle)) {
      result.skipped.push({ line: row.line, reason: `product '${handle}' is geen actief product` });
      continue;
    }

    const text = get(row, "body");
    const rating = get(row, "rating").trim();
    const date = parseReviewDate(get(row, "review_date"));
    const name = shortName(get(row, "reviewer_name"));
    const rowErrors: string[] = [];
    if (text.trim() === "") rowErrors.push("reviewtekst is leeg");
    if (!/^[1-5]$/.test(rating)) rowErrors.push(`ongeldige score '${rating}'`);
    if (!date) rowErrors.push(`ongeldige datum '${get(row, "review_date").trim()}'`);
    else if (date > today) rowErrors.push(`datum ${date} ligt in de toekomst`);
    if (!name) rowErrors.push("naam is leeg");
    if (rowErrors.length) {
      result.errors.push({ line: row.line, reason: rowErrors.join("; ") });
      continue;
    }

    const key = `${handle}|${norm(name)}|${text.trim()}`;
    const first = seen.get(key);
    if (first !== undefined) {
      result.errors.push({ line: row.line, reason: `dubbele review (zelfde als regel ${first})` });
      continue;
    }
    seen.set(key, row.line);

    const review: Review = {
      name,
      product: handle,
      date: date as string,
      stars: Number(rating) as Review["stars"],
      text,
      label: "Geverifieerde aankoop",
    };
    if (opts.photos) {
      const photo = get(row, "picture_urls").split(/[,\s]+/).find((u) => /^https:\/\//i.test(u));
      if (photo) review.photo = photo;
    }
    result.reviews.push(review);
  }

  if (result.errors.length) result.reviews = [];
  return result;
}

const RESERVED_EMAIL = /@([a-z0-9-]+\.)*(example\.(com|org|net)|[a-z0-9-]+\.(test|invalid|example))\s*$/i;

/** Testdata mag nooit in src/data terechtkomen: herkenbaar aan pad, markering of gereserveerde e-maildomeinen. */
export function looksLikeTestData(inputPath: string, text: string): boolean {
  if (/(^|[\\/])(__tests__|fixtures)([\\/]|$)/.test(inputPath)) return true;
  if (/TESTDATA/i.test(text)) return true;
  try {
    const rows = parseCsv(text);
    const header = rows.shift();
    const i = header?.cells.findIndex((c) => norm(c) === "reviewer_email") ?? -1;
    return i >= 0 && rows.some((r) => RESERVED_EMAIL.test(r.cells[i] ?? ""));
  } catch {
    return false;
  }
}

export function renderReviewsArray(reviews: Review[]): string {
  if (!reviews.length) return "export const REVIEWS: Review[] = [];";
  const items = reviews.map((r) => `  ${JSON.stringify(r)},`).join("\n");
  return `export const REVIEWS: Review[] = [\n${items}\n];`;
}

/** Vervangt alleen de REVIEWS-array in de broncode van src/data/reviews.ts. */
export function replaceReviewsArray(source: string, reviews: Review[]): string {
  // Leeg ([]) of meerregelig tot "\n];" — JSON-strings bevatten geen echte regeleinden.
  const re = /export const REVIEWS: Review\[\] = (?:\[\]|\[\n[\s\S]*?\n\]);/;
  if (!re.test(source)) throw new Error("REVIEWS-array niet gevonden in src/data/reviews.ts");
  return source.replace(re, renderReviewsArray(reviews));
}

function main(argv: string[]) {
  const args = argv.slice(2);
  const extra: string[] = [];
  const positional: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--verified-source") extra.push(args[++i] ?? "");
    else if (!args[i].startsWith("--")) positional.push(args[i]);
  }
  const input = positional[0];
  if (!input) {
    console.error("Gebruik: npx tsx scripts/import-reviews.ts <judgeme-export.csv> [--write] [--photos] [--verified-source <bron>]");
    process.exit(2);
  }
  const text = readFileSync(input, "utf8");
  const result = convertJudgeMeCsv(text, {
    verifiedSources: [...DEFAULT_VERIFIED_SOURCES, ...extra.filter(Boolean)],
    photos: args.includes("--photos"),
  });

  for (const s of result.skipped) console.error(`overgeslagen, regel ${s.line}: ${s.reason}`);
  for (const e of result.errors) console.error(`FOUT, regel ${e.line}: ${e.reason}`);
  if (result.errors.length) {
    console.error(`\n${result.errors.length} fout(en): niets geïmporteerd. Herstel de export en probeer opnieuw.`);
    process.exit(1);
  }
  console.error(`\n${result.reviews.length} review(s) klaar, ${result.skipped.length} overgeslagen.`);

  if (!args.includes("--write")) {
    console.log(renderReviewsArray(result.reviews));
    return;
  }
  if (looksLikeTestData(input, text)) {
    console.error("Geweigerd: dit bestand is testdata en mag nooit in src/data/reviews.ts komen.");
    process.exit(1);
  }
  const target = resolve("src/data/reviews.ts");
  writeFileSync(target, replaceReviewsArray(readFileSync(target, "utf8"), result.reviews));
  console.error(`Geschreven naar ${target}. Pas daarna de test 'het reviewbestand is leeg' in src/lib/reviews.test.ts aan.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv);
}

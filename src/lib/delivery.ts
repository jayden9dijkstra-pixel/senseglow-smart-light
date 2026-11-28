/** Eén vaste levertijdformulering voor de hele site. */
export const DELIVERY_TEXT = "Levering in 7-14 werkdagen";
export const DELIVERY_MIN_WORKDAYS = 7;
export const DELIVERY_MAX_WORKDAYS = 14;

/** Telt werkdagen (ma-vr) op bij een datum. Feestdagen tellen mee als werkdag. */
export function addWorkdays(from: Date, days: number): Date {
  const d = new Date(from);
  let left = days;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) left--;
  }
  return d;
}

export function deliveryWindow(today: Date = new Date()): { from: Date; to: Date } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(today);
  const part = (name: string) => Number(parts.find((p) => p.type === name)?.value);
  // Noon UTC keeps the resulting calendar date stable across DST boundaries.
  const date = new Date(Date.UTC(part("year"), part("month") - 1, part("day"), 12));
  return {
    from: addWorkdays(date, DELIVERY_MIN_WORKDAYS),
    to: addWorkdays(date, DELIVERY_MAX_WORKDAYS),
  };
}

const LOCALE_TAG: Record<string, string> = { nl: "nl-NL", en: "en-GB", fr: "fr-FR" };

export function formatDeliveryDate(d: Date, locale = "nl"): string {
  return d.toLocaleDateString(LOCALE_TAG[locale] ?? "nl-NL", { timeZone: "Europe/Amsterdam", weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "");
}

/** Eén verwachte datumrange, met weekdagen en maanden in de gekozen taal. */
export function deliveryBetweenText(today: Date = new Date(), locale = "nl"): string {
  const { from, to } = deliveryWindow(today);
  const range = `${formatDeliveryDate(from, locale)} – ${formatDeliveryDate(to, locale)}`;
  if (locale === "en") return `Expected delivery: ${range}`;
  if (locale === "fr") return `Livraison estimée : ${range}`;
  return `Verwachte levering: ${range}`;
}

/** Dezelfde concrete datumrange in compacte koopbalken en de winkelwagen. */
export function freeDeliveryBetweenText(today: Date = new Date(), locale = "nl"): string {
  const free = locale === "en" ? "Free shipping" : locale === "fr" ? "Livraison gratuite" : "Gratis verzending";
  return `${free} · ${deliveryBetweenText(today, locale)}`;
}

import { deliveryWindow } from "./delivery";

/** Vaste verzendregel op de volgpagina; de ruwe vervoerdersnaam uit Shopify wordt nooit getoond. */
export const TRACKING_SHIPPING_TEXT = "Gratis verzending (NL/BE)";
export const DELIVERY_OVERDUE_TEXT =
  "Je pakket doet er langer over dan verwacht. We houden je per e-mail op de hoogte.";
export const TRACKING_NOT_SCANNED_TEXT =
  "Zie je nog geen updates bij de vervoerder? Dan is je pakket aangemeld, maar nog niet gescand. Updates verschijnen automatisch zodra het pakket gescand wordt.";

export const TRACKING_ON_ITS_WAY_TEXT =
  "Je pakket is onderweg naar Nederland. Zodra het in Nederland is, verschijnt hier je PostNL track & trace.";

/** "1009", "#1009" en " #1009 " geven allemaal "1009". */
export const normalizeOrderNumber = (raw: string) => raw.replace(/\D/g, "");

/** Hoofdletters en spaties voor/na tellen niet mee. */
export const normalizeEmail = (raw: string) => raw.trim().toLowerCase();

const amsterdamDay = (date: Date) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const part = (name: string) => Number(parts.find((p) => p.type === name)?.value);
  return Date.UTC(part("year"), part("month") - 1, part("day"), 12);
};

/** Verwachte periode: besteldatum + 7 tot + 14 werkdagen (Europe/Amsterdam). */
export const orderDeliveryWindow = (createdAt: string | Date) => deliveryWindow(new Date(createdAt));

/** Waar als vandaag na de einddatum ligt en het pakket nog niet is afgeleverd. */
export const isDeliveryOverdue = (
  createdAt: string | Date,
  delivered: boolean,
  today: Date = new Date(),
) => !delivered && amsterdamDay(today) > orderDeliveryWindow(createdAt).to.getTime();

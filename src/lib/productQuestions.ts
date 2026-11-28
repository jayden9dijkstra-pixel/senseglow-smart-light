import { deliveryBetweenText } from "./delivery";
import { RETURN_DAYS } from "./purchaseTrust";
import { removeFallStatistics } from "./safetyCopy";

/** Verbatim card text from /retourneren; shared with the policy page. */
export const RETURN_COST_TEXT = "Je stuurt terug naar ons adres in Kimswerd en betaalt alleen de Nederlandse verzendkosten. Defect of verkeerd geleverd? Dan betalen wij.";

export interface SourceQuestion { id: string; question: string; answer: string; returnsLink?: boolean }

/** Read only textual HTML blocks; never render Shopify HTML as executable markup. */
export function descriptionBlocks(html: string | null | undefined): string[] {
  return [...(html ?? "").matchAll(/<(li|p)\b[^>]*>([\s\S]*?)<\/\1>/gi)]
    .map((m) => removeFallStatistics(m[2].replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim()))
    .filter(Boolean);
}

export function supportsUsbCharging(html: string | null | undefined): boolean {
  // Solar charging is not evidence for USB-C charging.
  return descriptionBlocks(html).some((s) => /USB[-\s]?C/i.test(s) || (/oplaadbaar/i.test(s) && !/zon|solar/i.test(s)));
}

export function productQuestions(html: string | null | undefined, now = new Date(), locale = "nl"): SourceQuestion[] {
  const blocks = descriptionBlocks(html);
  const questions: SourceQuestion[] = [];
  const add = (id: string, question: string, answer: string | undefined) => {
    if (answer) questions.push({ id, question, answer });
  };
  add("mounting", "Hoe bevestig ik hem?", blocks.find((s) => /bevestiging:|montage:/i.test(s))
    ?? blocks.find((s) => /schroeven/i.test(s)));
  add("charging", "Hoe laad ik hem op?", blocks.find((s) => /^Voeding:.*USB[-\s]?C/i.test(s))
    ?? blocks.find((s) => /USB[-\s]?C.*oplaadbaar|oplaadbaar.*USB[-\s]?C/i.test(s))
    ?? blocks.find((s) => /laadt.*zonnepaneel/i.test(s)));
  add("daylight", "Gaat hij overdag ook aan?", blocks.find((s) => /uit bij daglicht|bij daglicht.*uit/i.test(s)));
  add("delivery", "Wanneer wordt het geleverd?", `${deliveryBetweenText(now, locale)}. Verzending naar Nederland en België is gratis.`);
  add("damage", "Wat als er iets beschadigd aankomt?", "Mail ons met een foto via support@senseglow.shop, dan lossen we het op.");
  questions.push({ id: "returns", question: "Kan ik retourneren?", answer: `${RETURN_DAYS} dagen retour. Bovenop je wettelijke 14 dagen. ${RETURN_COST_TEXT}`, returnsLink: true });
  return questions;
}

export function boxContents(html: string | null | undefined): string[] {
  const raw = html ?? "";
  const explicit = raw.match(/<h[2-6][^>]*>\s*(?:In de doos|Inhoud(?: van de verpakking)?|Wat zit er in de doos\??)\s*<\/h[2-6]>([\s\S]*?)(?=<h[2-6]|$)/i);
  if (explicit) return descriptionBlocks(explicit[1]);
  // Only list items explicitly marked as included, not assumed accessories.
  return descriptionBlocks(raw).filter((s) => /inbegrepen|meegeleverd/i.test(s));
}
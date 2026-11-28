import { deliveryBetweenText } from "./delivery";
import { RETURN_POLICY_TEXT, RETURN_TRANSLATIONS } from "./purchaseTrust";
import { removeFallStatistics } from "./safetyCopy";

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

export function productQuestions(html: string | null | undefined, now = new Date(), locale = "nl", translate: (text: string) => string = (s) => s): SourceQuestion[] {
  const blocks = descriptionBlocks(html);
  const questions: SourceQuestion[] = [];
  const add = (id: string, question: string, answer: string | undefined) => {
    if (answer) questions.push({ id, question, answer });
  };
  add("mounting", "Hoe bevestig ik hem?", blocks.find((s) => /^Bevestiging:|^Montage:/i.test(s))
    ?? blocks.find((s) => /schroeven/i.test(s)));
  const noDrilling = blocks.find((s) => /geen boren|zonder boren|geen gereedschap/i.test(s));
  const drilling = noDrilling ?? blocks.find((s) => /magneet \+ plakstrip/i.test(s));
  add("drilling", "Moet ik boren?", drilling ? `Nee. ${drilling}` : undefined);
  add("charging", "Hoe laad ik hem op?", blocks.find((s) => /^Voeding:.*USB[-\s]?C/i.test(s))
    ?? blocks.find((s) => /USB[-\s]?C.*oplaadbaar|oplaadbaar.*USB[-\s]?C/i.test(s))
    ?? blocks.find((s) => /laadt.*zonnepaneel/i.test(s)));
  add("daylight", "Gaat hij overdag ook aan?", blocks.find((s) => /uit bij daglicht|bij daglicht.*uit/i.test(s)));
  const activation = blocks.find((s) => /gaat aan.*uit|gaan aan.*uit|gaat.*aan.*—.*uit/i.test(s))
    ?? (blocks.some((s) => /bewegingssensor/i.test(s)) ? blocks.find((s) => /lichtmodi:.*aan bij beweging/i.test(s)) : undefined);
  add("activation", "Wanneer gaat hij aan?", activation);
  const usb = blocks.find((s) => /USB[-\s]?C/i.test(s) && /oplaadbaar/i.test(s))
    ?? blocks.find((s) => /USB[-\s]?C/i.test(s) && /opladen|voeding:/i.test(s));
  add("batteries", "Moet ik batterijen vervangen?", usb ? `Nee. ${usb}` : undefined);
  add("delivery", "Wanneer wordt het geleverd?", `${deliveryBetweenText(now, locale)}. ${translate("Verzending naar Nederland en België is gratis.")}`);
  add("damage", "Wat als er iets beschadigd aankomt?", "Mail ons met een foto via support@senseglow.shop, dan lossen we het op.");
  questions.push({ id: "returns", question: "Kan ik retourneren?", answer: RETURN_POLICY_TEXT, returnsLink: true });
  return questions.map((q) => ({ ...q, question: translate(q.question), answer: q.id === "delivery" ? q.answer : q.id === "returns" && (locale === "en" || locale === "fr") ? RETURN_TRANSLATIONS[locale][RETURN_POLICY_TEXT] : translate(q.answer) }));
}

/** Same ordered FAQ data drives visible answers, static HTML and structured data. */
export function productFaqSchema(questions: SourceQuestion[]) {
  return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: questions.map((q) => ({ "@type": "Question", name: q.question, acceptedAnswer: { "@type": "Answer", text: q.answer } })) };
}

export function boxContents(html: string | null | undefined): string[] {
  const raw = html ?? "";
  const explicit = raw.match(/<h[2-6][^>]*>\s*(?:In de doos|Inhoud(?: van de verpakking)?|Wat zit er in de doos\??)\s*<\/h[2-6]>([\s\S]*?)(?=<h[2-6]|$)/i);
  if (explicit) return descriptionBlocks(explicit[1]);
  // Only list items explicitly marked as included, not assumed accessories.
  return descriptionBlocks(raw).filter((s) => /inbegrepen|meegeleverd/i.test(s));
}
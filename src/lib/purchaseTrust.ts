/** Same return window as /retourneren; shared by client and prerender. */
export const RETURN_DAYS = 30;
export const RETURN_POLICY_TEXT = `Retourneren kan binnen ${RETURN_DAYS} dagen. De verzendkosten voor het terugsturen zijn voor jou, behalve als het product defect of verkeerd geleverd is.`;
export const SHORT_RETURN_TEXT = `${RETURN_DAYS} dagen retour (retourkosten voor jou)`;
export const RETURN_TRANSLATIONS = {
  en: {
    [RETURN_POLICY_TEXT]: `You can return your order within ${RETURN_DAYS} days. Return shipping costs are yours, unless the product is defective or incorrectly delivered.`,
    [SHORT_RETURN_TEXT]: `${RETURN_DAYS}-day returns (return shipping at your expense)`,
  },
  fr: {
    [RETURN_POLICY_TEXT]: `Vous pouvez retourner votre commande sous ${RETURN_DAYS} jours. Les frais de renvoi sont à votre charge, sauf si le produit est défectueux ou mal livré.`,
    [SHORT_RETURN_TEXT]: `Retour sous ${RETURN_DAYS} jours (frais de renvoi à votre charge)`,
  },
};
/** Translate embedded return fragments too, without maintaining duplicate policy copy. */
export function returnAwareDictionary(dictionary: Record<string, string>, locale: "en" | "fr"): Record<string, string> {
  const entries = Object.entries(dictionary).map(([source, translated]) => [
    source.replace(/30 dagen (?:retourrecht|retour|bedenktijd|geld terug)(?! \(retourkosten)/g, SHORT_RETURN_TEXT),
    translated.replace(locale === "en" ? /30[- ]day returns?|30 days (?:return|of reflection|to decide)|30-day returns/gi : /Retour(?: sous)? 30 jours|30 jours de (?:retour|réflexion)|retour sous 30 jours/gi, RETURN_TRANSLATIONS[locale][SHORT_RETURN_TEXT]),
  ]);
  return { ...dictionary, ...Object.fromEntries(entries), ...RETURN_TRANSLATIONS[locale] };
}
export function translateReturnFragments(text: string, locale: "en" | "fr"): string {
  return text.split(RETURN_POLICY_TEXT).join(RETURN_TRANSLATIONS[locale][RETURN_POLICY_TEXT]).split(SHORT_RETURN_TEXT).join(RETURN_TRANSLATIONS[locale][SHORT_RETURN_TEXT]);
}
export const SUPPORT_TRUST = `Vragen? Je krijgt snel persoonlijk antwoord van ons, binnen 24 uur op werkdagen. ${SHORT_RETURN_TEXT}.`;

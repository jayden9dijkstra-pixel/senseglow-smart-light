export const SAFETY_ADVICE = "VeiligheidNL adviseert om 's nachts de route naar het toilet te verlichten, bijvoorbeeld met lampen met een bewegingssensor.";
export const SAFETY_SOURCE = "https://www.veiligheid.nl/sites/default/files/2025-01/brochure%20Zo%20blijft%20u%20overeind%20jan%202025.pdf";

/** Discard unsupported fall statistics received from upstream catalog copy. */
export function removeFallStatistics(text: string): string {
  return text.replace(/(?:Eén op de drie|1 op de 3)\s*65-plussers[^.]*\.\s*(?:De meeste valpartijen[^.]*\.\s*)?(?:Dit is de simpelste[^.]*\.\s*)?/gi, "");
}
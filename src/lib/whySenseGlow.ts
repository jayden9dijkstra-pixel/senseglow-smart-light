/**
 * 'Waarom SenseGlow'-checklist: alleen feiten die elders op de site al staan.
 * Gedeeld door de product- en landingspagina's en scripts/prerender.ts.
 */
import { DELIVERY_TEXT } from "./delivery";
import { WARRANTY_TEXT } from "./productFaqs";
import { LANTERN_PRODUCT_HANDLE } from "./productConfig";
import { OFFER_TEXT, isOfferProduct } from "./quantityOffer";
import { SHORT_RETURN_TEXT } from "./purchaseTrust";

export const WHY_HEADING = "Waarom SenseGlow";
export const WHY_CONTACT_TEXT = "Nederlandse klantenservice via de contactpagina";

/** Producten die via de zon laden in plaats van via USB-C. */
const NO_USB_C = new Set([LANTERN_PRODUCT_HANDLE]);

export function whyItems(handles: string[]): string[] {
  const usbC = handles.length > 0 && handles.every((h) => !NO_USB_C.has(h));
  return [
    "Gratis verzending naar Nederland en België",
    DELIVERY_TEXT,
    SHORT_RETURN_TEXT,
    WARRANTY_TEXT,
    ...(usbC ? ["Opladen via USB-C"] : []),
    ...(handles.some(isOfferProduct) ? [OFFER_TEXT] : []),
  ];
}

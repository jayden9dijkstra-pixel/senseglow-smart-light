// Alleen track & trace van Nederlandse/Belgische vervoerders gaat naar de
// volgpagina. Trackingnummers en links van Chinese vervoerders of externe
// trackers (17track, parcelpanel, ...) worden nooit doorgegeven.

export interface RawTracking {
  number?: string | null;
  url?: string | null;
  company?: string | null;
}

export interface AllowedTracking {
  trackingNumber: string;
  trackingUrl: string | null;
}

const LOCAL_CARRIER = /postnl|dhl|dpd|bpost|\bgls\b|\bups\b/i;
const LOCAL_URL = /postnl\.nl|jouw\.postnl|dhl/i;
// Een link mag alleen naar de site van de vervoerder zelf wijzen.
const LOCAL_HOST = /(^|\.)(postnl\.(nl|be|com)|dhl\.(com|nl|be|de)|dhlparcel\.(nl|be)|dhlecommerce\.nl|dpd\.(nl|be|com)|dpdgroup\.com|gls-group\.(eu|com)|gls-info\.nl|gls\.nl|bpost\.be|bpost2\.be|ups\.com)$/i;

function localHost(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && LOCAL_HOST.test(parsed.hostname);
  } catch {
    return false;
  }
}

export function allowedTracking(info: RawTracking | null | undefined): AllowedTracking | null {
  const number = typeof info?.number === "string" ? info.number.trim() : "";
  if (!number) return null;
  // Nummers die op CN eindigen zijn altijd van een Chinese vervoerder.
  if (/CN$/i.test(number)) return null;
  const company = typeof info?.company === "string" ? info.company : "";
  const url = typeof info?.url === "string" ? info.url.trim() : "";
  const allowed = LOCAL_CARRIER.test(company) || /^3S/i.test(number) || LOCAL_URL.test(url);
  if (!allowed) return null;
  return { trackingNumber: number, trackingUrl: url && localHost(url) ? url : null };
}

/** Eerste trackingregel over alle fulfillments die aan de regel voldoet. */
export function pickAllowedTracking(
  fulfillments: Array<{ trackingInfo?: RawTracking[] | null } | null> | null | undefined,
): AllowedTracking | null {
  for (const fulfillment of fulfillments ?? []) {
    for (const info of fulfillment?.trackingInfo ?? []) {
      const allowed = allowedTracking(info);
      if (allowed) return allowed;
    }
  }
  return null;
}

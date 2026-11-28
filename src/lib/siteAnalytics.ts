/**
 * Eigen, lichte bezoekmeting naast de Google-tag.
 * Registreert paginaweergaves en winkelwagenstappen in de eigen backend,
 * zodat de cijferpagina laat zien wat er echt gebeurt. Faalt altijd stil.
 */
import { supabase } from "@/integrations/supabase/client";
import { getStoredClickId } from "./adsTracking";
import { adConsentStatus } from "./consent";

const SESSION_KEY = "sg_session_id";

export type SiteEventType =
  | "page_view"
  | "view_item"
  | "add_to_cart"
  | "begin_checkout"
  | "checkout_reached"
  | "engaged"
  | "faq_open"
  | "returns_info_click"
  | "contact_click"
  | "variant_change";

function sessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const fresh = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, fresh);
    return fresh;
  } catch {
    return "anon";
  }
}

function device(): string {
  if (typeof navigator === "undefined") return "unknown";
  const ua = navigator.userAgent;
  if (/iPad|Tablet/i.test(ua)) return "tablet";
  if (/Mobi|Android|iPhone/i.test(ua)) return "mobile";
  return "desktop";
}

let countryPromise: Promise<string | null> | undefined;

function country(): Promise<string | null> {
  return (countryPromise ??= (async () => {
    try {
      const res = await fetch("/cdn-cgi/trace", { signal: AbortSignal.timeout(2000) });
      if (!res.ok) return null;
      return (await res.text()).match(/^loc=([A-Z0-9]{2})$/m)?.[1] ?? null;
    } catch {
      return null;
    }
  })());
}

/**
 * Eigen bezoeken worden gemarkeerd zodat ze niet in de cijfers meetellen.
 * ?intern=1 zet de markering op dit apparaat, ?intern=0 wist hem.
 * Het dashboard zet hem ook zodra de beheerder het opent.
 */
export function isInternalVisitor(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const flag = new URLSearchParams(window.location.search).get("intern");
    if (flag === "1") document.cookie = "sg_internal=1; path=/; max-age=31536000; SameSite=Lax";
    if (flag === "0") document.cookie = "sg_internal=; path=/; max-age=0; SameSite=Lax";
  } catch {
    // nooit de meting blokkeren
  }
  return /(?:^|;\s*)sg_internal=1/.test(document.cookie);
}

export async function trackSiteEvent(
  eventType: SiteEventType,
  extra: { path?: string; itemName?: string; value?: number; questionId?: string } = {}
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const loc = await country();
    await supabase.from("site_events").insert({
      session_id: sessionId(),
      event_type: eventType,
      path: extra.path ?? window.location.pathname,
      referrer: document.referrer ? new URL(document.referrer).hostname : null,
      device: device(),
      country: loc,
      locale: document.documentElement.lang || "nl",
      item_name: extra.itemName ?? null,
      value: extra.value ?? null,
      question_id: extra.questionId ?? null,
      gclid: adConsentStatus() === "granted" ? getStoredClickId("gclid") : null,
      internal: isInternalVisitor(),
    });
  } catch {
    // meting mag de winkel nooit blokkeren
  }
}

let engagementStarted = false;

/**
 * Eén keer per sessie: "engaged" zodra de bezoeker 15 seconden op de site is
 * of de helft van een pagina heeft gescrold. Scheidt "direct weer weg" van
 * "gekeken maar niet gekocht". Geen persoonsgegevens.
 */
export function startEngagementTracking(): void {
  if (typeof window === "undefined" || engagementStarted) return;
  engagementStarted = true;
  try {
    if (sessionStorage.getItem("sg_engaged")) return;
  } catch {
    return;
  }
  let done = false;
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (max > 0 && window.scrollY / max >= 0.5) fire();
  };
  const timer = window.setTimeout(() => {
    if (document.visibilityState === "visible") fire();
  }, 15000);
  function fire() {
    if (done) return;
    done = true;
    window.removeEventListener("scroll", onScroll);
    window.clearTimeout(timer);
    try {
      sessionStorage.setItem("sg_engaged", "1");
    } catch {
      // meting mag de winkel nooit blokkeren
    }
    void trackSiteEvent("engaged");
  }
  window.addEventListener("scroll", onScroll, { passive: true });
}

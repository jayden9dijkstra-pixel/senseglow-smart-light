import { afterEach, describe, expect, it, vi } from "vitest";
import { isInternalVisitor, trackSiteEvent } from "./siteAnalytics";

const tracking = vi.hoisted(() => ({ insert: vi.fn().mockResolvedValue({ error: null }), consent: vi.fn(), clickId: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ insert: tracking.insert }) } }));
vi.mock("./consent", () => ({ adConsentStatus: tracking.consent }));
vi.mock("./adsTracking", () => ({ getStoredClickId: tracking.clickId }));

function browserState(search: string, marked = true) {
  let cookie = marked ? "sg_internal=1" : "";
  vi.stubGlobal("window", { location: { search } });
  vi.stubGlobal("document", {
    get cookie() { return cookie; },
    set cookie(value: string) {
      cookie = value.includes("max-age=0") ? "" : value.split(";")[0];
    },
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("internal visitor marking", () => {
  it("preserves the device mark when dashboard internal traffic is included", () => {
    browserState("?exclude_internal=0");
    expect(isInternalVisitor()).toBe(true);
  });

  it("preserves the mark when the dashboard filter is restored and the visitor returns to the shop", () => {
    browserState("?exclude_internal=0");
    isInternalVisitor();
    window.location.search = "";
    expect(isInternalVisitor()).toBe(true);
  });

  it("still removes the device mark with the explicit intern=0 command", () => {
    browserState("?intern=0");
    expect(isInternalVisitor()).toBe(false);
  });

  it("still marks another device with the explicit intern=1 command", () => {
    browserState("?intern=1", false);
    expect(isInternalVisitor()).toBe(true);
  });
});

describe("micro-events in de bestaande eigen meetketen", () => {
  function setup() {
    vi.stubGlobal("window", { location: { search: "", pathname: "/product/senseglow_wall_lamp" } });
    vi.stubGlobal("document", { cookie: "", referrer: "", documentElement: { lang: "nl" } });
    vi.stubGlobal("navigator", { userAgent: "mobile" });
    vi.stubGlobal("sessionStorage", { getItem: () => "test-session" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, text: async () => "loc=NL\n" }));
    tracking.insert.mockClear(); tracking.clickId.mockReturnValue("synthetic-test-click");
  }
  for (const event of ["faq_open", "returns_info_click", "contact_click", "variant_change"] as const) {
    it(`${event} behoudt land en leest gclid uitsluitend met advertentietoestemming`, async () => {
      setup(); tracking.consent.mockReturnValue("granted");
      await trackSiteEvent(event, event === "faq_open" ? { questionId: "returns" } : {});
      expect(tracking.insert).toHaveBeenCalledWith(expect.objectContaining({ event_type: event, country: "NL", gclid: "synthetic-test-click", question_id: event === "faq_open" ? "returns" : null }));
      tracking.consent.mockReturnValue("denied"); tracking.clickId.mockClear();
      await trackSiteEvent(event);
      expect(tracking.insert).toHaveBeenLastCalledWith(expect.objectContaining({ gclid: null }));
      expect(tracking.clickId).not.toHaveBeenCalled();
    });
  }
});
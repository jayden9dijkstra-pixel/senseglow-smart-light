import { describe, expect, it } from "vitest";
import { allowedTracking, pickAllowedTracking } from "../../supabase/functions/order-lookup/tracking";

describe("tracking shown on the order page", () => {
  it("hides Chinese carriers and external trackers", () => {
    const blocked = [
      { number: "ZLT123456CN", company: "zhiliantong", url: "https://t.17track.net/nl#nums=ZLT123456CN" },
      { number: "WNB99887766", company: "wanb", url: "https://www.17track.net/nl" },
      { number: "YT2400000000001", company: "Yanwen", url: null },
      { number: "YT2400000000002", company: "YunExpress", url: "https://www.yuntrack.com/" },
      { number: "4PX300012345", company: "4PX", url: null },
      { number: "LP00512345678", company: "Cainiao", url: "https://global.cainiao.com/" },
      { number: "AB123", company: "Other", url: "https://app.parcelpanel.com/track" },
      { number: "LX123456789CN", company: "PostNL", url: null },
    ];
    for (const info of blocked) expect(allowedTracking(info)).toBeNull();
  });

  it("passes Dutch and Belgian carriers by company name, case-insensitive", () => {
    for (const company of ["PostNL", "postnl", "DHL Parcel", "DPD", "GLS", "bpost", "UPS"]) {
      expect(allowedTracking({ number: "123456", company, url: null })?.trackingNumber).toBe("123456");
    }
  });

  it("passes a PostNL number starting with 3S without a carrier name", () => {
    expect(allowedTracking({ number: "3SABCD1234567", company: null, url: null })).toEqual({
      trackingNumber: "3SABCD1234567",
      trackingUrl: null,
    });
  });

  it("passes on a postnl or dhl link and keeps that link", () => {
    const url = "https://jouw.postnl.nl/track-and-trace/3SABCD-NL-8822AB";
    expect(allowedTracking({ number: "X1", company: "Other", url })).toEqual({ trackingNumber: "X1", trackingUrl: url });
  });

  it("never passes a 17track link, even for a PostNL number", () => {
    expect(
      allowedTracking({ number: "3SABCD1234567", company: "PostNL", url: "https://t.17track.net/nl#nums=3SABCD1234567" }),
    ).toEqual({ trackingNumber: "3SABCD1234567", trackingUrl: null });
  });

  it("takes the first allowed line across all fulfillments", () => {
    const picked = pickAllowedTracking([
      { trackingInfo: [{ number: "ZLT1CN", company: "zhiliantong", url: null }] },
      { trackingInfo: [{ number: "YT1", company: "yanwen", url: null }, { number: "3SXYZ", company: "PostNL", url: null }] },
    ]);
    expect(picked?.trackingNumber).toBe("3SXYZ");
    expect(pickAllowedTracking([{ trackingInfo: [{ number: "ZLT1CN", company: "zhiliantong" }] }])).toBeNull();
    expect(pickAllowedTracking(null)).toBeNull();
  });
});

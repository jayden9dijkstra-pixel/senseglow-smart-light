import { describe, expect, it } from "vitest";

// Opt-in live RLS checks. All accepted rows are internal test traffic.
const live = process.env.RUN_LIVE_EVENT_TESTS === "1";
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const session = crypto.randomUUID();
const headers = { apikey: key, "Content-Type": "application/json" };
async function insert(extra: Record<string, unknown>) {
  return fetch(`${url}/rest/v1/site_events`, { method: "POST", headers, body: JSON.stringify({ session_id: session, path: "/__checks/micro-events", internal: true, country: "NL", device: "desktop", locale: "nl", ...extra }) });
}

describe.skipIf(!live)("live micro-event validation", () => {
  for (const event_type of ["faq_open", "returns_info_click", "contact_click", "variant_change"]) {
    it(`allows ${event_type} with country and a synthetic click ID`, async () => {
      const res = await insert({ event_type, question_id: event_type === "faq_open" ? "returns" : null, gclid: "synthetic-validation-click" });
      expect(res.status).toBe(201);
    });
  }
  it("rejects unknown event names", async () => {
    expect((await insert({ event_type: "unregistered" })).status).toBe(401);
  });
  for (const question_id of ["drilling", "activation", "batteries"]) {
    it(`allows restored FAQ id ${question_id}`, async () => {
      expect((await insert({ event_type: "faq_open", question_id })).status).toBe(201);
    });
  }
  it("rejects arbitrary question identifiers", async () => {
    expect((await insert({ event_type: "faq_open", question_id: "arbitrary-user-input" })).status).toBe(401);
  });
  it("rejects oversized click IDs", async () => {
    expect((await insert({ event_type: "contact_click", gclid: "x".repeat(513) })).status).toBe(401);
  });
  it("does not let anonymous visitors read even their own test events", async () => {
    const res = await fetch(`${url}/rest/v1/site_events?select=event_type&session_id=eq.${session}`, { headers });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([]);
  });
});
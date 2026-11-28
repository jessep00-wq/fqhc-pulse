import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, annualDiscountPct, canExport, computeRevenue, groupInbound, icpScore, milestoneState, parseCsv, pipelineValue, statusAfterEdit, toCsv, type InboundRecord, type SubRow } from "./salesModel";

const rec = (o: Partial<InboundRecord>): InboundRecord => ({ source: "contact_submissions", sourceId: crypto.randomUUID(), email: null, name: null, organization: null, role: null, state: null, sites: null, detail: null, createdAt: "2026-11-01T00:00:00Z", optedOut: false, ...o });
const sub = (o: Partial<SubRow>): SubRow => ({ organization_id: "o1", plan: "solo", status: "active", environment: "live", stripe_subscription_id: "sub_1", stripe_price_id: "price_m", current_period_end: null, updated_at: "2026-11-01", org_is_test: false, ...o });

describe("inbound dedupe", () => {
  it("groups the same email across sources case-insensitively and keeps every record", () => {
    const g = groupInbound([
      rec({ email: "Ann@Clinic.org", source: "readiness_submissions", createdAt: "2026-11-02T00:00:00Z" }),
      rec({ email: "ann@clinic.org ", source: "playbook_leads" }),
      rec({ email: "bob@x.org" }),
    ]);
    expect(g).toHaveLength(2);
    const ann = g.find((x) => x.email === "ann@clinic.org")!;
    expect(ann.records).toHaveLength(2);
    expect(ann.records.map((r) => r.source).sort()).toEqual(["playbook_leads", "readiness_submissions"]);
  });
  it("never groups records without an email", () => {
    expect(groupInbound([rec({}), rec({})])).toHaveLength(2);
  });
  it("marks the group opted out if any record opted out", () => {
    expect(groupInbound([rec({ email: "a@b.org" }), rec({ email: "a@b.org", optedOut: true })])[0]!.optedOut).toBe(true);
  });
});

describe("ICP score", () => {
  it("scores a southeast FQHC with 3 sites and a verified decision maker 100", () => {
    expect(icpScore({ state: "ga", siteCount: 3, isFqhc: true, hasVerifiedDecisionMaker: true }).score).toBe(100);
  });
  it("gives unknowns zero points and lists them", () => {
    const r = icpScore({ state: null, siteCount: null, isFqhc: true, hasVerifiedDecisionMaker: null });
    expect(r.score).toBe(30);
    expect(r.unknowns).toEqual(["Southeast state", "2 to 5 sites", "Verified decision maker"]);
  });
  it("treats 1 or 6 sites as outside the priority range", () => {
    expect(icpScore({ state: "CA", siteCount: 6, isFqhc: false, hasVerifiedDecisionMaker: false }).score).toBe(0);
  });
});

describe("revenue math", () => {
  it("counts only live, real, paid subscriptions once per org", () => {
    const r = computeRevenue([
      sub({ organization_id: "a", plan: "solo", updated_at: "2026-10-01", status: "canceled" }),
      sub({ organization_id: "a", plan: "multi", updated_at: "2026-11-01" }),
      sub({ organization_id: "b", plan: "network", environment: "sandbox" }),
      sub({ organization_id: "c", plan: "network", org_is_test: true }),
      sub({ organization_id: "d", plan: "network", stripe_subscription_id: null }),
      sub({ organization_id: "e", plan: "free", status: "trialing" }),
      sub({ organization_id: "f", plan: "solo", status: "trialing" }),
    ], DEFAULT_SETTINGS);
    expect(r.paidCustomers).toBe(1);
    expect(r.mrr).toBe(349);
    expect(r.arr).toBe(4188);
    expect(r.paidTrialing).toBe(1);
  });
  it("normalizes annual plans to monthly", () => {
    const r = computeRevenue([sub({ plan: "solo", stripe_price_id: "price_y" })], { ...DEFAULT_SETTINGS, annualPriceIds: ["price_y"] });
    expect(r.mrr).toBeCloseTo(1490 / 12, 2);
    expect(r.arr).toBe(1490);
  });
  it("keeps pipeline estimates separate from revenue and excludes closed stages", () => {
    expect(pipelineValue([
      { stage: "demo", estimated_value_cents: 418800, kind: "prospect" },
      { stage: "won", estimated_value_cents: 100000, kind: "prospect" },
      { stage: "engaged", estimated_value_cents: 50000, kind: "partner" },
    ])).toBe(4188);
  });
  it("computes the annual discount", () => {
    expect(annualDiscountPct(149, 1490)).toBe(16.7);
  });
});

describe("outreach approval", () => {
  const base = { status: "approved", subject: "Hi", body: "Hello", channel: "email", contact_id: null };
  it("resets an approved draft to draft when its text changes", () => {
    expect(statusAfterEdit(base, { body: "Hello there" })).toBe("draft");
  });
  it("keeps approval when nothing changed", () => {
    expect(statusAfterEdit(base, { body: "Hello" })).toBe("approved");
  });
  it("refuses edits to sent messages and exports only approved or sent", () => {
    expect(() => statusAfterEdit({ ...base, status: "sent" }, { body: "x" })).toThrow();
    expect(canExport({ status: "draft" })).toBe(false);
    expect(canExport({ status: "approved" })).toBe(true);
  });
});

describe("onboarding milestones", () => {
  it("uses only real signals", () => {
    const s = { createdAt: "2026-11-20T00:00:00Z", members: 1, invites: 0, cycles: 0, trendRows: 0, goals: 0, tasks: 0, paid: false };
    const m = milestoneState(s, new Date("2026-11-24T12:00:00Z")); // day 5
    expect(m.find((x) => x.day === 3)!.overdue).toBe(true);
    expect(m.find((x) => x.day === 5)!.due).toBe(true);
    expect(m.find((x) => x.day === 1)!.met).toBe(true);
  });
});

describe("CSV", () => {
  it("escapes quotes and blocks spreadsheet formulas", () => {
    expect(toCsv([{ a: '=HYPERLINK("x")', b: "x,y" }])).toBe(`a,b\n"'=HYPERLINK(""x"")","x,y"`);
  });
  it("parses pasted research", () => {
    expect(parseCsv('Name,State,Sites\n"Clinic, Inc",GA,3\n')).toEqual([{ name: "Clinic, Inc", state: "GA", sites: "3" }]);
  });
});

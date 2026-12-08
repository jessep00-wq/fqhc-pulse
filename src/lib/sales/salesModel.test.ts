import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  annualDiscountPct,
  canExport,
  computeRevenue,
  groupInbound,
  icpScore,
  milestoneState,
  dailyPriorities,
  renewalInWindow,
  safeWebUrl,
  todayIso,
  parseCsv,
  pipelineValue,
  statusAfterEdit,
  toCsv,
  type InboundRecord,
  type SubRow,
} from "./salesModel";

const rec = (o: Partial<InboundRecord>): InboundRecord => ({
  source: "contact_submissions",
  sourceId: crypto.randomUUID(),
  email: null,
  name: null,
  organization: null,
  role: null,
  state: null,
  sites: null,
  detail: null,
  createdAt: "2026-11-01T00:00:00Z",
  optedOut: false,
  ...o,
});
const sub = (o: Partial<SubRow>): SubRow => ({
  organization_id: "o1",
  plan: "solo",
  status: "active",
  environment: "live",
  stripe_subscription_id: `sub_${o.organization_id ?? "o1"}`,
  stripe_price_id: "price_m",
  current_period_end: null,
  updated_at: "2026-11-01",
  org_is_test: false,
  billing_interval: "month",
  recurring_amount_cents: 14900,
  currency: "usd",
  discount_percent: 0,
  discount_amount_cents: 0,
  ...o,
});

describe("inbound dedupe", () => {
  it("groups the same email across sources case-insensitively and keeps every record", () => {
    const g = groupInbound([
      rec({
        email: "Ann@Clinic.org",
        source: "readiness_submissions",
        createdAt: "2026-11-02T00:00:00Z",
      }),
      rec({ email: "ann@clinic.org ", source: "playbook_leads" }),
      rec({ email: "bob@x.org" }),
    ]);
    expect(g).toHaveLength(2);
    const ann = g.find((x) => x.email === "ann@clinic.org");
    if (!ann) throw new Error("Expected grouped lead");
    expect(ann.records).toHaveLength(2);
    expect(ann.records.map((r) => r.source).sort()).toEqual([
      "playbook_leads",
      "readiness_submissions",
    ]);
  });
  it("never groups records without an email", () => {
    expect(groupInbound([rec({}), rec({})])).toHaveLength(2);
  });
  it("marks the group opted out if any record opted out", () => {
    expect(
      groupInbound([
        rec({ email: "a@b.org" }),
        rec({ email: "a@b.org", optedOut: true }),
      ])[0]?.optedOut,
    ).toBe(true);
  });
});

describe("ICP score", () => {
  it("scores a southeast FQHC with 3 sites and a verified decision maker 100", () => {
    expect(
      icpScore({
        state: "ga",
        siteCount: 3,
        isFqhc: true,
        hasVerifiedDecisionMaker: true,
      }).score,
    ).toBe(100);
  });
  it("gives unknowns zero points and lists them", () => {
    const r = icpScore({
      state: null,
      siteCount: null,
      isFqhc: true,
      hasVerifiedDecisionMaker: null,
    });
    expect(r.score).toBe(30);
    expect(r.unknowns).toEqual([
      "Southeast state",
      "2 to 5 sites",
      "Verified decision maker",
    ]);
  });
  it("treats 1 or 6 sites as outside the priority range", () => {
    expect(
      icpScore({
        state: "CA",
        siteCount: 6,
        isFqhc: false,
        hasVerifiedDecisionMaker: false,
      }).score,
    ).toBe(0);
  });
});

describe("revenue math", () => {
  it("counts only live, real, paid subscriptions once per org", () => {
    const r = computeRevenue(
      [
        sub({
          organization_id: "a",
          plan: "solo",
          updated_at: "2026-10-01",
          status: "canceled",
        }),
        sub({
          organization_id: "a",
          plan: "multi",
          recurring_amount_cents: 34900,
          updated_at: "2026-11-01",
        }),
        sub({ organization_id: "b", plan: "network", environment: "sandbox" }),
        sub({ organization_id: "c", plan: "network", org_is_test: true }),
        sub({
          organization_id: "d",
          plan: "network",
          stripe_subscription_id: null,
        }),
        sub({ organization_id: "e", plan: "free", status: "trialing" }),
        sub({ organization_id: "f", plan: "solo", status: "trialing" }),
      ],
      DEFAULT_SETTINGS,
    );
    expect(r.paidCustomers).toBe(1);
    expect(r.mrr).toBe(349);
    expect(r.arr).toBe(4188);
    expect(r.paidTrialing).toBe(1);
  });
  it("normalizes annual plans to monthly", () => {
    const r = computeRevenue(
      [
        sub({
          plan: "solo",
          stripe_price_id: "price_y",
          billing_interval: "year",
          recurring_amount_cents: 149000,
        }),
      ],
      { ...DEFAULT_SETTINGS, annualPriceIds: ["price_y"] },
    );
    expect(r.mrr).toBeCloseTo(1490 / 12, 2);
    expect(r.arr).toBe(1490);
  });
  it("keeps pipeline estimates separate from revenue and excludes closed stages", () => {
    expect(
      pipelineValue([
        { stage: "demo", estimated_value_cents: 418800, kind: "prospect" },
        { stage: "won", estimated_value_cents: 100000, kind: "prospect" },
        { stage: "engaged", estimated_value_cents: 50000, kind: "partner" },
      ]),
    ).toBe(4188);
  });
  it("computes the annual discount", () => {
    expect(annualDiscountPct(149, 1490)).toBe(16.7);
  });
});

describe("outreach approval", () => {
  const base = {
    status: "approved",
    subject: "Hi",
    body: "Hello",
    channel: "email",
    contact_id: null,
  };
  it("resets an approved draft to draft when its text changes", () => {
    expect(statusAfterEdit(base, { body: "Hello there" })).toBe("draft");
  });
  it("keeps approval when nothing changed", () => {
    expect(statusAfterEdit(base, { body: "Hello" })).toBe("approved");
  });
  it("refuses edits to sent messages and exports only approved messages", () => {
    expect(() =>
      statusAfterEdit({ ...base, status: "sent" }, { body: "x" }),
    ).toThrow();
    expect(canExport({ status: "draft" })).toBe(false);
    expect(canExport({ status: "approved" })).toBe(true);
    expect(canExport({ status: "sent" })).toBe(false);
  });
});

describe("onboarding milestones", () => {
  it("uses only real signals", () => {
    const s = {
      createdAt: "2026-11-20T00:00:00Z",
      members: 1,
      invites: 0,
      cycles: 0,
      trendRows: 0,
      goals: 0,
      tasks: 0,
      paid: false,
    };
    const m = milestoneState(s, new Date("2026-11-24T12:00:00Z")); // day 5
    expect(m.find((x) => x.day === 3)?.overdue).toBe(true);
    expect(m.find((x) => x.day === 5)?.due).toBe(true);
    expect(m.find((x) => x.day === 1)?.met).toBe(true);
  });
});

describe("CSV", () => {
  it("escapes quotes and blocks spreadsheet formulas", () => {
    expect(toCsv([{ a: '=HYPERLINK("x")', b: "x,y" }])).toBe(
      `a,b\n"'=HYPERLINK(""x"")","x,y"`,
    );
  });
  it("parses pasted research", () => {
    expect(parseCsv('Name,State,Sites\n"Clinic, Inc",GA,3\n')).toEqual([
      { name: "Clinic, Inc", state: "GA", sites: "3" },
    ]);
  });
});

describe("operational revenue edge cases", () => {
  it("keeps the live subscription when a newer sandbox record exists", () => {
    const r = computeRevenue(
      [sub({}), sub({ environment: "sandbox", updated_at: "2026-11-28" })],
      DEFAULT_SETTINGS,
    );
    expect(r.paidCustomers).toBe(1);
    expect(r.mrr).toBe(149);
  });
  it("marks missing discount metadata unavailable instead of assuming no discount", () => {
    const row = sub({});
    delete row.discount_percent;
    expect(computeRevenue([row], DEFAULT_SETTINGS).mrr).toBeNull();
  });
  it("never assumes an unknown price is monthly or substitutes planning amounts", () => {
    const r = computeRevenue(
      [
        sub({
          billing_interval: null,
          recurring_amount_cents: null,
          stripe_price_id: "price_unknown",
        }),
      ],
      DEFAULT_SETTINGS,
    );
    expect(r.mrr).toBeNull();
    expect(r.arr).toBeNull();
    expect(r.unknown).toBe(1);
    expect(r.paidCustomers).toBe(1);
  });
  it("recognizes verified annual lookup keys but still requires actual amounts", () => {
    const r = computeRevenue(
      [
        sub({
          billing_interval: null,
          stripe_price_id: "solo_annual",
          recurring_amount_cents: 149000,
        }),
      ],
      DEFAULT_SETTINGS,
    );
    expect(r.arr).toBe(1490);
    expect(r.customers[0]?.annual).toBe(true);
  });
  it("counts the yearly health center price (solo_center_annual) as $1,788 a year", () => {
    const r = computeRevenue(
      [
        sub({
          billing_interval: null,
          stripe_price_id: "solo_center_annual",
          recurring_amount_cents: 178800,
        }),
      ],
      DEFAULT_SETTINGS,
    );
    expect(r.arr).toBe(1788);
    expect(r.mrr).toBe(149);
    expect(r.customers[0]?.annual).toBe(true);
    expect(DEFAULT_SETTINGS.annualTotals.solo).toBe(1788);
  });
  it("uses a newer cancellation instead of an older paid record", () => {
    const r = computeRevenue(
      [sub({}), sub({ status: "canceled", updated_at: "2026-11-28" })],
      DEFAULT_SETTINGS,
    );
    expect(r.mrr).toBe(0);
    expect(r.paidCustomers).toBe(0);
  });
  it("excludes unknown test flags, archived orgs and non-USD amounts", () => {
    expect(
      computeRevenue(
        [
          sub({ org_is_test: null }),
          sub({ organization_id: "a", org_archived: true }),
        ],
        DEFAULT_SETTINGS,
      ).paidCustomers,
    ).toBe(0);
    expect(
      computeRevenue([sub({ currency: "eur" })], DEFAULT_SETTINGS).mrr,
    ).toBeNull();
  });
  it("deduplicates shared Stripe subscription IDs across malformed org rows", () => {
    expect(
      computeRevenue(
        [
          sub({}),
          sub({ organization_id: "a", stripe_subscription_id: "sub_o1" }),
        ],
        DEFAULT_SETTINGS,
      ).paidCustomers,
    ).toBe(1);
  });
  it("normalizes monthly percentage discounts and annual fixed discounts", () => {
    expect(
      computeRevenue([sub({ discount_percent: 20 })], DEFAULT_SETTINGS).mrr,
    ).toBe(119.2);
    expect(
      computeRevenue(
        [
          sub({
            billing_interval: "year",
            recurring_amount_cents: 149000,
            discount_amount_cents: 14900,
          }),
        ],
        DEFAULT_SETTINGS,
      ).arr,
    ).toBe(1341);
  });
  it("excludes cancellation-at-period-end and past dates from renewal reminders", () => {
    const now = new Date("2026-11-28T20:47:00Z");
    expect(renewalInWindow("2026-11-27T00:00:00Z", now)).toBe(false);
    expect(renewalInWindow("2026-12-01T00:00:00Z", now)).toBe(true);
    expect(
      computeRevenue(
        [sub({ cancel_at_period_end: true, current_period_end: "2026-12-01" })],
        DEFAULT_SETTINGS,
      ).customers[0]?.renewsAt,
    ).toBeNull();
  });
});
describe("safe daily priorities and imports", () => {
  it("excludes opted-out and closed leads and reports missing actions and stale records", () => {
    const base = {
      id: "a",
      stage: "identified",
      opted_out_at: null,
      next_action: null,
      next_action_due: null,
      updated_at: "2026-11-01",
    };
    const r = dailyPriorities(
      [
        base,
        { ...base, id: "b", opted_out_at: "2026-11-20" },
        { ...base, id: "c", stage: "won" },
      ],
      new Date("2026-11-28T00:00:00Z"),
    );
    expect(r.missing.map((p) => p.id)).toEqual(["a"]);
    expect(r.stale.map((p) => p.id)).toEqual(["a"]);
  });
  it("blocks whitespace-prefixed CSV formulas and dangerous header names", () => {
    expect(toCsv([{ "=cmd": '  =HYPERLINK("x")' }])).toContain("'=cmd");
    expect(toCsv([{ a: "  +cmd" }])).toBe("a\n'  +cmd");
    expect(() => parseCsv("name,name\na,b")).toThrow(/unique/);
    expect(() => parseCsv("name,constructor\na,b")).toThrow();
    expect(() => parseCsv('name\n"open')).toThrow(/unclosed/);
  });
  it("rejects script links and preserves valid evidence links", () => {
    expect(safeWebUrl("javascript:alert(1)")).toBeNull();
    expect(safeWebUrl("data:text/html,x")).toBeNull();
    expect(safeWebUrl("https://data.hrsa.gov/")).toBe("https://data.hrsa.gov/");
  });
  it("uses the local calendar date for next-action due dates", () => {
    const d = new Date(2026, 10, 28, 23, 59);
    expect(todayIso(d)).toBe("2026-11-28");
  });
});

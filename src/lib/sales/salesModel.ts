// Sales Command Center rules. Pure functions shared by the admin page, server functions and tests.

export const STAGES = [
  "identified", "researched", "contacted", "engaged", "qualified",
  "demo", "trial", "procurement", "won", "lost", "nurture",
] as const;
export type Stage = (typeof STAGES)[number];
export const OPEN_STAGES: Stage[] = ["identified", "researched", "contacted", "engaged", "qualified", "demo", "trial", "procurement"];

export const SOUTHEAST_STATES = ["AL", "FL", "GA", "KY", "MS", "NC", "SC", "TN"]; // HHS Region IV
export const HRSA_DIRECTORY_URL = "https://findahealthcenter.hrsa.gov/";
export const HRSA_DATA_URL = "https://data.hrsa.gov/data/reports/datagrid?gridName=FQHCs";
export const MILESTONE_DAYS = [1, 2, 3, 5, 7, 10, 14] as const;

export type InboundSource = "contact_submissions" | "readiness_submissions" | "playbook_leads" | "store_waitlist_signups" | "trial";
export const SOURCE_LABEL: Record<InboundSource, string> = {
  contact_submissions: "Contact form",
  readiness_submissions: "Readiness check",
  playbook_leads: "Playbook download",
  store_waitlist_signups: "Store waitlist",
  trial: "Trial signup",
};

export interface InboundRecord {
  source: InboundSource;
  sourceId: string;
  email: string | null;
  name: string | null;
  organization: string | null;
  role: string | null;
  state: string | null;
  sites: string | null;
  detail: string | null;
  createdAt: string;
  optedOut: boolean;
}

export interface InboundGroup {
  key: string;
  email: string | null;
  name: string | null;
  organization: string | null;
  firstSeen: string;
  lastSeen: string;
  optedOut: boolean;
  records: InboundRecord[];
}

export function normalizeEmail(email: string | null | undefined): string | null {
  const e = (email ?? "").trim().toLowerCase();
  return e.includes("@") ? e : null;
}

/** Groups inbound records by normalized email. Records are kept as-is; nothing is merged or dropped. */
export function groupInbound(records: InboundRecord[]): InboundGroup[] {
  const groups = new Map<string, InboundGroup>();
  for (const r of records) {
    const email = normalizeEmail(r.email);
    const key = email ?? `${r.source}:${r.sourceId}`;
    const g = groups.get(key);
    if (!g) {
      groups.set(key, {
        key, email, name: r.name, organization: r.organization,
        firstSeen: r.createdAt, lastSeen: r.createdAt, optedOut: r.optedOut, records: [r],
      });
      continue;
    }
    g.records.push(r);
    if (r.createdAt < g.firstSeen) g.firstSeen = r.createdAt;
    if (r.createdAt > g.lastSeen) g.lastSeen = r.createdAt;
    g.name = g.name || r.name;
    g.organization = g.organization || r.organization;
    g.optedOut = g.optedOut || r.optedOut;
  }
  for (const g of groups.values()) g.records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return [...groups.values()].sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
}

// ICP scoring. Unknown facts score nothing and are listed, never guessed.
export type Fact = boolean | null;
export interface IcpInput { state: string | null; siteCount: number | null; isFqhc: boolean | null; hasVerifiedDecisionMaker: boolean | null }
export interface IcpResult { score: number; maxKnown: number; unknowns: string[]; factors: { label: string; weight: number; met: Fact }[] }

export function icpScore(i: IcpInput): IcpResult {
  const st = i.state?.trim().toUpperCase() || null;
  const factors = [
    { label: "FQHC or look-alike", weight: 30, met: i.isFqhc },
    { label: "Southeast state", weight: 25, met: st ? SOUTHEAST_STATES.includes(st) : null },
    { label: "2 to 5 sites", weight: 30, met: i.siteCount == null ? null : i.siteCount >= 2 && i.siteCount <= 5 },
    { label: "Verified decision maker", weight: 15, met: i.hasVerifiedDecisionMaker },
  ] as { label: string; weight: number; met: Fact }[];
  const score = factors.reduce((s, f) => s + (f.met === true ? f.weight : 0), 0);
  const maxKnown = factors.reduce((s, f) => s + (f.met === null ? 0 : f.weight), 0);
  return { score, maxKnown, unknowns: factors.filter((f) => f.met === null).map((f) => f.label), factors };
}

// Pricing assumptions (editable in Setup).
export interface SalesSettings {
  prices: { solo: number; multi: number; network: number };
  annualTotals: { solo: number; multi: number; network: number };
  annualPriceIds: string[];
  targets: { founding: number; customers2027: number; arr2027: number };
  weekly: { prospectsResearched: number; outreachApproved: number; conversations: number; demos: number };
  checklist: Record<string, boolean>;
}
export const LAUNCH_CHECKLIST = [
  "Stripe live mode confirmed with one real test purchase refunded",
  "Trial signup reported as a Google Ads conversion",
  "Demo booking link on the Demo page",
  "Pricing page matches current plan prices",
  "Founding customer offer written and approved",
  "First 25 southeast FQHCs researched with sources",
  "Opt-out wording added to outreach templates",
  "Day 1 to 14 onboarding check-ins scheduled",
];
export const DEFAULT_SETTINGS: SalesSettings = {
  prices: { solo: 149, multi: 349, network: 699 },
  annualTotals: { solo: 1490, multi: 3490, network: 6990 },
  annualPriceIds: [],
  targets: { founding: 3, customers2027: 25, arr2027: 90000 },
  weekly: { prospectsResearched: 10, outreachApproved: 10, conversations: 3, demos: 1 },
  checklist: {},
};
export function mergeSettings(v: Partial<SalesSettings> | null | undefined): SalesSettings {
  return {
    prices: { ...DEFAULT_SETTINGS.prices, ...(v?.prices ?? {}) },
    annualTotals: { ...DEFAULT_SETTINGS.annualTotals, ...(v?.annualTotals ?? {}) },
    annualPriceIds: v?.annualPriceIds ?? [],
    targets: { ...DEFAULT_SETTINGS.targets, ...(v?.targets ?? {}) },
    weekly: { ...DEFAULT_SETTINGS.weekly, ...(v?.weekly ?? {}) },
    checklist: v?.checklist ?? {},
  };
}
export function annualDiscountPct(monthly: number, annualTotal: number): number {
  if (!monthly) return 0;
  return Math.round((1 - annualTotal / (monthly * 12)) * 1000) / 10;
}

// Revenue from live Stripe subscriptions only.
export interface SubRow {
  organization_id: string;
  plan: string | null;
  status: string;
  environment: string | null;
  stripe_subscription_id: string | null;
  stripe_price_id: string | null;
  current_period_end: string | null;
  updated_at: string | null;
  org_is_test: boolean | null;
  org_name?: string | null;
}
export interface RevenueResult {
  mrr: number; arr: number; paidCustomers: number; paidTrialing: number;
  customers: { organizationId: string; name: string | null; plan: string; monthly: number; annual: boolean; renewsAt: string | null }[];
  excluded: number;
}
export function computeRevenue(rows: SubRow[], s: SalesSettings): RevenueResult {
  const eligible = rows.filter((r) => r.environment === "live" && !!r.stripe_subscription_id && r.org_is_test !== true
    && !!r.plan && r.plan !== "free");
  const latest = new Map<string, SubRow>();
  for (const r of eligible) {
    const cur = latest.get(r.organization_id);
    if (!cur || (r.updated_at ?? "") > (cur.updated_at ?? "")) latest.set(r.organization_id, r);
  }
  const customers: RevenueResult["customers"] = [];
  let paidTrialing = 0;
  for (const r of latest.values()) {
    if (r.status === "trialing") { paidTrialing++; continue; }
    if (r.status !== "active" && r.status !== "past_due") continue;
    const plan = r.plan as keyof SalesSettings["prices"];
    const annual = !!r.stripe_price_id && s.annualPriceIds.includes(r.stripe_price_id);
    const monthly = annual ? (s.annualTotals[plan] ?? 0) / 12 : s.prices[plan] ?? 0;
    customers.push({ organizationId: r.organization_id, name: r.org_name ?? null, plan: r.plan!, monthly, annual, renewsAt: r.current_period_end });
  }
  const rawMrr = customers.reduce((a, c) => a + c.monthly, 0);
  const mrr = Math.round(rawMrr * 100) / 100;
  return { mrr, arr: Math.round(rawMrr * 12 * 100) / 100, paidCustomers: customers.length, paidTrialing, customers, excluded: rows.length - eligible.length };
}

export function pipelineValue(prospects: { stage: string; estimated_value_cents: number | null; kind: string }[]) {
  return prospects
    .filter((p) => p.kind === "prospect" && OPEN_STAGES.includes(p.stage as Stage))
    .reduce((a, p) => a + (p.estimated_value_cents ?? 0), 0) / 100;
}

// Outreach review: mirrors the database guard so the UI can warn before saving.
export interface DraftLike { status: string; subject: string | null; body: string; channel: string; contact_id: string | null }
export function statusAfterEdit(before: DraftLike, after: Partial<DraftLike>): string {
  const changed = (["subject", "body", "channel", "contact_id"] as const).some((k) => k in after && after[k] !== before[k]);
  if (!changed) return before.status;
  if (before.status === "sent") throw new Error("A message already recorded as sent cannot be edited");
  return "draft";
}
export function canExport(d: { status: string }) { return d.status === "approved" || d.status === "sent"; }

// Onboarding milestones from real signals only.
export interface OrgSignals { createdAt: string; members: number; invites: number; cycles: number; trendRows: number; goals: number; tasks: number; paid: boolean }
export const MILESTONES: { day: number; label: string; met: (s: OrgSignals) => boolean }[] = [
  { day: 1, label: "Workspace created", met: () => true },
  { day: 2, label: "Teammate invited", met: (s) => s.invites > 0 || s.members > 1 },
  { day: 3, label: "First PDSA cycle", met: (s) => s.cycles > 0 },
  { day: 5, label: "UDS data entered", met: (s) => s.trendRows > 0 },
  { day: 7, label: "Measure goals set", met: (s) => s.goals > 0 },
  { day: 10, label: "Tasks assigned", met: (s) => s.tasks > 0 },
  { day: 14, label: "Subscribed", met: (s) => s.paid },
];
export function daysSince(iso: string, now: Date) { return Math.floor((now.getTime() - new Date(iso).getTime()) / 86400000) + 1; }
export function milestoneState(s: OrgSignals, now: Date) {
  const day = daysSince(s.createdAt, now);
  return MILESTONES.map((m) => {
    const met = m.met(s);
    return { day: m.day, label: m.label, met, overdue: !met && day > m.day, due: !met && day === m.day };
  });
}
export function isActivated(s: OrgSignals) { return s.cycles > 0; }

// CSV with formula-injection protection.
export function toCsv(rows: Record<string, unknown>[], columns?: string[]): string {
  const cols = columns ?? [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const cell = (v: unknown) => {
    let s = v == null ? "" : Array.isArray(v) ? v.join("; ") : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n");
}

/** Parses pasted CSV (header row required) for manual research import. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cur); cur = "";
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cur += ch;
  }
  row.push(cur);
  if (row.some((c) => c.trim())) rows.push(row);
  const [head, ...body] = rows;
  if (!head) return [];
  const keys = head.map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
}

export function isOverdue(due: string | null, today: string) { return !!due && due < today; }
export function todayIso(now = new Date()) { return now.toISOString().slice(0, 10); }

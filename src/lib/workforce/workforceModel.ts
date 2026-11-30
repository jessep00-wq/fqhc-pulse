export type Destination =
  | "sales"
  | "inbound"
  | "outreach"
  | "accounts"
  | "marketing"
  | "billing"
  | "terms";
export type Evidence<T> = {
  source: string;
  checkedAt: string;
} & ({ status: "checked"; data: T } | { status: "unavailable"; error: string });
export type SalesFacts = {
  open: number;
  overdue: number;
  missingAction: number;
  review: number;
  suppressed: number;
};
export type InboundFacts = { eligible: number; suppressed: number };
export type AccountFacts = {
  onboarding: number;
  overdueMilestones: number;
  paying: number;
  mrr: number | null;
  arr: number | null;
};
export type MarketingFacts = { draft: number; ready: number };
export type WorkforceFacts = {
  sales: Evidence<SalesFacts>;
  inbound: Evidence<InboundFacts>;
  accounts: Evidence<AccountFacts>;
  marketing: Evidence<MarketingFacts>;
};
export const MANUAL_BASELINE = {
  date: "2026-11-29 America/Chicago",
  paying: 0,
  revenue: 0,
  source: "Founder confirmation, not billing verification",
} as const;
export const DOCUMENT_REVIEW_DATE = "2026-11-30";
export const AUDIT_DATE = "2026-11-28";
export type Priority = {
  title: string;
  action: string;
  destination: Destination;
  source: string;
};

export function workforcePriorities(f: WorkforceFacts): Priority[] {
  const priorities: Priority[] = [];
  for (const source of Object.values(f)) {
    if (source.status === "unavailable")
      priorities.push({
        title: `${source.source} unavailable`,
        action: "Retry the evidence refresh before acting on this source.",
        destination: source === f.marketing ? "marketing" : "sales",
        source: source.source,
      });
  }
  priorities.push({
    title: "Sales database safeguards await recovery decision",
    action:
      "Backup timestamp and downloaded export are founder-confirmed. Scoped repair is not applied; resolve recovery test/risk acceptance and final preflight. No sending is authorized.",
    destination: "sales",
    source:
      "docs/sales-repair-recovery.md, reviewed 2026-11-30; no shared migration applied",
  });
  priorities.push({
    title: "Terms section 5 conflicts with the no-PHI boundary",
    action:
      "Obtain legal review before changing public policies or promising a separate agreement.",
    destination: "terms",
    source: "src/pages/TermsOfService.tsx, reviewed 2026-11-30",
  });
  if (f.sales.status === "checked") {
    const s = f.sales.data;
    if (s.overdue)
      priorities.push({
        title: `${s.overdue} overdue sales actions or tasks`,
        action:
          "Review overdue work in Today. Suppressed prospects are excluded.",
        destination: "sales",
        source: f.sales.source,
      });
    if (s.review)
      priorities.push({
        title: `${s.review} outreach drafts await review`,
        action:
          "Review drafts only. Workforce HQ cannot approve, export or send.",
        destination: "outreach",
        source: f.sales.source,
      });
    if (s.missingAction)
      priorities.push({
        title: `${s.missingAction} open prospects need a next action or date`,
        action: "Choose the next action in the existing pipeline.",
        destination: "sales",
        source: f.sales.source,
      });
  }
  if (f.inbound.status === "checked" && f.inbound.data.eligible)
    priorities.push({
      title: `${f.inbound.data.eligible} unsuppressed inbound groups need review`,
      action: "Review original sources without promoting or merging them.",
      destination: "inbound",
      source: f.inbound.source,
    });
  if (f.accounts.status === "checked" && f.accounts.data.overdueMilestones)
    priorities.push({
      title: `${f.accounts.data.overdueMilestones} overdue onboarding milestones`,
      action: "Review actual activity and existing check-ins.",
      destination: "accounts",
      source: f.accounts.source,
    });
  if (f.marketing.status === "checked" && f.marketing.data.draft)
    priorities.push({
      title: `${f.marketing.data.draft} LinkedIn drafts await review`,
      action:
        "Open the existing approval queue. Nothing is published by this refresh.",
      destination: "marketing",
      source: f.marketing.source,
    });
  return priorities;
}

export const WORKFORCE_CAPABILITIES = {
  reads: true,
  modelCalls: false,
  writes: false,
  sends: false,
  promotion: false,
  schedules: false,
} as const;

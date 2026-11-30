export const GOVERNANCE_IDS = [
  "msa-order-form",
  "founding-customer-addendum",
  "network-licensing-addendum",
  "subscription-cancellation-refund",
  "no-phi-acceptable-use",
  "terms-redline",
  "privacy-draft",
  "data-processing-addendum",
  "internal-security",
  "incident-accidental-phi",
  "backup-continuity",
  "vendor-register",
  "ai-governance-risk",
  "corporate-records",
] as const;
export type GovernanceId = (typeof GOVERNANCE_IDS)[number];
export type GovernanceEntry = {
  id: GovernanceId;
  title: string;
  status: "Draft, review required";
  owner: string;
  source: string;
  reviewedAt: string;
  evidence: string;
};

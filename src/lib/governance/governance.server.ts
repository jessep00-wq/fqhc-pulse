// Private documents are imported only into the server, never a route/client module.
import msa from "../../../docs/business-governance/msa-order-form.md?raw";
import founding from "../../../docs/business-governance/founding-customer-addendum.md?raw";
import network from "../../../docs/business-governance/network-licensing-addendum.md?raw";
import subscription from "../../../docs/business-governance/subscription-cancellation-refund.md?raw";
import aup from "../../../docs/business-governance/no-phi-acceptable-use.md?raw";
import terms from "../../../docs/business-governance/terms-redline.md?raw";
import privacy from "../../../docs/business-governance/privacy-draft.md?raw";
import dpa from "../../../docs/business-governance/data-processing-addendum.md?raw";
import security from "../../../docs/business-governance/internal-security.md?raw";
import incident from "../../../docs/business-governance/incident-accidental-phi.md?raw";
import backup from "../../../docs/business-governance/backup-continuity.md?raw";
import vendors from "../../../docs/business-governance/vendor-register.md?raw";
import ai from "../../../docs/business-governance/ai-governance-risk.md?raw";
import corporate from "../../../docs/business-governance/corporate-records.md?raw";
import type { GovernanceId, GovernanceEntry } from "./governanceModel";

const documents: Record<
  GovernanceId,
  { title: string; text: string; evidence: string }
> = {
  "msa-order-form": {
    title: "SaaS MSA and order form",
    text: msa,
    evidence: "Published plan catalog; legal provider and signers unverified",
  },
  "founding-customer-addendum": {
    title: "Founding health centers",
    text: founding,
    evidence: "Existing pricing program; no signed enrollment evidence",
  },
  "network-licensing-addendum": {
    title: "PCA / HCCN licensing",
    text: network,
    evidence:
      "Existing published member-center fees; membership and authority unknown",
  },
  "subscription-cancellation-refund": {
    title: "Subscription, cancellation and refunds",
    text: subscription,
    evidence:
      "Existing trial and plan source; refund/cancellation policy not adopted",
  },
  "no-phi-acceptable-use": {
    title: "No-PHI acceptable use",
    text: aup,
    evidence: "Existing no-PHI/no-BAA boundary; proposed replacement text",
  },
  "terms-redline": {
    title: "Terms redline",
    text: terms,
    evidence: "Public Terms section 5 conflict; public file unchanged",
  },
  "privacy-draft": {
    title: "Privacy notice draft",
    text: privacy,
    evidence:
      "Existing public notice; actual vendor/retention review incomplete",
  },
  "data-processing-addendum": {
    title: "Non-PHI privacy / DPA terms",
    text: dpa,
    evidence:
      "Non-PHI business data; legal applicability and transfers unverified",
  },
  "internal-security": {
    title: "Internal security policy",
    text: security,
    evidence:
      "Dated source/audit review; not certification or live-health evidence",
  },
  "incident-accidental-phi": {
    title: "Incident and accidental PHI runbook",
    text: incident,
    evidence: "Proposed containment; no exercise or response SLA verified",
  },
  "backup-continuity": {
    title: "Backup and continuity",
    text: backup,
    evidence:
      "Platform documentation; snapshot/export/restore evidence missing",
  },
  "vendor-register": {
    title: "Vendors and subprocessors",
    text: vendors,
    evidence:
      "Existing integrations; contracts, regions, permissions unverified",
  },
  "ai-governance-risk": {
    title: "AI governance and risks",
    text: ai,
    evidence:
      "Existing AI helper; new model budgets unverified, execution disabled",
  },
  "corporate-records": {
    title: "Corporate, IP and operating records",
    text: corporate,
    evidence:
      "Sole founder confirmation; official entity/IP/insurance/banking records unknown",
  },
};
export function governanceRegister(): GovernanceEntry[] {
  return Object.entries(documents).map(([id, doc]) => ({
    id: id as GovernanceId,
    title: doc.title,
    status: "Draft, review required",
    owner:
      "Jessica Smith; qualified review required, reviewer not retained by this draft",
    source: `docs/business-governance/${id}.md`,
    reviewedAt: "2026-11-30",
    evidence: doc.evidence,
  }));
}
export function governanceDocument(id: GovernanceId) {
  return {
    id,
    title: documents[id].title,
    text: documents[id].text,
    reviewedAt: "2026-11-30",
  };
}

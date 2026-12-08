// Single source of truth for the public plan catalog. Both /pricing and the
// signup plan-summary card read from here so displayed prices can never drift.
//
// Self-serve sells one plan: one health center, billed yearly. The older
// per-site plans stay in LEGACY_PLANS only so links and subscriptions created
// before the change still describe what they actually charge.

export type Billing = "monthly" | "annual";
export type PlanId = "solo" | "multi" | "network";

export interface PlanFeature {
  text: string;
}

export interface Plan {
  id: PlanId;
  name: string;
  description: string;
  /** Displayed monthly price when billed monthly. */
  monthlyPrice: number;
  /** Displayed effective monthly price when billed annually. */
  annualMonthlyPrice: number;
  /** Total charged once per year on annual billing. */
  annualTotal: number;
  features: PlanFeature[];
}

/** Stripe lookup key of the only price self-serve checkout sells. */
export const CURRENT_LOOKUP_KEY = "solo_center_annual";

export const HEALTH_CENTER_PLAN: Plan = {
  id: "solo",
  name: "Health Center",
  description: "One health center, all of its sites.",
  monthlyPrice: 149,
  annualMonthlyPrice: 149,
  annualTotal: 1788,
  features: [
    { text: "Every site of your health center" },
    { text: "Unlimited users: MAs, RNs, providers, QI staff" },
    { text: "Unlimited PDSA cycles" },
    { text: "UDS measure dashboards and SPC charts" },
    { text: "Cross-site comparison dashboard" },
    { text: "HRSA Audit Binder export" },
    { text: "Board report PDF export" },
    { text: "QI/QA committee and board reports" },
    { text: "Email support" },
  ],
};

/** The public catalog: a single plan. */
export const PLANS: Plan[] = [HEALTH_CENTER_PLAN];

/** Plans sold before the single-price change. Never shown on /pricing. */
const LEGACY_PLANS: Plan[] = [
  {
    id: "solo",
    name: "Solo Clinic",
    description: "One site, unlimited everything else.",
    monthlyPrice: 149,
    annualMonthlyPrice: 124,
    annualTotal: 1490,
    features: [],
  },
  {
    id: "multi",
    name: "Multi-Site",
    description: "For health centers with 2 to 5 locations.",
    monthlyPrice: 349,
    annualMonthlyPrice: 291,
    annualTotal: 3490,
    features: [],
  },
  {
    id: "network",
    name: "Health Center Network",
    description: "For one health center with 6 or more sites.",
    monthlyPrice: 699,
    annualMonthlyPrice: 582,
    annualTotal: 6990,
    features: [],
  },
];

export const TRIAL_DAYS = 14;

export const usd = (amount: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);

export interface PlanSelection {
  plan: Plan;
  billing: Billing;
  /** The Stripe lookup key for the selection. */
  lookupKey: string;
  /** Price shown per month for the chosen billing cycle. */
  monthlyDisplay: string;
  /** e.g. "$1,788 billed yearly after trial". */
  billingTiming: string;
}

const currentSelection = (): PlanSelection => ({
  plan: HEALTH_CENTER_PLAN,
  billing: "annual",
  lookupKey: CURRENT_LOOKUP_KEY,
  monthlyDisplay: `${usd(HEALTH_CENTER_PLAN.annualMonthlyPrice)}/month`,
  billingTiming: `${usd(HEALTH_CENTER_PLAN.annualTotal)} billed yearly after trial`,
});

/**
 * Validate `?plan=&billing=` query params against the catalog. The current
 * key ("solo_center_annual") and a bare "solo" give the Health Center plan.
 * Older keys ("multi_annual", "solo_monthly") and bare "multi" / "network"
 * still resolve to the plan they charge for, so old signup links never show a
 * price that differs from their checkout. Returns null for anything else.
 */
export function parsePlanSelection(
  planParam: string | null | undefined,
  billingParam: string | null | undefined,
): PlanSelection | null {
  if (!planParam) return null;
  const raw = planParam.trim().toLowerCase();
  const billingGiven = billingParam?.trim().toLowerCase();

  if (raw === CURRENT_LOOKUP_KEY) return currentSelection();
  if (raw === "solo" && (!billingGiven || billingGiven === "annual")) return currentSelection();

  const [idPart, billingPart, extra] = raw.split("_");
  if (extra !== undefined) return null;
  const plan = LEGACY_PLANS.find((p) => p.id === idPart);
  if (!plan) return null;

  const billingRaw = billingGiven ?? billingPart ?? "monthly";
  if (billingRaw !== "monthly" && billingRaw !== "annual") return null;
  const billing: Billing = billingRaw;

  const monthly = billing === "annual" ? plan.annualMonthlyPrice : plan.monthlyPrice;
  return {
    plan,
    billing,
    lookupKey: `${plan.id}_${billing}`,
    monthlyDisplay: `${usd(monthly)}/month`,
    billingTiming:
      billing === "annual"
        ? `${usd(plan.annualTotal)} annually after trial`
        : `${usd(plan.monthlyPrice)} monthly after trial`,
  };
}

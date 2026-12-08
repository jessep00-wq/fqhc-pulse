// Plan → monthly USD cents. Source of truth for admin MRR/ARR calculations.
// Self-serve sells one price: solo_center_annual, $1,788 a year per health
// center, which is the solo figure below ($149 a month equivalent). Multi and
// Network stay for subscribers on the older plans ($349 / $699 a month).
export const PLAN_MONTHLY_CENTS: Record<string, number> = {
  solo: 14900,
  multi: 34900,
  network: 69900,
};

/** Yearly charge in USD cents for yearly Stripe lookup keys. */
export const PRICE_YEARLY_CENTS: Record<string, number> = {
  solo_center_annual: 178800,
  solo_annual: 149000,
  multi_annual: 349000,
  network_annual: 699000,
};

export const PAID_PLANS = ["solo", "multi", "network"] as const;
export type PaidPlan = (typeof PAID_PLANS)[number];

export function planMonthly(plan: string | null | undefined): number {
  if (!plan) return 0;
  return PLAN_MONTHLY_CENTS[plan] ?? 0;
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export function planLabel(plan: string | null | undefined): string {
  if (!plan) return "Free";
  return plan.charAt(0).toUpperCase() + plan.slice(1);
}

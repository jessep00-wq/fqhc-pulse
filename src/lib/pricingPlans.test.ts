import { describe, expect, it } from "vitest";
import { CURRENT_LOOKUP_KEY, PLANS, parsePlanSelection } from "./pricingPlans";

describe("public plan catalog", () => {
  it("shows one plan: Health Center at $1,788 a year ($149 a month equivalent)", () => {
    expect(PLANS).toHaveLength(1);
    const plan = PLANS[0];
    expect(plan?.id).toBe("solo");
    expect(plan?.name).toBe("Health Center");
    expect(plan?.annualTotal).toBe(1788);
    expect(plan?.annualMonthlyPrice).toBe(149);
    expect(CURRENT_LOOKUP_KEY).toBe("solo_center_annual");
  });

  it("resolves the new key and a bare solo to the yearly Health Center price", () => {
    for (const key of ["solo_center_annual", "solo"]) {
      const s = parsePlanSelection(key, null);
      expect(s?.lookupKey).toBe("solo_center_annual");
      expect(s?.billing).toBe("annual");
      expect(s?.monthlyDisplay).toBe("$149/month");
      expect(s?.billingTiming).toBe("$1,788 billed yearly after trial");
    }
  });

  it("keeps old keys describing the price they actually charge", () => {
    expect(parsePlanSelection("solo_annual", "annual")?.billingTiming).toBe(
      "$1,490 annually after trial",
    );
    expect(parsePlanSelection("solo_monthly", null)?.lookupKey).toBe("solo_monthly");
    expect(parsePlanSelection("multi_annual", null)?.lookupKey).toBe("multi_annual");
    expect(parsePlanSelection("network", "monthly")?.billingTiming).toBe(
      "$699 monthly after trial",
    );
  });

  it("rejects unknown plans and billing values", () => {
    expect(parsePlanSelection("enterprise", null)).toBeNull();
    expect(parsePlanSelection("multi", "weekly")).toBeNull();
    expect(parsePlanSelection("solo_center_monthly", null)).toBeNull();
    expect(parsePlanSelection(null, null)).toBeNull();
  });
});

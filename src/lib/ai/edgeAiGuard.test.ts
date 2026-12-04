/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  authorizeAi,
  reserveAiRun,
} from "../../../supabase/functions/_shared/ai-guard-core";
import { hasPatientIdentifier } from "../../../supabase/functions/_shared/phi";

interface FixtureOptions {
  org?: string | null;
  profileError?: boolean;
  roleError?: boolean;
  roles?: unknown[];
  readable?: unknown;
  accessError?: boolean;
  flags?: unknown[];
  flagError?: boolean;
  counts?: unknown[];
  countErrors?: boolean[];
  cap?: unknown;
  capError?: boolean;
}

function fixture(opts: FixtureOptions = {}) {
  let runQuery = 0;
  const rpc = vi.fn(async () => ({
    data: Object.prototype.hasOwnProperty.call(opts, "readable") ? opts.readable : true,
    error: opts.accessError ? { message: "offline" } : null,
  }));
  const supabase = {
    rpc,
    from: (table: string) => {
      const b: any = {
        select: () => b,
        eq: () => b,
        maybeSingle: async () => ({
          data: { organization_id: Object.prototype.hasOwnProperty.call(opts, "org") ? opts.org : "o1" },
          error: opts.profileError ? { message: "offline" } : null,
        }),
        then: (resolve: any) => resolve({
          data: (opts.roles ?? []).map((role) => ({ role })),
          error: opts.roleError ? { message: "offline" } : null,
        }),
      };
      return b;
    },
  };
  const admin = {
    from: (table: string) => {
      const index = table === "ai_runs" ? runQuery++ : -1;
      const b: any = {
        select: () => b,
        eq: () => b,
        gte: () => b,
        or: () => b,
        maybeSingle: async () => ({
          data: opts.cap === undefined ? null : { daily_run_cap: opts.cap },
          error: opts.capError ? { message: "offline" } : null,
        }),
        then: (resolve: any) => table === "feature_flags"
          ? resolve({ data: opts.flags ?? [], error: opts.flagError ? { message: "offline" } : null })
          : resolve({
              count: (opts.counts ?? [0, 0])[index],
              error: opts.countErrors?.[index] ? { message: "offline" } : null,
            }),
      };
      return b;
    },
  };
  return { supabase, admin, rpc };
}

const call = (opts: FixtureOptions = {}, guardOpts = { flagKey: "pilot" }) => {
  const { supabase, admin } = fixture(opts);
  return authorizeAi(supabase, admin, "u1", guardOpts);
};
const enabled = { flags: [{ organization_id: "o1", enabled: true }] };

beforeEach(() => vi.clearAllMocks());

describe("legacy Edge AI guard", () => {
  it("denies profile, role and entitlement outages before any model path", async () => {
    expect(await call({ profileError: true })).toMatchObject({ ok: false, status: 503 });
    expect(await call({ roleError: true })).toMatchObject({ ok: false, status: 503 });
    expect(await call({ accessError: true })).toMatchObject({ ok: false, status: 503 });
    expect(await call({ readable: null })).toMatchObject({ ok: false, status: 503 });
  });
  it("denies missing workspace and locked access", async () => {
    expect(await call({ org: null })).toMatchObject({ ok: false, status: 403 });
    expect(await call({ readable: false })).toMatchObject({ ok: false, status: 402 });
  });
  it("uses the server-derived workspace and pilot flag", async () => {
    const f = fixture(enabled);
    const result = await authorizeAi(f.supabase, f.admin, "u1", { flagKey: "pilot" });
    expect(result).toMatchObject({ ok: true, ctx: { organizationId: "o1" } });
    expect(f.rpc).toHaveBeenCalledWith("org_workspace_readable", { _org_id: "o1" });
    expect(await call({ flags: [{ organization_id: "o2", enabled: true }] })).toMatchObject({ ok: false, status: 403 });
    expect(await call({ flagError: true })).toMatchObject({ ok: false, status: 503 });
    expect(await call({ flags: [{ organization_id: "o1", enabled: null }] })).toMatchObject({ ok: false, status: 503 });
  });
  it("fails closed on hourly and daily count errors, nulls and exact limits", async () => {
    expect(await call({ ...enabled, countErrors: [true, false] })).toMatchObject({ ok: false, status: 503 });
    expect(await call({ ...enabled, counts: [null, 0] })).toMatchObject({ ok: false, status: 503 });
    expect(await call({ ...enabled, counts: [60, 0] })).toMatchObject({ ok: false, status: 429 });
    expect(await call({ ...enabled, countErrors: [false, true] })).toMatchObject({ ok: false, status: 503 });
    expect(await call({ ...enabled, counts: [0, null] })).toMatchObject({ ok: false, status: 503 });
    expect(await call({ ...enabled, cap: 2, counts: [0, 2] })).toMatchObject({ ok: false, status: 429 });
    expect(await call({ ...enabled, counts: [0, 100] })).toMatchObject({ ok: false, status: 429 });
  });
  it("denies invalid limits instead of substituting the default", async () => {
    expect(await call({ ...enabled, capError: true })).toMatchObject({ ok: false, status: 503 });
    expect(await call({ ...enabled, cap: null })).toMatchObject({ ok: false, status: 503 });
    expect(await call({ ...enabled, cap: 0 })).toMatchObject({ ok: false, status: 503 });
  });
  it("makes legacy missing-role and read-only behavior explicit", async () => {
    const legacy = await call({ ...enabled, roles: [] });
    expect(legacy).toMatchObject({ ok: true, ctx: { canRunAi: true } });
    const readOnly = await call({ ...enabled, roles: ["standard_user"] });
    expect(readOnly).toMatchObject({ ok: true, ctx: { canRunAi: false } });
    expect(await call({ ...enabled, roles: [null] })).toMatchObject({ ok: false, status: 503 });
  });
  it("preserves only the intended founder and internal-support billing bypass", async () => {
    const founder = await call({ roles: ["founder_admin"], readable: false }, { allowBillingBypass: true });
    expect(founder).toMatchObject({ ok: true, ctx: { canRunAi: true } });
    const support = await call({ roles: ["internal_support"], readable: false }, { allowBillingBypass: true });
    expect(support).toMatchObject({ ok: true });
    const ordinary = await call({ roles: ["org_admin"], readable: false }, { allowBillingBypass: true });
    expect(ordinary).toMatchObject({ ok: false, status: 402 });
    const noBypass = await call({ roles: ["founder_admin"], readable: false }, {});
    expect(noBypass).toMatchObject({ ok: false, status: 402 });
  });
  it("returns null when a durable run reservation cannot be inserted", async () => {
    const admin = {
      from: () => {
        const b: any = {
          insert: () => b,
          select: () => b,
          single: async () => ({ data: null, error: { message: "offline" } }),
        };
        return b;
      },
    };
    expect(await reserveAiRun(admin, {
      organizationId: "o1", userId: "u1", featureType: "fixture",
      modelProvider: "fixture", modelName: "fixture", promptVersion: "v1",
    })).toBeNull();
  });
});

describe("legacy free-text identifier warning aid", () => {
  it("screens identifiers without claiming complete PHI detection", () => {
    expect(hasPatientIdentifier("Patient John Smith, DOB 01/02/1980")).toBe(true);
    expect(hasPatientIdentifier("MRN: 12345678")).toBe(true);
    expect(hasPatientIdentifier("A1c control is 52% at site 2")).toBe(false);
  });
});

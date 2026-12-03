import { describe, it, expect, vi, beforeEach } from "vitest";

// Isolated mocks only: no network or shared database.
const state = { flags: [] as any[], runCount: 0 };
vi.mock("@/integrations/supabase/client.server", () => {
  const q = (table: string) => {
    const b: any = {
      select: () => b, eq: () => b, gte: () => b,
      maybeSingle: async () => ({ data: null }),
      then: (r: any) => r(table === "feature_flags" ? { data: state.flags } : { count: state.runCount }),
    };
    return b;
  };
  return { supabaseAdmin: { from: q } };
});

function userClient(opts: { org?: string | null; access?: string; roles?: string[] }) {
  return {
    from: (table: string) => {
      const b: any = {
        select: () => b, eq: () => b,
        maybeSingle: async () => ({ data: { organization_id: opts.org ?? null } }),
        then: (r: any) => r({ data: (opts.roles ?? []).map((role) => ({ role })) }),
      };
      return b;
    },
    rpc: async () => ({ data: opts.access ?? "active" }),
  } as any;
}

const FLAG = "ai_specialists_pilot";
beforeEach(() => { state.flags = []; state.runCount = 0; });

describe("specialist access (resolveAiContext)", () => {
  it("denies accounts with no workspace", async () => {
    const { resolveAiContext } = await import("./ai.server");
    await expect(resolveAiContext(userClient({ org: null }), "u", FLAG)).rejects.toMatchObject({ status: 403 });
  });
  it("denies locked (unpaid) workspaces", async () => {
    const { resolveAiContext } = await import("./ai.server");
    await expect(resolveAiContext(userClient({ org: "o1", access: "locked" }), "u", FLAG)).rejects.toMatchObject({ status: 402 });
  });
  it("fails closed when the pilot flag has no row", async () => {
    const { resolveAiContext } = await import("./ai.server");
    await expect(resolveAiContext(userClient({ org: "o1" }), "u", FLAG)).rejects.toMatchObject({ status: 403 });
  });
  it("does not let another org's flag enable this org", async () => {
    state.flags = [{ organization_id: "o2", enabled: true }];
    const { resolveAiContext } = await import("./ai.server");
    await expect(resolveAiContext(userClient({ org: "o1" }), "u", FLAG)).rejects.toMatchObject({ status: 403 });
  });
  it("enforces run limits", async () => {
    state.flags = [{ organization_id: "o1", enabled: true }];
    state.runCount = 60;
    const { resolveAiContext } = await import("./ai.server");
    await expect(resolveAiContext(userClient({ org: "o1" }), "u", FLAG)).rejects.toMatchObject({ status: 429 });
  });
  it("allows a pilot org and blocks read-only roles from running", async () => {
    state.flags = [{ organization_id: "o1", enabled: true }];
    const { resolveAiContext } = await import("./ai.server");
    const ok = await resolveAiContext(userClient({ org: "o1", roles: ["org_admin"] }), "u", FLAG);
    expect(ok).toMatchObject({ organizationId: "o1", canRunAi: true });
    const ro = await resolveAiContext(userClient({ org: "o1", roles: ["viewer"] }), "u", FLAG);
    expect(ro.canRunAi).toBe(false);
  });
});

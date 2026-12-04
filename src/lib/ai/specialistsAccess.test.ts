import { beforeEach, describe, expect, it, vi } from "vitest";

// Isolated mocks only: no network, model calls or shared database.
const state = vi.hoisted(() => ({
  flags: [] as any[],
  flagError: false,
  runCounts: [0, 0] as unknown[],
  runErrors: [false, false],
  cap: "missing" as unknown,
  capError: false,
  runQuery: 0,
}));

vi.mock("@/integrations/supabase/client.server", () => {
  const q = (table: string) => {
    const queryIndex = table === "ai_runs" ? state.runQuery++ % 2 : -1;
    const b: any = {
      select: () => b,
      eq: () => b,
      gte: () => b,
      or: () => b,
      maybeSingle: async () => ({
        data: state.cap === "missing" ? null : { daily_run_cap: state.cap },
        error: state.capError ? { message: "offline" } : null,
      }),
      then: (resolve: any) => {
        if (table === "feature_flags") {
          return resolve({
            data: state.flags,
            error: state.flagError ? { message: "offline" } : null,
          });
        }
        return resolve({
          count: state.runCounts[queryIndex],
          error: state.runErrors[queryIndex] ? { message: "offline" } : null,
        });
      },
    };
    return b;
  };
  return { supabaseAdmin: { from: q } };
});

interface UserOptions {
  org?: string | null;
  profileError?: boolean;
  readable?: unknown;
  accessError?: boolean;
  roles?: unknown[];
  roleError?: boolean;
}

function userClient(opts: UserOptions = {}) {
  const rpc = vi.fn(async () => ({
    data: Object.prototype.hasOwnProperty.call(opts, "readable") ? opts.readable : true,
    error: opts.accessError ? { message: "offline" } : null,
  }));
  return {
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
  } as any;
}

const FLAG = "ai_specialists_pilot";
const enabled = () => {
  state.flags = [{ organization_id: "o1", enabled: true }];
};
const denial = async (opts: UserOptions, status: number) => {
  state.runQuery = 0;
  const { resolveAiContext } = await import("./ai.server");
  await expect(resolveAiContext(userClient(opts), "u", FLAG)).rejects.toMatchObject({ status });
};

beforeEach(() => {
  state.flags = [];
  state.flagError = false;
  state.runCounts = [0, 0];
  state.runErrors = [false, false];
  state.cap = "missing";
  state.capError = false;
  state.runQuery = 0;
});

describe("tenant AI access fails closed", () => {
  it("denies profile lookup outages instead of treating them as no workspace", async () => {
    await denial({ profileError: true }, 503);
  });
  it("denies accounts with no workspace", async () => denial({ org: null }, 403));
  it("denies locked workspaces", async () => denial({ readable: false }, 402));
  it("denies entitlement RPC errors and invalid null results", async () => {
    await denial({ accessError: true }, 503);
    await denial({ readable: null }, 503);
  });
  it("checks entitlement for the profile workspace, not a browser value", async () => {
    enabled();
    const { resolveAiContext } = await import("./ai.server");
    const client = userClient({ org: "o1" });
    await resolveAiContext(client, "u", FLAG);
    expect(client.rpc).toHaveBeenCalledWith("org_workspace_readable", { _org_id: "o1" });
  });
  it("denies role lookup errors and invalid role rows", async () => {
    await denial({ roleError: true }, 503);
    await denial({ roles: [null] }, 503);
  });
  it("fails closed when the pilot flag has no row", async () => denial({}, 403));
  it("does not let another workspace flag enable this workspace", async () => {
    state.flags = [{ organization_id: "o2", enabled: true }];
    await denial({}, 403);
  });
  it("denies flag outages and invalid flag values", async () => {
    state.flagError = true;
    await denial({}, 503);
    state.flagError = false;
    state.flags = [{ organization_id: "o1", enabled: null }];
    await denial({}, 503);
  });
  it("denies hourly count errors, null counts and the exact hourly limit", async () => {
    enabled();
    state.runErrors = [true, false];
    await denial({}, 503);
    state.runErrors = [false, false];
    state.runCounts = [null, 0];
    await denial({}, 503);
    state.runCounts = [60, 0];
    await denial({}, 429);
    state.runCounts = [59, 0];
    state.runQuery = 0;
    const { resolveAiContext } = await import("./ai.server");
    await expect(resolveAiContext(userClient(), "u", FLAG)).resolves.toMatchObject({ organizationId: "o1" });
  });
  it("denies daily limit lookup errors and invalid caps", async () => {
    enabled();
    state.capError = true;
    await denial({}, 503);
    state.capError = false;
    state.cap = null;
    await denial({}, 503);
    state.cap = 0;
    await denial({}, 503);
  });
  it("keeps the documented default only for a successful no-row limit", async () => {
    enabled();
    state.runCounts = [0, 100];
    await denial({}, 429);
  });
  it("enforces a custom daily cap exactly and denies daily count failures", async () => {
    enabled();
    state.cap = 2;
    state.runCounts = [0, 2];
    await denial({}, 429);
    state.runCounts = [0, 1];
    state.runErrors = [false, true];
    await denial({}, 503);
  });
});

describe("tenant AI roles and reservation", () => {
  it("allows legacy no-role users only after a successful empty role result", async () => {
    enabled();
    const { resolveAiContext } = await import("./ai.server");
    const legacy = await resolveAiContext(userClient({ roles: [] }), "u", FLAG);
    expect(legacy.canRunAi).toBe(true);
    const readOnly = await resolveAiContext(userClient({ roles: ["standard_user"] }), "u", FLAG);
    expect(readOnly.canRunAi).toBe(false);
    const admin = await resolveAiContext(userClient({ roles: ["org_admin"] }), "u", FLAG);
    expect(admin.canRunAi).toBe(true);
  });

  it("requires a durable running row and returns its ID", async () => {
    const { reserveAiRun } = await import("./ai.server");
    const input = {
      organizationId: "o1", userId: "u1", featureType: "test",
      modelProvider: "fixture", modelName: "fixture", promptVersion: "v1",
    };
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
    await expect(reserveAiRun(admin as any, input)).rejects.toMatchObject({ status: 503 });
    admin.from = () => {
      const b: any = {
        insert: () => b,
        select: () => b,
        single: async () => ({ data: { id: "run-1" }, error: null }),
      };
      return b;
    };
    await expect(reserveAiRun(admin as any, input)).resolves.toBe("run-1");
  });
});

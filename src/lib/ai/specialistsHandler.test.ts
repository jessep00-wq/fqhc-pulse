import { beforeEach, describe, expect, it, vi } from "vitest";
import { CYCLE, ORG, OTHER, source, pdsaModel, hrsaModel } from "../../../tests/specialist-harness/fixtures";

// Execute the production validator and handler, not a rewritten handler.
// Only transport/auth boundary, database and model provider are replaced.
const state = vi.hoisted(() => ({
  fault: "", role: "org_admin", countIndex: 0, events: [] as string[],
  filters: [] as unknown[][], writes: [] as { table: string; value: unknown }[],
  model: {} as unknown,
}));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validator: (input: unknown) => unknown;
  const builder = {
    middleware: () => builder,
    inputValidator: (fn: typeof validator) => { validator = fn; return builder; },
    handler: (handler: (arg: unknown) => unknown) => async (arg: { data: unknown; context: { userId?: string } }) => {
      if (!arg.context.userId) throw new Error("Fixture auth boundary denied");
      return handler({ ...arg, data: validator(arg.data) });
    },
  };
  return builder;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: "fixture-auth-boundary" }));

function query(table: string) {
  let operation = "read";
  let value: unknown;
  const filters: unknown[][] = [];
  const b: any = {
    select: () => b, gte: () => b, limit: () => b,
    eq: (...args: unknown[]) => { filters.push(args); state.filters.push([table, ...args]); return b; },
    or: (arg: unknown) => { state.filters.push([table, "or", arg]); return b; },
    is: () => b,
    insert: (v: unknown) => { operation = "insert"; value = v; return b; },
    update: (v: unknown) => { operation = "update"; value = v; return b; },
    maybeSingle: () => Promise.resolve(result()), single: () => Promise.resolve(result()),
    then: (resolve: (v: unknown) => unknown) => Promise.resolve(result()).then(resolve),
  };
  function result(): any {
    const fail = (key: string) => state.fault === key ? { message: "fixture offline" } : null;
    if (operation !== "read") {
      state.events.push(`${table}:${operation}`);
      state.writes.push({ table, value });
      if (!["ai_runs", "ai_audit_log"].includes(table)) throw new Error("Domain write forbidden");
      return { data: state.fault === "reservation-null" ? null : { id: "reserved-run" }, error: fail("reservation") };
    }
    if (table === "profiles") return { data: { organization_id: state.fault === "membership" ? null : ORG }, error: fail("profile") };
    if (table === "user_roles") return { data: [{ role: state.role }], error: fail("role") };
    if (table === "feature_flags") return { data: state.fault === "flag-off" ? [] : [{ organization_id: state.fault === "other-flag" ? OTHER : ORG, enabled: true }], error: fail("flag") };
    if (table === "ai_org_limits") return { data: state.fault === "cap-invalid" ? { daily_run_cap: null } : { daily_run_cap: 100 }, error: fail("cap") };
    if (table === "ai_runs") {
      const hourly = state.countIndex++ % 2 === 0;
      return { count: state.fault === "count-null" ? null : state.fault === "hour-limit" && hourly ? 60 : state.fault === "day-limit" && !hourly ? 100 : 0, error: fail(hourly ? "hour-count" : "day-count") };
    }
    if (table === "ai_source_documents") return { data: [source], error: fail("source") };
    if (table === "pdsa_cycles" && filters.some(([key]) => key === "id")) return { data: { id: CYCLE, organization_id: state.fault === "tamper" ? OTHER : ORG, uds_measure: "Aggregate follow-ups", focus_area: "Workflow", status: "plan", aim_statement: state.fault === "stored-phi" ? "MRN: 12345678" : "Improve aggregate follow-ups" }, error: null };
    if (table === "qi_oversight_roles") return { data: [], error: fail(table) };
    if (table === "qi_meetings") return { data: [{ key_decisions: [] }], error: fail(table) };
    if (table === "pdsa_cycles") return { data: [{ status: "do", aim_statement: "Synthetic", measurement_plan: "Aggregate", study_results: null }], error: fail(table) };
    if (table === "uds_targets") return { count: 2, error: fail(table) };
    throw new Error(`Unexpected fixture table ${table}`);
  }
  return b;
}
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: (table: string) => query(table) } }));
vi.mock("./ai.server", async (original) => ({
  ...await original<typeof import("./ai.server")>(),
  callModelJson: vi.fn(async () => {
    state.events.push("provider");
    return state.fault === "provider" ? { status: 503, data: null, usage: null } : { status: 200, data: state.model, usage: {} };
  }),
}));
const caller = {
  from: query,
  rpc: vi.fn(async () => ({ data: state.fault === "entitlement-invalid" ? null : state.fault !== "locked", error: state.fault === "rpc" ? { message: "offline" } : null })),
};
const run = async (specialist: "pdsa_coach" | "hrsa_readiness" = "pdsa_coach", extra = {}) => {
  const { runSpecialist } = await import("./specialists.functions");
  // Fixture transport adds a mocked authenticated context; production does not accept it as input.
  return (runSpecialist as any)({ data: { specialist, ...(specialist === "pdsa_coach" ? { cycleId: CYCLE } : {}), problem: "Aggregate completion is 52%", ...extra }, context: { supabase: caller, userId: "fixture-user" } });
};
beforeEach(() => {
  state.fault = ""; state.role = "org_admin"; state.countIndex = 0; state.events = []; state.writes = []; state.filters = []; state.model = pdsaModel;
  vi.clearAllMocks();
  vi.stubGlobal("fetch", vi.fn(() => { throw new Error("Network forbidden in isolated tests"); }));
});

describe("actual specialist handler before-provider denials", () => {
  it.each([
    ["profile", 503], ["membership", 403], ["rpc", 503], ["locked", 402], ["entitlement-invalid", 503],
    ["role", 503], ["flag", 503], ["flag-off", 403], ["other-flag", 403],
    ["hour-count", 503], ["day-count", 503], ["count-null", 503], ["hour-limit", 429], ["day-limit", 429],
    ["cap", 503], ["cap-invalid", 503], ["reservation", 503], ["reservation-null", 503], ["source", 503], ["tamper", 404],
  ])("denies %s without invoking provider", async (fault, status) => {
    state.fault = fault as string;
    expect(await run()).toMatchObject({ ok: false, status });
    expect(state.events).not.toContain("provider");
    expect(state.writes.every((w) => w.table === "ai_runs")).toBe(true);
  });
  it("denies read-only role", async () => {
    state.role = "standard_user";
    expect(await run()).toMatchObject({ ok: false, status: 403 });
    expect(state.events).not.toContain("provider");
  });
  it("denies absent fixture session before the production handler", async () => {
    const { runSpecialist } = await import("./specialists.functions");
    await expect((runSpecialist as any)({ data: {}, context: {} })).rejects.toThrow("auth boundary denied");
    expect(state.events).toEqual([]);
  });
  it.each(["pdsa_coach", "hrsa_readiness"] as const)("refuses identifiers for %s", async (id) => {
    expect(await run(id, { problem: "MRN: 12345678" })).toMatchObject({ ok: false, status: 400 });
    expect(state.events).toEqual([]);
  });
  it.each(["qi_oversight_roles", "qi_meetings", "pdsa_cycles", "uds_targets"])("denies failed evidence query %s", async (table) => {
    state.fault = table;
    expect(await run("hrsa_readiness")).toMatchObject({ ok: false, status: 503 });
    expect(state.events).toEqual([]);
  });
});

describe("actual specialist handler synthetic draft results", () => {
  it("reserves before provider, ignores browser org tamper, returns all PDSA fields and only logs AI metadata", async () => {
    const result = await run("pdsa_coach", { organizationId: OTHER });
    expect(result).toMatchObject({ ok: true, specialist: "pdsa_coach", run_id: "reserved-run" });
    expect(state.events).toEqual(["ai_runs:insert", "provider", "ai_runs:update", "ai_audit_log:insert"]);
    expect(caller.rpc).toHaveBeenCalledWith("org_workspace_readable", { _org_id: ORG });
    expect(state.writes[0]?.value).toMatchObject({ organization_id: ORG, status: "running", entity_id: CYCLE });
    for (const kind of ["outcome", "process", "balancing"]) expect(result.draft.measures[kind]).toEqual(pdsaModel.measures[kind as keyof typeof pdsaModel.measures]);
    expect(result.draft).toMatchObject({ smart_aim: pdsaModel.smart_aim, small_test: pdsaModel.small_test, owner_role: "QI coordinator", decision_criteria: pdsaModel.decision_criteria, root_cause_hypotheses: pdsaModel.root_cause_hypotheses });
    expect(result.draft.study_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(result.draft.notes[0]).toMatchObject({ kind: "practice_recommendation", citation: null });
    expect(state.writes.every((w) => ["ai_runs", "ai_audit_log"].includes(w.table))).toBe(true);
    expect(JSON.stringify(state.writes)).not.toContain(pdsaModel.smart_aim);
  });
  it("keeps deterministic HRSA evidence states, five actions, scoped queries and unsubstantiated citations", async () => {
    state.model = hrsaModel;
    const result = await run("hrsa_readiness");
    expect(result.ok).toBe(true);
    expect(Object.fromEntries(result.checklist.map((c: any) => [c.key, c.state]))).toEqual({ oversight_roles: "missing", qi_meetings: "unverified", active_cycles: "present", completed_cycles: "missing", uds_targets: "present" });
    expect(result.draft.steps).toHaveLength(5);
    expect(result.draft.steps.every((s: any) => s.kind === "practice_recommendation" && s.citation === null && s.owner_role === "Quality director" && /^\d{4}-\d{2}-\d{2}$/.test(s.due_date))).toBe(true);
    for (const table of ["qi_oversight_roles", "qi_meetings", "pdsa_cycles", "uds_targets"]) expect(state.filters).toContainEqual([table, "organization_id", ORG]);
    expect(state.writes.every((w) => ["ai_runs", "ai_audit_log"].includes(w.table))).toBe(true);
  });
  it("drops identifier-bearing stored aim from model payload", async () => {
    state.fault = "stored-phi";
    await run();
    const { callModelJson } = await import("./ai.server");
    expect(vi.mocked(callModelJson).mock.calls[0]?.[1]).toContain('"current_aim":null');
    expect(vi.mocked(callModelJson).mock.calls[0]?.[1]).not.toContain("12345678");
  });
  it("returns provider failure without a PDSA or binder write", async () => {
    state.fault = "provider";
    expect(await run()).toMatchObject({ ok: false, status: 503 });
    expect(state.writes.every((w) => ["ai_runs", "ai_audit_log"].includes(w.table))).toBe(true);
  });
});
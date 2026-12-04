/* eslint-disable @typescript-eslint/no-explicit-any */
// Runtime-neutral AI authorization and durable run logging. The Deno request
// adapter and offline tests share these checks; no browser values are trusted.

export const RATE_LIMIT_PER_HOUR = 60;
export const DEFAULT_DAILY_RUN_CAP = 100;

export interface GuardContext {
  // deno-lint-ignore no-explicit-any
  supabase: any;
  // deno-lint-ignore no-explicit-any
  admin: any;
  userId: string;
  organizationId: string;
  roles: string[];
  canRunAi: boolean;
  dailyRunCap: number;
}

export interface GuardOptions {
  flagKey?: string;
  /** Legacy AI Assistant preserves founder/internal-support billing bypass. */
  allowBillingBypass?: boolean;
}

export type AuthorizationResult =
  | { ok: true; ctx: GuardContext }
  | { ok: false; status: number; error: string };

const failed = (error: string, status = 503): AuthorizationResult => ({
  ok: false,
  status,
  error,
});
const unavailable = () => failed("AI access could not be verified. Try again shortly.");
const validCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

async function dailyCap(admin: any, organizationId: string): Promise<number | null> {
  const { data, error } = await admin
    .from("ai_org_limits")
    .select("daily_run_cap")
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (error) return null;
  // Only a successful no-row lookup uses the documented default.
  if (!data) return DEFAULT_DAILY_RUN_CAP;
  return validCount(data.daily_run_cap) && data.daily_run_cap > 0
    ? data.daily_run_cap
    : null;
}

export async function authorizeAi(
  supabase: any,
  admin: any,
  userId: string,
  opts: GuardOptions = {},
): Promise<AuthorizationResult> {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("organization_id")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) return unavailable();
  const organizationId = profile?.organization_id as string | null | undefined;
  if (!organizationId) {
    return failed("No workspace is associated with this account.", 403);
  }

  const { data: roleRows, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  if (roleError) return unavailable();
  const rawRoles = (roleRows ?? []) as { role?: unknown }[];
  if (rawRoles.some((row) => typeof row.role !== "string" || !row.role)) {
    return unavailable();
  }
  const roles = rawRoles.map((row) => row.role as string);
  const isFounderAdmin = roles.includes("founder_admin");
  const isInternalSupport = roles.includes("internal_support");
  // A successful empty role result is the explicit legacy quality-lead case.
  // An error above never falls back to this behavior.
  const canRunAi =
    isFounderAdmin || isInternalSupport || roles.includes("org_admin") || roles.length === 0;

  const bypassBilling = !!opts.allowBillingBypass && (isFounderAdmin || isInternalSupport);
  if (!bypassBilling) {
    // Same authoritative server-side contract as workspace reads, including
    // canceled paid-through access and an exact organization membership check.
    const { data: readable, error: accessError } = await supabase.rpc(
      "org_workspace_readable",
      { _org_id: organizationId },
    );
    if (accessError || typeof readable !== "boolean") return unavailable();
    if (!readable) return failed("Subscription required to use AI features.", 402);
  }

  if (opts.flagKey) {
    const { data: flags, error: flagError } = await admin
      .from("feature_flags")
      .select("organization_id,enabled")
      .eq("flag_key", opts.flagKey)
      .or(`organization_id.eq.${organizationId},organization_id.is.null`);
    if (flagError) return unavailable();
    const rows = (flags ?? []) as { organization_id: string | null; enabled: unknown }[];
    if (rows.some((row) => typeof row.enabled !== "boolean")) return unavailable();
    const orgFlag = rows.find((row) => row.organization_id === organizationId);
    const globalFlag = rows.find((row) => row.organization_id === null);
    const enabled = orgFlag ? orgFlag.enabled : (globalFlag?.enabled ?? false);
    if (!enabled) return failed("This capability is not enabled for your workspace.", 403);
  }

  const hourlySince = new Date(Date.now() - 3_600_000).toISOString();
  const { count: hourlyCount, error: hourlyError } = await admin
    .from("ai_runs")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .gte("created_at", hourlySince);
  if (hourlyError || !validCount(hourlyCount)) return unavailable();
  if (hourlyCount >= RATE_LIMIT_PER_HOUR) {
    return failed("Hourly AI limit reached for this workspace. Try again shortly.", 429);
  }

  const cap = await dailyCap(admin, organizationId);
  if (cap === null) return unavailable();
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const { count: dailyCount, error: dailyError } = await admin
    .from("ai_runs")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .gte("created_at", dayStart.toISOString());
  if (dailyError || !validCount(dailyCount)) return unavailable();
  if (dailyCount >= cap) {
    return failed("Daily AI limit reached for this workspace. Try again tomorrow.", 429);
  }

  return {
    ok: true,
    ctx: { supabase, admin, userId, organizationId, roles, canRunAi, dailyRunCap: cap },
  };
}

export interface EdgeRunReservation {
  organizationId: string;
  userId: string;
  featureType: string;
  modelProvider: string;
  modelName: string;
  promptVersion: string;
  entityType?: string | null;
  entityId?: string | null;
}

/** Returns null unless the running row was durably inserted. */
export async function reserveAiRun(
  admin: any,
  input: EdgeRunReservation,
): Promise<string | null> {
  const { data, error } = await admin
    .from("ai_runs")
    .insert({
      organization_id: input.organizationId,
      user_id: input.userId,
      feature_type: input.featureType,
      entity_type: input.entityType ?? null,
      entity_id: input.entityId ?? null,
      model_provider: input.modelProvider,
      model_name: input.modelName,
      prompt_version: input.promptVersion,
      status: "running",
    })
    .select("id")
    .single();
  return !error && typeof data?.id === "string" && data.id ? data.id : null;
}

export async function finishAiRun(
  admin: any,
  runId: string,
  status: "succeeded" | "failed",
  startedAt: number,
  errorCode: string | null = null,
  usage: unknown = {},
) {
  await admin
    .from("ai_runs")
    .update({
      status,
      completed_at: new Date().toISOString(),
      latency_ms: Date.now() - startedAt,
      error_code: errorCode,
      token_usage: usage ?? {},
    })
    .eq("id", runId);
}

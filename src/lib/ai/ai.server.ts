// Server-only helpers for MeasureWise AI Quality Operations.
// Never imported from browser code — loaded with await import() inside
// server-function handlers.

import type { SupabaseClient } from "@supabase/supabase-js";

export const MODEL_PROVIDER = "lovable-ai";
export const MODEL_NAME = "google/gemini-3-flash-preview";

/** Max AI runs per organization per rolling hour. */
const RATE_LIMIT_PER_HOUR = 60;

export class AiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export interface AiContext {
  organizationId: string;
  roles: string[];
  /** Read-only users may view AI output but not run it. */
  canRunAi: boolean;
  isFounderAdmin: boolean;
  dailyRunCap: number;
}

function verificationFailed(): AiError {
  return new AiError("AI access could not be verified. Try again shortly.", 503);
}

function validCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

async function getOrgDailyCap(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabaseAdmin: SupabaseClient<any, any, any>,
  organizationId: string,
): Promise<number> {
  const { data, error } = await supabaseAdmin
    .from("ai_org_limits")
    .select("daily_run_cap")
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (error) throw verificationFailed();
  // A successful empty lookup keeps the documented default. Errors never do.
  if (!data) return 100;
  const cap = (data as { daily_run_cap?: unknown }).daily_run_cap;
  if (!validCount(cap) || cap < 1) throw verificationFailed();
  return cap;
}

/**
 * Resolves the caller's organization, roles and feature entitlement entirely
 * from the authenticated session. Organization and role values supplied by the
 * browser are never trusted.
 */
export async function resolveAiContext(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, any, any>,
  userId: string,
  flagKey: string,
): Promise<AiContext> {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("organization_id")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) throw verificationFailed();

  const organizationId = (profile?.organization_id as string | null) ?? null;
  if (!organizationId) {
    throw new AiError("No workspace is associated with this account.", 403);
  }

  // Use the same server-side contract as workspace reads. It includes valid
  // trials and canceled subscriptions only through their paid-through cutoff.
  const { data: workspaceReadable, error: accessError } = await supabase.rpc(
    "org_workspace_readable",
    { _org_id: organizationId },
  );
  if (accessError || typeof workspaceReadable !== "boolean") throw verificationFailed();
  if (!workspaceReadable) {
    throw new AiError("Subscription required to use AI features.", 402);
  }

  const { data: roleRows, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  if (roleError) throw verificationFailed();
  const rawRoles = (roleRows ?? []) as { role?: unknown }[];
  if (rawRoles.some((r) => typeof r.role !== "string" || !r.role)) {
    throw verificationFailed();
  }
  const roles = rawRoles.map((r) => r.role as string);
  const isFounderAdmin = roles.includes("founder_admin");
  const canRunAi =
    isFounderAdmin ||
    roles.includes("internal_support") ||
    roles.includes("org_admin") ||
    roles.length === 0; // legacy accounts without an explicit role row

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data: flags, error: flagError } = await supabaseAdmin
    .from("feature_flags")
    .select("organization_id, enabled")
    .eq("flag_key", flagKey)
    .or(`organization_id.eq.${organizationId},organization_id.is.null`);
  if (flagError) throw verificationFailed();
  const rows = (flags ?? []) as { organization_id: string | null; enabled: unknown }[];
  if (rows.some((f) => typeof f.enabled !== "boolean")) throw verificationFailed();
  const orgFlag = rows.find((f) => f.organization_id === organizationId);
  const globalFlag = rows.find((f) => f.organization_id === null);
  const enabled = orgFlag ? orgFlag.enabled : (globalFlag?.enabled ?? false);
  if (!enabled) {
    throw new AiError("This capability is not enabled for your workspace.", 403);
  }

  const hourlySince = new Date(Date.now() - 3_600_000).toISOString();
  const { count: hourlyCount, error: hourlyError } = await supabaseAdmin
    .from("ai_runs")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .gte("created_at", hourlySince);
  if (hourlyError || !validCount(hourlyCount)) throw verificationFailed();
  if (hourlyCount >= RATE_LIMIT_PER_HOUR) {
    throw new AiError(
      "Hourly AI limit reached for this workspace. Try again shortly.",
      429,
    );
  }

  const dailyRunCap = await getOrgDailyCap(supabaseAdmin, organizationId);
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const { count: dailyCount, error: dailyError } = await supabaseAdmin
    .from("ai_runs")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .gte("created_at", dayStart.toISOString());
  if (dailyError || !validCount(dailyCount)) throw verificationFailed();
  if (dailyCount >= dailyRunCap) {
    throw new AiError(
      "Daily AI limit reached for this workspace. Try again tomorrow.",
      429,
    );
  }

  return { organizationId, roles, canRunAi, isFounderAdmin, dailyRunCap };
}

export interface AiRunReservation {
  organizationId: string;
  userId: string;
  featureType: string;
  modelProvider: string;
  modelName: string;
  promptVersion: string;
  siteId?: string | null;
  entityType?: string | null;
  entityId?: string | null;
}

/** A durable running row is mandatory before any provider request. */
export async function reserveAiRun(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabaseAdmin: SupabaseClient<any, any, any>,
  input: AiRunReservation,
): Promise<string> {
  const { data, error } = await supabaseAdmin
    .from("ai_runs")
    .insert({
      organization_id: input.organizationId,
      site_id: input.siteId ?? null,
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
  const runId = (data as { id?: unknown } | null)?.id;
  if (error || typeof runId !== "string" || !runId) {
    throw new AiError("Usage could not be recorded, so nothing was generated.", 503);
  }
  return runId;
}

export async function adminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface ModelResult {
  data: unknown | null;
  status: number;
  usage: unknown;
  error?: string;
}

/**
 * Model-provider abstraction — the single place a different provider would be
 * wired in. Always asks for and validates strict JSON.
 */
export async function callModelJson(
  systemPrompt: string,
  userPrompt: string,
): Promise<ModelResult> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new AiError("AI is not configured for this deployment.", 500);

  let res: Response;
  try {
    res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL_NAME,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
      }),
    });
  } catch (e) {
    console.error("[ai] gateway request failed", e);
    return { data: null, status: 503, usage: null, error: "provider_unreachable" };
  }

  const raw = await res.text();
  if (!res.ok) {
    console.error("[ai] gateway error", res.status);
    return { data: null, status: res.status, usage: null, error: "provider_error" };
  }

  try {
    const body = JSON.parse(raw);
    const content = body?.choices?.[0]?.message?.content ?? "";
    return { data: JSON.parse(content), status: 200, usage: body?.usage ?? null };
  } catch {
    return { data: null, status: 422, usage: null, error: "malformed_output" };
  }
}

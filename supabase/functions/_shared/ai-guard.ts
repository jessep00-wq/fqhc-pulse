// Shared server-side guard for tenant AI functions. Authentication happens
// here; organization, role, entitlement, feature and usage checks are shared
// with offline tests in ai-guard-core.ts. Browser-supplied orgs and roles are
// never trusted.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { authorizeAi, type GuardOptions } from "./ai-guard-core.ts";
export { finishAiRun, reserveAiRun } from "./ai-guard-core.ts";
export type { GuardContext, GuardOptions } from "./ai-guard-core.ts";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

export async function guard(
  req: Request,
  opts: GuardOptions = {},
): Promise<
  | { ok: true; ctx: import("./ai-guard-core.ts").GuardContext }
  | { ok: false; response: Response }
> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return { ok: false, response: json({ error: "Unauthorized" }, 401) };
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
  const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { persistSession: false },
  });

  const { data: userData, error: authError } = await supabase.auth.getUser();
  const user = userData?.user;
  if (authError || !user) {
    return { ok: false, response: json({ error: "Unauthorized" }, 401) };
  }

  const result = await authorizeAi(supabase, admin, user.id, opts);
  if (!result.ok) return { ok: false, response: json({ error: result.error }, result.status) };
  return result;
}

export const MODEL_PROVIDER = "lovable-ai";
export const MODEL_NAME = "google/gemini-3-flash-preview";

/** Model-provider abstraction. Always returns parsed JSON when possible. */
export async function callModelJson(
  systemPrompt: string,
  userPrompt: string,
): Promise<{ data: unknown | null; status: number; raw: string; usage: unknown }> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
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

    const raw = await res.text();
    if (!res.ok) return { data: null, status: res.status, raw, usage: null };

    let parsed: unknown = null;
    let usage: unknown = null;
    try {
      const body = JSON.parse(raw);
      usage = body.usage ?? null;
      const content = body.choices?.[0]?.message?.content ?? "";
      parsed = JSON.parse(content);
    } catch (_e) {
      return { data: null, status: 422, raw, usage };
    }
    return { data: parsed, status: 200, raw, usage };
  } finally {
    clearTimeout(timeout);
  }
}

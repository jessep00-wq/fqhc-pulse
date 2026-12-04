import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import {
  corsHeaders,
  finishAiRun,
  guard,
  json,
  MODEL_NAME,
  MODEL_PROVIDER,
  reserveAiRun,
  type GuardContext,
} from "../_shared/ai-guard.ts";
import { hasPatientIdentifier } from "../_shared/phi.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  let admin: GuardContext["admin"] | null = null;
  let runId: string | null = null;
  const startedAt = Date.now();
  try {
    // This legacy assistant has no feature-flag row. Preserve its availability,
    // role rules and founder/internal-support billing bypass while making every
    // lookup fail closed. A workspace is required for durable usage logging.
    const gated = await guard(req, { allowBillingBypass: true });
    if (!gated.ok) return gated.response;
    const { ctx } = gated;
    admin = ctx.admin;
    if (!ctx.canRunAi) {
      return json({ error: "Your role does not permit running the AI assistant." }, 403);
    }

    const body = await req.json();
    const uds_measure = typeof body.uds_measure === "string" ? body.uds_measure.slice(0, 200) : "";
    const context = typeof body.context === "string" ? body.context.slice(0, 500) : "";
    if (!uds_measure) return json({ error: "Invalid or missing uds_measure" }, 400);
    if (hasPatientIdentifier(uds_measure) || hasPatientIdentifier(context)) {
      return json(
        { error: "This looks like it contains patient-identifying information. Remove it and try again." },
        400,
      );
    }

    runId = await reserveAiRun(admin, {
      organizationId: ctx.organizationId,
      userId: ctx.userId,
      featureType: "ai_root_cause",
      entityType: "organization",
      entityId: null,
      modelProvider: MODEL_PROVIDER,
      modelName: MODEL_NAME,
      promptVersion: "ai-root-cause-v2",
    });
    if (!runId) {
      return json({ error: "Usage could not be recorded, so nothing was generated." }, 503);
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const systemPrompt = `You are an expert FQHC quality improvement consultant specializing in UDS clinical measures and HRSA compliance.

When given a UDS measure, provide a concise root cause analysis following FQHC best practices. Structure your response as:

1. **Primary Root Causes** (2-3 bullet points identifying systemic issues)
2. **Contributing Factors** (2-3 bullet points on workflow/staffing gaps)
3. **Recommended Investigation Areas** (2-3 specific data points to examine)

Keep the response practical and actionable for a community health center QI team. Reference EHR workflow gaps, care coordination breakdowns, and patient engagement barriers where relevant.`;

    const userPrompt = `Analyze potential root causes for underperformance on the following UDS measure at our FQHC:

Measure: ${uds_measure}
${context ? `Additional context: ${context}` : ""}

Provide a structured root cause analysis that our QI team can use to design a PDSA cycle.`;

    let response: Response;
    try {
      response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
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
        }),
      });
    } catch (error) {
      await finishAiRun(admin, runId, "failed", startedAt, "provider_unreachable");
      throw error;
    }

    if (!response.ok) {
      await finishAiRun(admin, runId, "failed", startedAt, `provider_${response.status}`);
      if (response.status === 429) {
        return json({ error: "Rate limit exceeded. Please try again shortly." }, 429);
      }
      if (response.status === 402) {
        return json({ error: "AI credits exhausted. Please add funds in Settings." }, 402);
      }
      console.error("AI gateway error:", response.status);
      return json({ error: "AI service unavailable" }, 500);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "Unable to generate analysis.";
    await finishAiRun(admin, runId, "succeeded", startedAt, null, data.usage ?? {});
    return json({ analysis: content });
  } catch (e) {
    if (admin && runId) {
      await finishAiRun(admin, runId, "failed", startedAt, "request_failed");
    }
    console.error("ai-root-cause error:", e);
    return json({ error: "An error occurred processing your request" }, 500);
  }
});

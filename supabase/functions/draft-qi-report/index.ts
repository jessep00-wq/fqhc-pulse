import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import {
  corsHeaders,
  finishAiRun,
  guard,
  json,
  MODEL_PROVIDER,
  reserveAiRun,
  type GuardContext,
} from "../_shared/ai-guard.ts";
import { hasPatientIdentifier } from "../_shared/phi.ts";

const MODEL_NAME = "google/gemini-3-pro-preview";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  let admin: GuardContext["admin"] | null = null;
  let runId: string | null = null;
  const startedAt = Date.now();
  try {
    // This existing report drafter has no feature-flag row. Do not invent one
    // or broaden access; use the same workspace, role and usage checks as AI.
    const gated = await guard(req);
    if (!gated.ok) return gated.response;
    const { ctx } = gated;
    admin = ctx.admin;
    if (!ctx.canRunAi) {
      return json({ error: "Your role does not permit AI report drafting." }, 403);
    }

    const body = await req.json();
    const orgName = String(body.orgName ?? "Health Center").slice(0, 200);
    const periodLabel = String(body.periodLabel ?? "Quarter").slice(0, 50);
    const snapshot = body.snapshot ?? {};
    const snapshotText = JSON.stringify(snapshot, null, 2).slice(0, 12000);
    if (hasPatientIdentifier(`${orgName}\n${periodLabel}\n${snapshotText}`)) {
      return json(
        { error: "This looks like it contains patient-identifying information. Remove it and try again." },
        400,
      );
    }

    runId = await reserveAiRun(admin, {
      organizationId: ctx.organizationId,
      userId: ctx.userId,
      featureType: "qi_report_draft",
      entityType: "organization",
      entityId: null,
      modelProvider: MODEL_PROVIDER,
      modelName: MODEL_NAME,
      promptVersion: "qi-report-draft-v2",
    });
    if (!runId) {
      return json({ error: "Usage could not be recorded, so nothing was generated." }, 503);
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const systemPrompt = `You are a senior FQHC Quality Director drafting a quarterly QI/QA report for a Federally Qualified Health Center. Your draft will be reviewed by the QI Director, CMO, CEO, and Board Chair, and will be filed as HRSA Site Visit evidence.

Tone: factual, clinical, oversight-grade. Never invent data. If a section has no underlying data, write a single short sentence stating that explicitly. Never include patient identifiers. Reference UDS measures by ID.

Return ONLY a JSON object via the supplied tool — no prose outside it.`;

    const userPrompt = `Health center: ${orgName}
Reporting period: ${periodLabel}

Structured snapshot (JSON):
${snapshotText}

Draft the narrative for each section. Keep each section 3–6 sentences.`;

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
          tools: [
            {
              type: "function",
              function: {
                name: "draft_qi_report",
                description: "Return narrative sections for the QI/QA quarterly report.",
                parameters: {
                  type: "object",
                  properties: {
                    exec_summary: { type: "string" },
                    performance_narrative: { type: "string" },
                    pdsa_narrative: { type: "string" },
                    gaps_narrative: { type: "string" },
                    prior_quarter_narrative: { type: "string" },
                    safety_narrative: { type: "string" },
                    satisfaction_narrative: { type: "string" },
                    board_recommendations: { type: "string" },
                  },
                  required: [
                    "exec_summary",
                    "performance_narrative",
                    "pdsa_narrative",
                    "gaps_narrative",
                    "prior_quarter_narrative",
                    "safety_narrative",
                    "satisfaction_narrative",
                    "board_recommendations",
                  ],
                  additionalProperties: false,
                },
              },
            },
          ],
          tool_choice: { type: "function", function: { name: "draft_qi_report" } },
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
    const choice = data.choices?.[0];
    const toolCall = choice?.message?.tool_calls?.[0];
    const argsRaw = toolCall?.function?.arguments;
    let narratives: Record<string, string> = {};
    try {
      narratives = JSON.parse(argsRaw ?? "{}");
    } catch {
      narratives = {};
    }

    if (!narratives.exec_summary && !narratives.performance_narrative) {
      const content = choice?.message?.content;
      const text = typeof content === "string"
        ? content
        : Array.isArray(content)
          ? content.map((c: { text?: string }) => c?.text ?? "").join("")
          : "";
      if (text) {
        const match = text.match(/\{[\s\S]*\}/);
        if (match) {
          try { narratives = JSON.parse(match[0]); } catch { /* keep empty */ }
        }
      }
    }

    if (!narratives.exec_summary && !narratives.performance_narrative) {
      await finishAiRun(admin, runId, "failed", startedAt, "no_usable_draft", data.usage ?? {});
      console.error("draft-qi-report: empty narrative", JSON.stringify({
        finish_reason: choice?.finish_reason,
        has_tool_call: !!toolCall,
      }));
      const reason = choice?.finish_reason
        ? `model finish_reason=${choice.finish_reason}`
        : "no tool call returned";
      return json({ error: `AI did not return a draft (${reason}). Please try again.` }, 502);
    }

    await finishAiRun(admin, runId, "succeeded", startedAt, null, data.usage ?? {});
    return json({
      narratives,
      meta: { model: MODEL_NAME, generated_at: new Date().toISOString() },
    });
  } catch (e) {
    if (admin && runId) {
      await finishAiRun(admin, runId, "failed", startedAt, "request_failed");
    }
    console.error("draft-qi-report error:", e);
    return json({ error: "An error occurred processing your request" }, 500);
  }
});

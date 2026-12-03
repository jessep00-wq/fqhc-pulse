import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import {
  SPECIALISTS,
  SPECIALIST_PILOT_FLAG,
  buildReadinessChecklist,
  buildSourceContext,
  normalizeHrsaSteps,
  normalizePdsaDraft,
  screenSpecialistInput,
  type SourceRow,
} from "./specialists";
import { screenForPhi } from "./phi";

const inputSchema = z.object({
  specialist: z.enum(["pdsa_coach", "hrsa_readiness"]),
  cycleId: z.string().uuid().optional(),
  problem: z.string().max(4000).optional(),
});

/**
 * Draft-only specialist run. Every request re-verifies session, org, plan
 * lock, role, pilot flag and run caps through resolveAiContext, and nothing
 * is written to PDSA cycles or the audit binder.
 */
export const runSpecialist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { resolveAiContext, adminClient, callModelJson, MODEL_NAME, MODEL_PROVIDER } =
      await import("./ai.server");
    const spec = SPECIALISTS[data.specialist];
    try {
      const ai = await resolveAiContext(supabase, userId, SPECIALIST_PILOT_FLAG);
      if (!ai.canRunAi) {
        return { ok: false as const, status: 403, error: "Your role does not permit running this specialist." };
      }
      const screened = screenSpecialistInput(data.problem ?? "");
      if (!screened.ok) return { ok: false as const, status: 400, error: screened.error };

      // Approved source library, read through the caller's RLS scope.
      const { data: srcRows, error: srcErr } = await supabase
        .from("ai_source_documents")
        .select("id,title,issuing_authority,version,effective_date,expiration_date,status,approved_at")
        .or(`organization_id.eq.${ai.organizationId},organization_id.is.null`)
        .eq("status", "active")
        .limit(50);
      if (srcErr) return { ok: false as const, status: 503, error: "The source library could not be read. Nothing was generated." };
      const { refs, excluded } = buildSourceContext((srcRows ?? []) as SourceRow[]);

      let payload: Record<string, unknown>;
      let checklist = null as ReturnType<typeof buildReadinessChecklist> | null;
      let entityId: string | null = null;

      if (data.specialist === "pdsa_coach") {
        if (!data.cycleId && !screened.text) {
          return { ok: false as const, status: 400, error: "Describe the improvement problem first." };
        }
        let cycle: Record<string, unknown> | null = null;
        if (data.cycleId) {
          const { data: row } = await supabase
            .from("pdsa_cycles")
            .select("id,organization_id,uds_measure,focus_area,status,aim_statement")
            .eq("id", data.cycleId)
            .is("deleted_at", null)
            .maybeSingle();
          if (!row || row.organization_id !== ai.organizationId) {
            return { ok: false as const, status: 404, error: "Improvement cycle not found." };
          }
          entityId = row.id as string;
          const aim = typeof row.aim_statement === "string" ? row.aim_statement.slice(0, 500) : "";
          cycle = {
            uds_measure: row.uds_measure,
            focus_area: row.focus_area,
            phase: row.status,
            // Narrative is dropped when it trips the identifier screen.
            current_aim: aim && screenForPhi(aim).length === 0 ? aim : null,
          };
        }
        payload = { measure_context: cycle, team_description: screened.text || null, sources: refs };
      } else {
        const admin = await adminClient();
        const org = ai.organizationId;
        const since = new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10);
        const [roles, meetings, cycles, targets] = await Promise.all([
          admin.from("qi_oversight_roles").select("owner_role,documentation_location").eq("organization_id", org).limit(500),
          admin.from("qi_meetings").select("key_decisions").eq("organization_id", org).gte("meeting_date", since).limit(500),
          admin.from("pdsa_cycles").select("status,aim_statement,measurement_plan,study_results").eq("organization_id", org).is("deleted_at", null).limit(1000),
          admin.from("uds_targets").select("id", { count: "exact", head: true }).eq("organization_id", org),
        ]);
        if (roles.error || meetings.error || cycles.error || targets.error) {
          return { ok: false as const, status: 503, error: "Evidence could not be read. Nothing was generated." };
        }
        const cy = cycles.data ?? [];
        const active = cy.filter((c) => c.status !== "completed");
        const done = cy.filter((c) => c.status === "completed");
        checklist = buildReadinessChecklist({
          oversightRoles: roles.data.length,
          oversightRolesMissingDocs: roles.data.filter((r) => !r.owner_role || !r.documentation_location).length,
          meetings12mo: meetings.data.length,
          meetings12moWithoutDecisions: meetings.data.filter((m) => !(m.key_decisions ?? []).length).length,
          activeCycles: active.length,
          activeCyclesMissingPlan: active.filter((c) => !c.aim_statement || !c.measurement_plan).length,
          completedCycles: done.length,
          completedCyclesWithoutStudy: done.filter((c) => !c.study_results).length,
          udsTargets: targets.count ?? 0,
        });
        // Aggregate counts and states only, never record contents.
        payload = { checklist, focus: screened.text || null, sources: refs };
      }

      const admin = await adminClient();
      const startedAt = Date.now();
      const { data: run } = await admin
        .from("ai_runs")
        .insert({
          organization_id: ai.organizationId,
          user_id: userId,
          feature_type: data.specialist,
          entity_type: entityId ? "pdsa_cycle" : "organization",
          entity_id: entityId,
          model_provider: MODEL_PROVIDER,
          model_name: MODEL_NAME,
          prompt_version: spec.promptVersion,
          status: "running",
        })
        .select("id")
        .single();
      const runId = (run?.id as string | undefined) ?? null;
      if (!runId) return { ok: false as const, status: 503, error: "Usage could not be recorded, so nothing was generated." };

      const model = await callModelJson(spec.system, JSON.stringify(payload));
      const draft =
        model.status === 200 && model.data
          ? data.specialist === "pdsa_coach"
            ? normalizePdsaDraft(model.data, refs)
            : normalizeHrsaSteps(model.data, refs, checklist ?? [])
          : null;
      const failed = !draft;

      await admin
        .from("ai_runs")
        .update({
          status: failed ? "failed" : "succeeded",
          completed_at: new Date().toISOString(),
          latency_ms: Date.now() - startedAt,
          error_code: failed ? (model.error ?? "no_usable_draft") : null,
          token_usage: (model.usage ?? {}) as never,
        })
        .eq("id", runId);
      // Audit metadata only; prompts and outputs are not logged.
      await admin.from("ai_audit_log").insert({
        organization_id: ai.organizationId,
        user_id: userId,
        action: `run_${data.specialist}`,
        entity_type: entityId ? "pdsa_cycle" : "organization",
        entity_id: entityId,
        new_value: { run_id: runId, prompt_version: spec.promptVersion, source_count: refs.length, sources_excluded: excluded, ok: !failed },
      });

      if (failed) {
        const error =
          model.status === 429 ? "AI is rate limited right now. Try again shortly."
          : model.status === 402 ? "AI credits are exhausted."
          : "The specialist could not produce a usable draft. Nothing was saved.";
        return { ok: false as const, status: model.status === 200 ? 422 : model.status, error };
      }
      return {
        ok: true as const,
        run_id: runId,
        specialist: data.specialist,
        sources_available: refs.length,
        sources_excluded: excluded,
        checklist,
        draft,
      };
    } catch (e) {
      const err = e as { status?: number; message?: string };
      if (typeof err.status === "number") return { ok: false as const, status: err.status, error: err.message ?? "Request failed." };
      console.error("[ai] specialist failed");
      return { ok: false as const, status: 500, error: "The specialist could not run." };
    }
  });

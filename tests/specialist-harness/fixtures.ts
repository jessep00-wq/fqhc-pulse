import { buildReadinessChecklist, buildSourceContext, normalizeHrsaSteps, normalizePdsaDraft } from "../../src/lib/ai/specialists";

export const ORG = "11111111-1111-4111-8111-111111111111";
export const OTHER = "22222222-2222-4222-8222-222222222222";
export const CYCLE = "33333333-3333-4333-8333-333333333333";
export const source = { id: "source-1", title: "Synthetic source title", issuing_authority: "Fixture", version: "2026", effective_date: "2026-01-01", expiration_date: null, status: "active", approved_at: "2026-01-01" };
export const pdsaModel = {
  smart_aim: "Raise aggregate follow-up completion from 52% to 60% by March 31",
  root_cause_hypotheses: ["Reminder timing may affect completion"],
  small_test: "Test one reminder workflow for one week",
  measures: {
    outcome: { name: "Follow-up completion", numerator: "Completed follow-ups", denominator: "Eligible follow-ups" },
    process: { name: "Reminders sent", numerator: "Reminders sent on time", denominator: "Planned reminders" },
    balancing: { name: "Staff time", numerator: "Total staff minutes", denominator: "Reminders sent" },
  },
  owner_role: "QI coordinator", study_after_days: 14,
  decision_criteria: { adopt: "Completion improves without extra workload", adapt: "Completion improves but workload rises", abandon: "No improvement after the small test" },
  review_questions: ["Did the test reach the intended group?"],
  notes: [{ text: "Review the workflow with the team", source_ref: "S1" }],
};
export const hrsaModel = { summary: "Review these synthetic documentation gaps", next_steps: Array.from({ length: 8 }, (_, i) => ({ priority: i + 1, checklist_key: "qi_meetings", action: `Review documentation gap ${i + 1}`, owner_role: "Quality director", due_in_days: 7, source_ref: i ? "S99" : "S1" })) };
export const checklist = buildReadinessChecklist({ oversightRoles: 0, oversightRolesMissingDocs: 0, meetings12mo: 1, meetings12moWithoutDecisions: 1, activeCycles: 1, activeCyclesMissingPlan: 0, completedCycles: 0, completedCyclesWithoutStudy: 0, udsTargets: 2 });
export function fixtureResult(specialist: "pdsa_coach" | "hrsa_readiness") {
  const { refs } = buildSourceContext([source]);
  return { ok: true, specialist, run_id: "fixture-run", sources_available: 1, sources_excluded: 0, checklist: specialist === "hrsa_readiness" ? checklist : null, draft: specialist === "pdsa_coach" ? normalizePdsaDraft(pdsaModel, refs, new Date("2026-12-04")) : normalizeHrsaSteps(hrsaModel, refs, checklist, new Date("2026-12-04")) };
}
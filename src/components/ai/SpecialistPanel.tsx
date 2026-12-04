import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Copy, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { runSpecialist } from "@/lib/ai/specialists.functions";
import { AI_DISCLAIMER, PHI_INPUT_NOTICE } from "@/lib/ai/phi";
import {
  SPECIALISTS,
  SPECIALIST_INPUT_MAX,
  type ChecklistItem,
  type CitedItem,
  type HrsaStep,
  type PdsaDraft,
  type SpecialistId,
} from "@/lib/ai/specialists";

type Result = Awaited<ReturnType<typeof runSpecialist>>;

const STATE_STYLE: Record<string, string> = {
  present: "bg-success/10 text-success",
  missing: "bg-destructive/10 text-destructive",
  unverified: "bg-warning/10 text-warning",
};

function Cite({ item }: { item: CitedItem }) {
  return item.kind === "cited_requirement" ? (
    <span className="block text-xs text-muted-foreground">Source: {item.citation}</span>
  ) : (
    <span className="block text-xs text-muted-foreground">Practice recommendation, not a cited requirement</span>
  );
}

function pdsaText(d: PdsaDraft) {
  const m = (k: string, x: PdsaDraft["measures"]["outcome"]) => `${k}: ${x.name} (numerator: ${x.numerator}; denominator: ${x.denominator})`;
  return [
    "DRAFT for team review (AI-generated, not saved)",
    `SMART aim: ${d.smart_aim}`,
    `Root-cause hypotheses (not proven):\n${d.root_cause_hypotheses.map((h) => `- ${h}`).join("\n")}`,
    `Small test: ${d.small_test}`,
    m("Outcome measure", d.measures.outcome),
    m("Process measure", d.measures.process),
    m("Balancing measure", d.measures.balancing),
    `Owner role: ${d.owner_role}`,
    `Study date: ${d.study_date}`,
    `Adopt if: ${d.decision_criteria.adopt}\nAdapt if: ${d.decision_criteria.adapt}\nAbandon if: ${d.decision_criteria.abandon}`,
  ].join("\n\n");
}

function hrsaText(checklist: ChecklistItem[], steps: HrsaStep[]) {
  return [
    "DRAFT readiness review (AI-assisted, not a compliance determination, not saved)",
    ...checklist.map((c) => `[${c.state}] ${c.label}: ${c.detail}`),
    "Next steps:",
    ...steps.map((s) => `${s.priority}. ${s.text} (owner: ${s.owner_role}; due ${s.due_date}; ${s.citation ? `source: ${s.citation}` : "practice recommendation"})`),
  ].join("\n");
}

export function SpecialistPanel({ specialist, cycleId }: { specialist: SpecialistId; cycleId?: string }) {
  const { isEnabled, loading } = useFeatureFlags();
  const run = useServerFn(runSpecialist);
  const [problem, setProblem] = useState("");
  const mutation = useMutation<Result>({
    mutationFn: () => run({ data: { specialist, cycleId, problem } }),
  });

  if (loading || !isEnabled("ai_specialists_pilot")) return null;
  const spec = SPECIALISTS[specialist];
  const res = mutation.data;

  const copy = (text: string) =>
    navigator.clipboard.writeText(text).then(
      () => toast.success("Draft copied. Paste it where your team reviews it."),
      () => toast.error("Copy failed. Select the text instead."),
    );

  return (
    <Card data-testid={`specialist-${specialist}`}>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4 text-primary" aria-hidden /> {spec.label}
          <Badge variant="outline">Pilot</Badge>
        </CardTitle>
        <p className="text-xs text-muted-foreground">Draft only. Nothing is saved, approved or marked complete.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <label className="text-sm font-medium" htmlFor={`sp-${specialist}`}>
          {specialist === "pdsa_coach" ? "What problem is the team working on?" : "Anything to focus on? (optional)"}
        </label>
        <Textarea
          id={`sp-${specialist}`}
          value={problem}
          maxLength={SPECIALIST_INPUT_MAX}
          onChange={(e) => setProblem(e.target.value)}
          placeholder="Aggregate, non-patient details only"
        />
        <p className="text-xs text-muted-foreground">{PHI_INPUT_NOTICE}</p>
        <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
          {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
          {mutation.isPending ? "Drafting…" : "Draft suggestions"}
        </Button>

        {mutation.isError && (
          <Alert variant="destructive"><AlertDescription>The request failed. Try again.</AlertDescription></Alert>
        )}
        {res && !res.ok && (
          <Alert variant="destructive" role="alert"><AlertDescription>{res.error}</AlertDescription></Alert>
        )}
        {res?.ok && (
          <div className="space-y-3" aria-live="polite">
            <Alert><AlertDescription>
              {res.sources_available === 0
                ? "No approved source documents are in your library. Every item is an unverified practice recommendation, not a cited HRSA requirement."
                : "Only source titles and metadata are available. Source text and sections have not been reviewed, so every item is an unverified practice recommendation, not a cited HRSA requirement."}
            </AlertDescription></Alert>
            {res.specialist === "pdsa_coach" && res.draft && "smart_aim" in res.draft && (() => {
              const d = res.draft as PdsaDraft;
              return (
                <div className="space-y-2 text-sm">
                  <p><strong>SMART aim:</strong> {d.smart_aim}</p>
                  <div><strong>Root-cause hypotheses (to test, not proven):</strong>
                    <ul className="list-disc pl-5">{d.root_cause_hypotheses.map((h) => <li key={h}>{h}</li>)}</ul></div>
                  <p><strong>Small-scale test:</strong> {d.small_test}</p>
                  {(["outcome", "process", "balancing"] as const).map((k) => (
                    <p key={k}><strong className="capitalize">{k} measure:</strong> {d.measures[k].name}. Numerator: {d.measures[k].numerator}. Denominator: {d.measures[k].denominator}.</p>
                  ))}
                  <p><strong>Owner role:</strong> {d.owner_role} · <strong>Study on:</strong> {d.study_date}</p>
                  <p><strong>Adopt:</strong> {d.decision_criteria.adopt}<br /><strong>Adapt:</strong> {d.decision_criteria.adapt}<br /><strong>Abandon:</strong> {d.decision_criteria.abandon}</p>
                  {d.review_questions.length > 0 && <div><strong>When you study results, ask:</strong>
                    <ul className="list-disc pl-5">{d.review_questions.map((q) => <li key={q}>{q}</li>)}</ul></div>}
                  {d.notes.map((n) => <p key={n.text}>{n.text}<Cite item={n} /></p>)}
                  <Button variant="outline" size="sm" onClick={() => copy(pdsaText(d))}><Copy className="mr-2 h-4 w-4" aria-hidden />Copy draft</Button>
                </div>
              );
            })()}
            {res.specialist === "hrsa_readiness" && res.checklist && res.draft && "steps" in res.draft && (() => {
              const d = res.draft as { summary: string; steps: HrsaStep[] };
              const checklist = res.checklist as ChecklistItem[];
              return (
                <div className="space-y-2 text-sm">
                  <ul className="space-y-1">
                    {checklist.map((c) => (
                      <li key={c.key} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
                        <span className={`rounded px-2 py-0.5 text-xs font-medium ${STATE_STYLE[c.state]}`}>{c.state}</span>
                        <span className="min-w-0"><a className="underline" href={c.link}>{c.label}</a> <span className="text-muted-foreground">{c.detail}</span></span>
                      </li>
                    ))}
                  </ul>
                  {d.summary && <p>{d.summary}</p>}
                  <ol className="list-decimal space-y-1 pl-5">
                    {d.steps.map((s) => (
                      <li key={s.text}>{s.text} <span className="text-muted-foreground">(proposed owner: {s.owner_role}; target {s.due_date})</span><Cite item={s} /></li>
                    ))}
                  </ol>
                  <Button variant="outline" size="sm" onClick={() => copy(hrsaText(checklist, d.steps))}><Copy className="mr-2 h-4 w-4" aria-hidden />Copy draft</Button>
                </div>
              );
            })()}
            <p className="text-xs text-muted-foreground">{AI_DISCLAIMER}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

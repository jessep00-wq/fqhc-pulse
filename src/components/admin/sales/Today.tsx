import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { computeRevenue, groupInbound, isOverdue, milestoneState, todayIso } from "@/lib/sales/salesModel";
import { useAccounts, useDrafts, useInbound, useProspects, useSalesWrite, useSettings, useTasks } from "./data";

export function Today({ go }: { go: (tab: string) => void }) {
  const today = todayIso();
  const { data: prospects = [] } = useProspects();
  const { data: tasks = [] } = useTasks();
  const { data: drafts = [] } = useDrafts();
  const { data: inbound } = useInbound();
  const { data: accounts } = useAccounts();
  const { data: settings } = useSettings();
  const done = useSalesWrite(async (id: string) => supabase.from("sales_tasks").update({ done_at: new Date().toISOString() }).eq("id", id), "Task done");

  const overdueProspects = prospects.filter((p) => !p.opted_out_at && isOverdue(p.next_action_due, today));
  const dueToday = prospects.filter((p) => !p.opted_out_at && p.next_action_due === today);
  const openTasks = tasks.filter((t) => !t.done_at).sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
  const overdueTasks = openTasks.filter((t) => isOverdue(t.due_date, today));
  const review = drafts.filter((d) => d.status === "in_review" || d.status === "draft");
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const groups = groupInbound(inbound?.records ?? []);
  const linked = new Set((inbound?.links ?? []).map((l) => `${l.source_table}:${l.source_id}`));
  const newInbound = groups.filter((g) => g.lastSeen >= weekAgo && !g.records.some((r) => linked.has(`${r.source}:${r.sourceId}`)));
  const now = new Date();
  const onboardingDue = accounts?.available ? accounts.onboarding.filter((o) => milestoneState(o.signals, now).some((m) => (m.due || m.overdue) && !o.checks.includes(m.day))) : [];
  const in30 = new Date(Date.now() + 30 * 86400000).toISOString();
  const renewals = accounts?.available && settings ? computeRevenue(accounts.rows, settings).customers.filter((c) => c.renewsAt && c.renewsAt <= in30) : [];
  const name = (id: string | null) => prospects.find((p) => p.id === id)?.name;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Box title={`Overdue (${overdueProspects.length + overdueTasks.length})`} tone="danger" empty="Nothing overdue.">
        {overdueProspects.map((p) => <Row key={p.id} text={`${p.name}: ${p.next_action ?? "Next action"}`} meta={`due ${p.next_action_due}`} />)}
        {overdueTasks.map((t) => <Row key={t.id} text={`${t.title}${name(t.prospect_id) ? ` (${name(t.prospect_id)})` : ""}`} meta={`due ${t.due_date}`} action={<Button size="sm" variant="ghost" onClick={() => done.mutate(t.id)}>Done</Button>} />)}
      </Box>
      <Box title={`Outreach waiting for approval (${review.length})`} empty="No drafts waiting." onMore={() => go("outreach")}>
        {review.slice(0, 6).map((d) => <Row key={d.id} text={name(d.prospect_id) ?? "Draft"} meta={d.status === "in_review" ? "In review" : "Draft"} />)}
      </Box>
      <Box title={`New inbound this week (${newInbound.length})`} empty="No new inbound leads this week." onMore={() => go("inbound")}>
        {newInbound.slice(0, 6).map((g) => <Row key={g.key} text={g.organization || g.name || g.email || "Lead"} meta={g.lastSeen.slice(0, 10)} />)}
      </Box>
      <Box title={`Due today (${dueToday.length + openTasks.filter((t) => t.due_date === today).length})`} empty="Nothing due today.">
        {dueToday.map((p) => <Row key={p.id} text={`${p.name}: ${p.next_action ?? ""}`} />)}
        {openTasks.filter((t) => t.due_date === today).map((t) => <Row key={t.id} text={t.title} action={<Button size="sm" variant="ghost" onClick={() => done.mutate(t.id)}>Done</Button>} />)}
      </Box>
      <Box title={`Onboarding check-ins (${onboardingDue.length})`} empty={accounts && !accounts.available ? "Unavailable right now." : "No check-ins due."} onMore={() => go("onboarding")}>
        {onboardingDue.map((o) => <Row key={o.organizationId} text={o.name} meta={`day ${Math.min(14, Math.floor((now.getTime() - new Date(o.signals.createdAt).getTime()) / 86400000) + 1)}`} />)}
      </Box>
      <Box title={`Renewals in 30 days (${renewals.length})`} empty="No renewals coming up." onMore={() => go("revenue")}>
        {renewals.map((c) => <Row key={c.organizationId} text={c.name ?? "Customer"} meta={c.renewsAt!.slice(0, 10)} />)}
      </Box>
    </div>
  );
}

function Box({ title, children, empty, tone, onMore }: { title: string; children: React.ReactNode; empty: string; tone?: "danger"; onMore?: () => void }) {
  const items = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  return (
    <Card className={tone === "danger" && items.length ? "border-destructive/40" : ""}>
      <CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-base">{title}</CardTitle>{onMore && <Button size="sm" variant="link" onClick={onMore}>Open</Button>}</CardHeader>
      <CardContent className="space-y-1">{items.length ? items : <p className="text-sm text-muted-foreground">{empty}</p>}</CardContent>
    </Card>
  );
}
function Row({ text, meta, action }: { text: string; meta?: string; action?: React.ReactNode }) {
  return <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm"><span className="min-w-0 truncate">{text}</span><span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">{meta}{action}</span></div>;
}

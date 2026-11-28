import { Link } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  computeRevenue,
  isActivated,
  milestoneState,
  pipelineValue,
  renewalInWindow,
} from "@/lib/sales/salesModel";
import {
  useSalesClient,
  useAccounts,
  useProspects,
  useSalesWrite,
  useSettings,
  usd,
} from "./data";

export function Onboarding() {
  const supabase = useSalesClient();
  const { data, isLoading } = useAccounts();
  const toggle = useSalesWrite(
    async (v: { org: string; day: number; on: boolean }) =>
      v.on
        ? supabase
            .from("sales_onboarding_checks")
            .upsert({ linked_organization_id: v.org, milestone_day: v.day })
        : supabase
            .from("sales_onboarding_checks")
            .delete()
            .eq("linked_organization_id", v.org)
            .eq("milestone_day", v.day),
  );
  if (isLoading)
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!data?.available)
    return (
      <p role="alert" className="text-sm text-warning">
        Onboarding data is unavailable right now.
      </p>
    );
  if (!data.onboarding.length)
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No real health centers signed up in the last 21 days.
        </CardContent>
      </Card>
    );
  const now = new Date();
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Milestones are met only by what the health center actually did in
        MeasureWise. Tick "checked in" when you have personally followed up.
      </p>
      {data.onboarding.map((o) => {
        const ms = milestoneState(o.signals, now);
        return (
          <Card key={o.organizationId}>
            <CardHeader className="pb-2">
              <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                <Link
                  to="/admin/account/$orgId"
                  params={{ orgId: o.organizationId }}
                  className="text-primary hover:underline"
                >
                  {o.name}
                </Link>
                {isActivated(o.signals) ? (
                  <Badge>Activated</Badge>
                ) : (
                  <Badge variant="secondary">Not activated</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {ms.map((m) => (
                <div
                  key={m.day}
                  className={`rounded-md border p-2 text-sm ${m.overdue ? "border-destructive/50" : ""}`}
                >
                  <div className="font-medium">
                    Day {m.day}: {m.label}
                  </div>
                  <div
                    className={
                      m.met
                        ? "text-success"
                        : m.overdue
                          ? "text-destructive"
                          : "text-muted-foreground"
                    }
                  >
                    {m.met
                      ? "Done"
                      : m.overdue
                        ? "Overdue"
                        : m.due
                          ? "Due today"
                          : "Upcoming"}
                  </div>
                  <label className="mt-1 flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      disabled={toggle.isPending}
                      checked={o.checks.includes(m.day)}
                      onChange={(e) =>
                        toggle.mutate({
                          org: o.organizationId,
                          day: m.day,
                          on: e.target.checked,
                        })
                      }
                    />
                    Checked in
                  </label>
                </div>
              ))}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

export function Revenue() {
  const { data, isLoading } = useAccounts();
  const { data: settings } = useSettings();
  const { data: prospects = [] } = useProspects();
  if (isLoading || !settings)
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  const rev = data?.available ? computeRevenue(data.rows, settings) : null;
  const pipe = pipelineValue(prospects);
  const t = settings.targets;
  const renewals =
    rev?.customers.filter((c) => renewalInWindow(c.renewsAt, new Date())) ?? [];
  return (
    <div className="space-y-4">
      <section aria-label="Actual revenue" className="space-y-2">
        <h3 className="font-semibold">
          Actual revenue (live Stripe subscriptions)
        </h3>
        {!rev ? (
          <p role="alert" className="text-sm text-warning">
            Unavailable: live subscription data could not be read.
          </p>
        ) : (
          <>
            {rev.unknown > 0 && (
              <p role="alert" className="text-sm text-destructive">
                Revenue unavailable for {rev.unknown} customer(s): billing
                interval or actual amount is unverified.
              </p>
            )}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat
                label="MRR"
                value={rev.mrr === null ? "Unavailable" : usd(rev.mrr)}
              />
              <Stat
                label="ARR"
                value={rev.arr === null ? "Unavailable" : usd(rev.arr)}
              />
              <Stat
                label="Paying customers"
                value={String(rev.paidCustomers)}
              />
              <Stat
                label="Paid plan, still in trial"
                value={String(rev.paidTrialing)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Counts only live subscriptions with a Stripe ID, one per health
              center, excluding test workspaces and free trials. Totals require
              verified Stripe amounts, currency, discounts and billing
              intervals. Missing details are never replaced by planning prices.
            </p>
          </>
        )}
      </section>
      <section aria-label="Targets" className="space-y-2">
        <h3 className="font-semibold">Targets</h3>
        <Target
          label={`Founding customers (${t.founding})`}
          value={rev?.paidCustomers ?? 0}
          goal={t.founding}
        />
        <Target
          label={`Customers by end of 2027 (${t.customers2027})`}
          value={rev?.paidCustomers ?? 0}
          goal={t.customers2027}
        />
        {rev?.arr != null ? (
          <Target
            label={`ARR by end of 2027 (${usd(t.arr2027)})`}
            value={rev?.arr ?? 0}
            goal={t.arr2027}
            money
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            ARR target progress unavailable.
          </p>
        )}
      </section>
      <section aria-label="Pipeline estimate" className="space-y-1">
        <h3 className="font-semibold">Pipeline (estimate, not revenue)</h3>
        <p className="text-2xl font-semibold">{usd(pipe)}</p>
        <p className="text-xs text-muted-foreground">
          Sum of your own estimated annual values on open prospects. Not
          included in MRR or ARR.
        </p>
      </section>
      <section aria-label="Renewals" className="space-y-1">
        <h3 className="font-semibold">Renewals in the next 30 days</h3>
        {!renewals.length ? (
          <p className="text-sm text-muted-foreground">None.</p>
        ) : (
          renewals.map((c) => (
            <div key={c.organizationId} className="text-sm">
              {c.name ?? c.organizationId}: {c.plan}, renews{" "}
              {c.renewsAt?.slice(0, 10)}
            </div>
          ))
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="py-3">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-xl font-semibold">{value}</div>
      </CardContent>
    </Card>
  );
}
function Target({
  label,
  value,
  goal,
  money,
}: {
  label: string;
  value: number;
  goal: number;
  money?: boolean;
}) {
  const pct = goal ? Math.min(100, Math.round((value / goal) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span>
          {money ? usd(value) : value} ({pct}%)
        </span>
      </div>
      <Progress value={pct} aria-label={label} />
    </div>
  );
}

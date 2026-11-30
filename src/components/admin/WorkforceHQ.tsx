import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { ArrowRight, RefreshCw, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getWorkforceEvidence } from "@/lib/workforce/workforce.functions";
import {
  AUDIT_DATE,
  DOCUMENT_REVIEW_DATE,
  MANUAL_BASELINE,
  workforcePriorities,
  type Destination,
  type Evidence,
} from "@/lib/workforce/workforceModel";

function WorkflowLink({
  destination,
  children,
  ...props
}: {
  destination: Destination;
  children: React.ReactNode;
} & Omit<React.ComponentPropsWithoutRef<"a">, "href" | "children">) {
  if (destination === "marketing")
    return (
      <Link {...props} to="/admin/marketing">
        {children}
      </Link>
    );
  if (destination === "billing")
    return (
      <Link {...props} to="/admin/billing">
        {children}
      </Link>
    );
  if (destination === "terms")
    return (
      <Link {...props} to="/terms">
        {children}
      </Link>
    );
  const tab =
    destination === "accounts"
      ? "onboarding"
      : destination === "sales"
        ? "today"
        : destination;
  return (
    <Link {...props} to="/admin/sales" search={{ tab }}>
      {children}
    </Link>
  );
}
function Source({ evidence }: { evidence: Evidence<unknown> }) {
  return (
    <div className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground break-words">
      <p>{evidence.source}</p>
      <p>
        {evidence.status === "checked" ? "Checked" : "Read failed"}:{" "}
        <time dateTime={evidence.checkedAt}>{evidence.checkedAt}</time>
      </p>
      {evidence.status === "unavailable" && (
        <p role="alert" className="mt-1 text-destructive">
          {evidence.error}
        </p>
      )}
    </div>
  );
}
export function WorkforceHQ() {
  const read = useServerFn(getWorkforceEvidence);
  const query = useQuery({
    queryKey: ["workforce", "evidence"],
    queryFn: () => read(),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: Infinity,
    gcTime: 0,
  });
  // Never display a prior successful snapshot as the outcome of a failed refresh.
  const facts = query.isError ? undefined : query.data;
  const roles = facts
    ? [
        {
          name: "Sales",
          evidence: facts.sales,
          summary:
            facts.sales.status === "checked"
              ? `${facts.sales.data.open} open prospects. ${facts.sales.data.overdue} overdue actions or tasks. ${facts.sales.data.suppressed} suppressed prospects excluded.`
              : "Sales evidence unavailable.",
          action: "Review Today",
          destination: "sales" as const,
        },
        {
          name: "Marketing",
          evidence: facts.marketing,
          summary:
            facts.marketing.status === "checked"
              ? `${facts.marketing.data.draft} drafts to review. ${facts.marketing.data.ready} marked ready in the existing queue.`
              : "Marketing evidence unavailable.",
          action: "Review marketing queue",
          destination: "marketing" as const,
        },
        {
          name: "Customer Success",
          evidence: facts.accounts,
          summary:
            facts.accounts.status === "checked"
              ? `${facts.accounts.data.onboarding} eligible recent workspaces. ${facts.accounts.data.overdueMilestones} overdue milestones from actual activity.`
              : "Trial and onboarding evidence unavailable.",
          action: "Review onboarding",
          destination: "accounts" as const,
        },
        {
          name: "Finance",
          evidence: facts.accounts,
          summary:
            facts.accounts.status === "checked"
              ? `${facts.accounts.data.paying} qualifying subscription accounts. MRR: ${facts.accounts.data.mrr === null ? "unavailable" : `$${facts.accounts.data.mrr.toFixed(2)}`}. ARR: ${facts.accounts.data.arr === null ? "unavailable" : `$${facts.accounts.data.arr.toFixed(2)}`}.`
              : "Verified revenue unavailable.",
          action: "Review billing",
          destination: "billing" as const,
        },
      ]
    : [];
  return (
    <div className="mx-auto max-w-6xl space-y-6 text-foreground">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <UsersRound className="h-6 w-6 text-primary" />
            Workforce HQ
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Founder-only · Phase 1 · Read-only
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Deterministic summaries. No model integration or model charges. Due
            dates use UTC.
          </p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link to="/admin/governance">Private governance register <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
        </div>
        <Button
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`}
          />
          {query.isFetching ? "Checking evidence..." : "Run evidence refresh"}
        </Button>
      </header>
      {query.isPending && <p role="status">Checking existing sources...</p>}
      {query.isError && (
        <p role="alert" className="text-destructive">
          Evidence could not be loaded. No current counts are available. Retry
          the refresh.
        </p>
      )}
      {facts && (
        <>
          <section
            aria-labelledby="chief-title"
            className="border-y border-border py-5"
          >
            <h2 id="chief-title" className="text-lg font-semibold">
              Chief of Staff
            </h2>
            <p className="mb-4 text-sm text-muted-foreground">
              Blockers first, then overdue work and review queues.
            </p>
            <ol className="divide-y divide-border">
              {workforcePriorities(facts).map((p, i) => (
                <li
                  key={p.title}
                  className="flex flex-wrap items-start justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium">
                      {i + 1}. {p.title}
                    </h3>
                    <p className="text-sm text-muted-foreground">{p.action}</p>
                    <p className="mt-1 break-words text-xs text-muted-foreground">
                      Source: {p.source}
                    </p>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <WorkflowLink destination={p.destination}>
                      Open workflow <ArrowRight className="ml-2 h-4 w-4" />
                    </WorkflowLink>
                  </Button>
                </li>
              ))}
            </ol>
          </section>
          <section
            aria-label="Role evidence"
            className="grid gap-4 md:grid-cols-2"
          >
            {roles.map((role) => (
              <article
                key={role.name}
                className="min-w-0 rounded-lg border border-border bg-card p-5"
              >
                <h2 className="text-lg font-semibold">{role.name}</h2>
                <p className="my-3 text-sm">{role.summary}</p>
                {role.name === "Finance" && (
                  <p className="mb-3 text-xs text-muted-foreground">
                    Manual baseline, {MANUAL_BASELINE.date}:{" "}
                    {MANUAL_BASELINE.paying} paying customers, $
                    {MANUAL_BASELINE.revenue} revenue. {MANUAL_BASELINE.source}.
                    Not a current billing claim.
                  </p>
                )}
                <Button asChild variant="outline" size="sm">
                  <WorkflowLink destination={role.destination}>
                    {role.action}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </WorkflowLink>
                </Button>
                <Source evidence={role.evidence} />
              </article>
            ))}
            <article className="min-w-0 rounded-lg border border-border bg-card p-5">
              <h2 className="text-lg font-semibold">Product / Security</h2>
              <p className="my-3 text-sm">
                Checked-in audit reports 142 passing tests on {AUDIT_DATE}. This
                is historical evidence, not current live health. Pending
                database guards, founder-session checks and Stripe metadata
                remain activation gaps.
              </p>
              <p className="text-sm">
                Legal blocker: Terms section 5 suggests a separate PHI
                agreement, conflicting with the no-PHI policy. Public policies
                are unchanged.
              </p>
              <div className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground break-words">
                Sources: docs/sales-operational-audit.md;
                docs/sales-repair.pending.sql; src/pages/TermsOfService.tsx.
                Reviewed {DOCUMENT_REVIEW_DATE}. Refresh does not rerun tests,
                security scans or legal review.
              </div>
            </article>
            <article className="min-w-0 rounded-lg border border-border bg-card p-5">
              <h2 className="text-lg font-semibold">Inbound evidence</h2>
              <p className="my-3 text-sm">
                {facts.inbound.status === "checked"
                  ? `${facts.inbound.data.eligible} unsuppressed groups with unlinked sources. ${facts.inbound.data.suppressed} suppressed groups excluded.`
                  : "Inbound counts unavailable."}
              </p>
              <Button asChild variant="outline" size="sm">
                <WorkflowLink destination="inbound">
                  Review source records
                  <ArrowRight className="ml-2 h-4 w-4" />
                </WorkflowLink>
              </Button>
              <Source evidence={facts.inbound} />
            </article>
          </section>
        </>
      )}
    </div>
  );
}

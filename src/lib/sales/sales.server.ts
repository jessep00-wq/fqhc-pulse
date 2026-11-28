// Server-only reads for the Sales Command Center. Callers must verify founder admin first.
import type { InboundRecord, OrgSignals, SubRow } from "./salesModel";
import { normalizeEmail } from "./salesModel";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Admin = SupabaseClient<Database>;
type ReadQuery<T> = PromiseLike<{ data: T[] | null; error: unknown }> & {
  order(column: string, options?: { ascending?: boolean }): ReadQuery<T>;
  range(from: number, to: number): ReadQuery<T>;
};

async function pages<T>(query: ReadQuery<T>, order = "created_at") {
  const rows: T[] = [];
  try {
    for (let from = 0; from < 50000; from += 500) {
      const { data, error } = await query
        .order(order, { ascending: false })
        .order("id")
        .range(from, from + 499);
      if (error) throw error;
      rows.push(...(data ?? []));
      if ((data?.length ?? 0) < 500) return { data: rows, ok: true };
    }
    throw new Error("Sales source exceeds safe read limit");
  } catch (error) {
    console.error("sales paged read failed", error);
    return { data: [], ok: false };
  }
}

async function ownerEmails(
  admin: Admin,
): Promise<{ map: Map<string, string>; ok: boolean }> {
  const map = new Map<string, string>();
  try {
    for (let page = 1; page <= 10; page++) {
      const { data, error } = await admin.auth.admin.listUsers({
        page,
        perPage: 1000,
      });
      if (error) return { map, ok: false };
      if (!data?.users?.length) return { map, ok: true };
      for (const u of data.users) if (u.email) map.set(u.id, u.email);
      if (data.users.length < 1000) return { map, ok: true };
    }
  } catch (e) {
    console.error("listUsers failed", e);
  }
  return { map, ok: false };
}

export async function loadInbound(admin: Admin) {
  const [
    contacts,
    readiness,
    playbook,
    waitlist,
    orgs,
    suppressed,
    links,
    salesSuppressions,
  ] = await Promise.all([
    pages(
      admin
        .from("contact_submissions")
        .select(
          "id,name,email,organization_name,role,number_of_sites,topic,message,unsubscribed_at,created_at",
        ),
    ),
    pages(
      admin
        .from("readiness_submissions")
        .select(
          "id,first_name,email,health_center,state,score,tier,created_at",
        ),
    ),
    pages(
      admin
        .from("playbook_leads")
        .select(
          "id,full_name,work_email,health_center_name,role,source,created_at",
        ),
    ),
    pages(
      admin
        .from("store_waitlist_signups")
        .select("id,email,product_slug,intent,created_at"),
    ),
    pages(
      admin
        .from("organizations")
        .select("id,name,owner_id,created_at,is_test,archived_at")
        .eq("is_test", false)
        .is("archived_at", null),
    ),
    pages(admin.from("suppressed_emails").select("id,email,created_at")),
    pages(
      admin
        .from("sales_lead_links")
        .select("id,source_table,source_id,prospect_id,created_at"),
    ),
    pages(
      admin.from("sales_suppressions").select("id,email,domain,created_at"),
    ),
  ]);
  const owners = orgs.data.length
    ? await ownerEmails(admin)
    : { map: new Map<string, string>(), ok: true };
  const sup = new Set(
    [...suppressed.data, ...salesSuppressions.data].map((s) =>
      normalizeEmail(s.email),
    ),
  );
  const domains = new Set(
    salesSuppressions.data
      .map((s) => s.domain?.trim().toLowerCase())
      .filter(Boolean),
  );
  const out = (e: string | null) => {
    const normalized = normalizeEmail(e);
    return (
      !!normalized &&
      (sup.has(normalized) || domains.has(normalized.split("@")[1]))
    );
  };
  const records: InboundRecord[] = [
    ...contacts.data.map((r) => ({
      source: "contact_submissions" as const,
      sourceId: r.id,
      email: r.email,
      name: r.name,
      organization: r.organization_name,
      role: r.role,
      state: null,
      sites: r.number_of_sites,
      detail: r.topic || (r.message ? String(r.message).slice(0, 160) : null),
      createdAt: r.created_at,
      optedOut: !!r.unsubscribed_at || out(r.email),
    })),
    ...readiness.data.map((r) => ({
      source: "readiness_submissions" as const,
      sourceId: r.id,
      email: r.email,
      name: r.first_name,
      organization: r.health_center,
      role: null,
      state: r.state,
      sites: null,
      detail:
        r.score != null
          ? `Score ${r.score}${r.tier ? ` (${r.tier})` : ""}`
          : null,
      createdAt: r.created_at,
      optedOut: out(r.email),
    })),
    ...playbook.data.map((r) => ({
      source: "playbook_leads" as const,
      sourceId: r.id,
      email: r.work_email,
      name: r.full_name,
      organization: r.health_center_name,
      role: r.role,
      state: null,
      sites: null,
      detail: r.source,
      createdAt: r.created_at,
      optedOut: out(r.work_email),
    })),
    ...waitlist.data.map((r) => ({
      source: "store_waitlist_signups" as const,
      sourceId: r.id,
      email: r.email,
      name: null,
      organization: null,
      role: null,
      state: null,
      sites: null,
      detail: `${r.product_slug} (${r.intent})`,
      createdAt: r.created_at,
      optedOut: out(r.email),
    })),
    ...orgs.data.map((r) => {
      const e = r.owner_id ? (owners.map.get(r.owner_id) ?? null) : null;
      return {
        source: "trial" as const,
        sourceId: r.id,
        email: e,
        name: null,
        organization: r.name,
        role: "Workspace owner",
        state: null,
        sites: null,
        detail: "Health center workspace",
        createdAt: r.created_at,
        optedOut: out(e),
      };
    }),
  ];
  const unavailable = [
    !contacts.ok && "Contact form",
    !readiness.ok && "Readiness check",
    !playbook.ok && "Playbook downloads",
    !waitlist.ok && "Store waitlist",
    !orgs.ok && "Trial signups",
    !owners.ok && "Trial owner addresses",
    !suppressed.ok && "Email suppression",
    !salesSuppressions.ok && "Sales suppression",
    !links.ok && "Pipeline source links",
  ].filter(Boolean) as string[];
  return {
    records,
    links: links.data as {
      source_table: string;
      source_id: string;
      prospect_id: string;
    }[],
    unavailable,
  };
}

export async function loadAccounts(admin: Admin) {
  const [subs, orgs] = await Promise.all([
    pages(
      admin
        .from("subscriptions")
        .select(
          "id,created_at,organization_id,plan,status,environment,stripe_subscription_id,stripe_price_id,current_period_end,updated_at,trial_end,cancel_at_period_end",
        ),
    ),
    pages(
      admin
        .from("organizations")
        .select("id,name,created_at,is_test,archived_at,data_mode"),
    ),
  ]);
  if (!subs.ok || !orgs.ok) return { available: false as const };
  const orgMap = new Map(orgs.data.map((o) => [o.id, o]));
  const rows: SubRow[] = subs.data.map((s) => ({
    ...s,
    org_is_test: orgMap.get(s.organization_id)?.is_test ?? null,
    org_archived: !!orgMap.get(s.organization_id)?.archived_at,
    org_name: orgMap.get(s.organization_id)?.name ?? null,
  }));

  // Onboarding: real orgs created in the last 21 days, with live trial or paid status.
  const since = new Date(Date.now() - 21 * 86400000).toISOString();
  const eligibleOrgs = new Set(
    rows
      .filter(
        (r) =>
          r.environment === "live" &&
          ["trialing", "active", "past_due"].includes(r.status),
      )
      .map((r) => r.organization_id),
  );
  const recent = orgs.data.filter(
    (o) =>
      o.is_test === false &&
      !o.archived_at &&
      o.data_mode === "live" &&
      o.created_at >= since &&
      eligibleOrgs.has(o.id),
  );
  const ids = recent.map((o) => o.id);
  const count = async (
    table:
      | "profiles"
      | "team_invitations"
      | "pdsa_cycles"
      | "uds_trends"
      | "measure_goals"
      | "tasks",
    excludeDeleted = false,
  ) => {
    if (!ids.length) return new Map<string, number>();
    let q = admin
      .from(table)
      .select("id,created_at,organization_id")
      .in("organization_id", ids);
    if (excludeDeleted) q = q.is("deleted_at", null);
    const r = await pages(q);
    if (!r.ok) throw new Error("Onboarding activity is unavailable");
    const m = new Map<string, number>();
    for (const x of r.data) {
      if (!x.organization_id) continue;
      m.set(x.organization_id, (m.get(x.organization_id) ?? 0) + 1);
    }
    return m;
  };
  const [members, invites, cycles, trends, goals, tasks, checks] =
    await Promise.all([
      count("profiles"),
      count("team_invitations"),
      count("pdsa_cycles", true),
      count("uds_trends"),
      count("measure_goals"),
      count("tasks"),
      pages(
        admin
          .from("sales_onboarding_checks")
          .select("id,linked_organization_id,milestone_day,done_at,note"),
        "done_at",
      ),
    ]);
  if (!checks.ok) throw new Error("Onboarding check-in history unavailable");
  const paidOrgs = new Set(
    rows
      .filter(
        (r) =>
          r.environment === "live" &&
          r.stripe_subscription_id &&
          r.plan !== "free" &&
          (r.status === "active" || r.status === "past_due"),
      )
      .map((r) => r.organization_id),
  );
  const onboarding = recent.map((o) => ({
    organizationId: o.id,
    name: o.name as string,
    signals: {
      createdAt: o.created_at,
      members: members.get(o.id) ?? 0,
      invites: invites.get(o.id) ?? 0,
      cycles: cycles.get(o.id) ?? 0,
      trendRows: trends.get(o.id) ?? 0,
      goals: goals.get(o.id) ?? 0,
      tasks: tasks.get(o.id) ?? 0,
      paid: paidOrgs.has(o.id),
    } satisfies OrgSignals,
    checks: checks.data
      .filter((c) => c.linked_organization_id === o.id)
      .map((c) => c.milestone_day as number),
  }));
  return { available: true as const, rows, onboarding };
}

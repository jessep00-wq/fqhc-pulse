// Server-only reads for the Sales Command Center. Callers must verify founder admin first.
import type { InboundRecord, OrgSignals, SubRow } from "./salesModel";

type Admin = any;

async function safe<T>(p: PromiseLike<{ data: T | null; error: unknown }>): Promise<{ data: T; ok: boolean }> {
  try {
    const { data, error } = await p;
    if (error) { console.error("sales read failed", error); return { data: [] as unknown as T, ok: false }; }
    return { data: (data ?? []) as T, ok: true };
  } catch (e) {
    console.error("sales read failed", e);
    return { data: [] as unknown as T, ok: false };
  }
}

async function ownerEmails(admin: Admin): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    for (let page = 1; page <= 10; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error || !data?.users?.length) break;
      for (const u of data.users) if (u.email) map.set(u.id, u.email);
      if (data.users.length < 1000) break;
    }
  } catch (e) { console.error("listUsers failed", e); }
  return map;
}

export async function loadInbound(admin: Admin) {
  const [contacts, readiness, playbook, waitlist, orgs, suppressed, links] = await Promise.all([
    safe<any[]>(admin.from("contact_submissions").select("id,name,email,organization_name,role,number_of_sites,topic,message,unsubscribed_at,created_at").order("created_at", { ascending: false }).limit(2000)),
    safe<any[]>(admin.from("readiness_submissions").select("id,first_name,email,health_center,state,score,tier,created_at").order("created_at", { ascending: false }).limit(2000)),
    safe<any[]>(admin.from("playbook_leads").select("id,full_name,work_email,health_center_name,role,source,created_at").order("created_at", { ascending: false }).limit(2000)),
    safe<any[]>(admin.from("store_waitlist_signups").select("id,email,product_slug,intent,created_at").order("created_at", { ascending: false }).limit(2000)),
    safe<any[]>(admin.from("organizations").select("id,name,owner_id,created_at,is_test,archived_at").eq("is_test", false).is("archived_at", null).order("created_at", { ascending: false }).limit(2000)),
    safe<any[]>(admin.from("suppressed_emails").select("email").limit(10000)),
    safe<any[]>(admin.from("sales_lead_links").select("source_table,source_id,prospect_id")),
  ]);
  const owners = orgs.data.length ? await ownerEmails(admin) : new Map<string, string>();
  const sup = new Set(suppressed.data.map((s) => String(s.email).toLowerCase()));
  const out = (e: string | null) => !!e && sup.has(e.toLowerCase());
  const records: InboundRecord[] = [
    ...contacts.data.map((r) => ({ source: "contact_submissions" as const, sourceId: r.id, email: r.email, name: r.name, organization: r.organization_name, role: r.role, state: null, sites: r.number_of_sites, detail: r.topic || (r.message ? String(r.message).slice(0, 160) : null), createdAt: r.created_at, optedOut: !!r.unsubscribed_at || out(r.email) })),
    ...readiness.data.map((r) => ({ source: "readiness_submissions" as const, sourceId: r.id, email: r.email, name: r.first_name, organization: r.health_center, role: null, state: r.state, sites: null, detail: r.score != null ? `Score ${r.score}${r.tier ? ` (${r.tier})` : ""}` : null, createdAt: r.created_at, optedOut: out(r.email) })),
    ...playbook.data.map((r) => ({ source: "playbook_leads" as const, sourceId: r.id, email: r.work_email, name: r.full_name, organization: r.health_center_name, role: r.role, state: null, sites: null, detail: r.source, createdAt: r.created_at, optedOut: out(r.work_email) })),
    ...waitlist.data.map((r) => ({ source: "store_waitlist_signups" as const, sourceId: r.id, email: r.email, name: null, organization: null, role: null, state: null, sites: null, detail: `${r.product_slug} (${r.intent})`, createdAt: r.created_at, optedOut: out(r.email) })),
    ...orgs.data.map((r) => { const e = owners.get(r.owner_id) ?? null; return { source: "trial" as const, sourceId: r.id, email: e, name: null, organization: r.name, role: "Workspace owner", state: null, sites: null, detail: "Health center workspace", createdAt: r.created_at, optedOut: out(e) }; }),
  ];
  const unavailable = [
    !contacts.ok && "Contact form", !readiness.ok && "Readiness check", !playbook.ok && "Playbook downloads",
    !waitlist.ok && "Store waitlist", !orgs.ok && "Trial signups",
  ].filter(Boolean) as string[];
  return { records, links: links.data as { source_table: string; source_id: string; prospect_id: string }[], unavailable };
}

export async function loadAccounts(admin: Admin) {
  const [subs, orgs] = await Promise.all([
    safe<any[]>(admin.from("subscriptions").select("organization_id,plan,status,environment,stripe_subscription_id,stripe_price_id,current_period_end,updated_at,trial_end")),
    safe<any[]>(admin.from("organizations").select("id,name,created_at,is_test,archived_at")),
  ]);
  if (!subs.ok || !orgs.ok) return { available: false as const };
  const orgMap = new Map(orgs.data.map((o) => [o.id, o]));
  const rows: SubRow[] = subs.data.map((s) => ({ ...s, org_is_test: orgMap.get(s.organization_id)?.is_test ?? null, org_name: orgMap.get(s.organization_id)?.name ?? null }));

  // Onboarding: real orgs created in the last 21 days, with live trial or paid status.
  const since = new Date(Date.now() - 21 * 86400000).toISOString();
  const recent = orgs.data.filter((o) => !o.is_test && !o.archived_at && o.created_at >= since);
  const ids = recent.map((o) => o.id);
  const count = async (table: string, extra?: (q: any) => any) => {
    if (!ids.length) return new Map<string, number>();
    let q = admin.from(table).select("organization_id").in("organization_id", ids);
    if (extra) q = extra(q);
    const r = await safe<any[]>(q);
    const m = new Map<string, number>();
    for (const x of r.data) m.set(x.organization_id, (m.get(x.organization_id) ?? 0) + 1);
    return m;
  };
  const [members, invites, cycles, trends, goals, tasks, checks] = await Promise.all([
    count("profiles"), count("team_invitations"), count("pdsa_cycles", (q) => q.is("deleted_at", null)),
    count("uds_trends"), count("measure_goals"), count("tasks"),
    safe<any[]>(admin.from("sales_onboarding_checks").select("linked_organization_id,milestone_day,done_at,note")),
  ]);
  const paidOrgs = new Set(rows.filter((r) => r.environment === "live" && r.stripe_subscription_id && r.plan !== "free" && (r.status === "active" || r.status === "past_due")).map((r) => r.organization_id));
  const onboarding = recent.map((o) => ({
    organizationId: o.id, name: o.name as string,
    signals: {
      createdAt: o.created_at, members: members.get(o.id) ?? 0, invites: invites.get(o.id) ?? 0, cycles: cycles.get(o.id) ?? 0,
      trendRows: trends.get(o.id) ?? 0, goals: goals.get(o.id) ?? 0, tasks: tasks.get(o.id) ?? 0, paid: paidOrgs.has(o.id),
    } satisfies OrgSignals,
    checks: checks.data.filter((c) => c.linked_organization_id === o.id).map((c) => c.milestone_day as number),
  }));
  return { available: true as const, rows, onboarding };
}

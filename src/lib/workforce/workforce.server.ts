import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { loadAccounts, loadInbound } from "@/lib/sales/sales.server";
import {
  computeRevenue,
  DEFAULT_SETTINGS,
  groupInbound,
  milestoneState,
  OPEN_STAGES,
} from "@/lib/sales/salesModel";
import type { Evidence, WorkforceFacts } from "./workforceModel";

type Client = SupabaseClient<Database>;
type Query<T> = PromiseLike<{ data: T[] | null; error: unknown }> & {
  order(column: string): Query<T>;
  range(from: number, to: number): Query<T>;
};
async function readRows<T>(query: Query<T>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; from < 10000; from += 500) {
    const result = await query.order("id").range(from, from + 499);
    if (result.error || result.data === null)
      throw new Error("Source unavailable");
    rows.push(...result.data);
    if (result.data.length < 500) return rows;
  }
  throw new Error("Source exceeds Phase 1 read limit");
}
async function evidence<T>(
  source: string,
  read: () => Promise<T>,
): Promise<Evidence<T>> {
  try {
    const data = await read();
    return {
      source,
      checkedAt: new Date().toISOString(),
      status: "checked",
      data,
    };
  } catch {
    return {
      source,
      checkedAt: new Date().toISOString(),
      status: "unavailable",
      error:
        "Read failed or exceeded its safety limit. Counts are unavailable, not zero.",
    };
  }
}

/** Called only after assertFounder. Personal fields remain server-side; DTO contains aggregate facts only. */
export async function loadWorkforce(
  client: Client,
  admin: Client,
): Promise<WorkforceFacts> {
  const now = new Date();
  // Date-only sales actions use UTC here, explicitly labeled in the UI.
  const today = now.toISOString().slice(0, 10);
  const inboundPromise = loadInbound(admin);
  const [sales, inbound, accounts, marketing] = await Promise.all([
    evidence("Sales pipeline, tasks and suppression (UTC dates)", async () => {
      const [
        prospects,
        contacts,
        tasks,
        drafts,
        suppressions,
        globalSuppressions,
        input,
      ] = await Promise.all([
        readRows(
          client
            .from("sales_prospects")
            .select("id,stage,opted_out_at,next_action,next_action_due"),
        ),
        readRows(
          client
            .from("sales_contacts")
            .select("id,prospect_id,email,opted_out_at"),
        ),
        readRows(
          client.from("sales_tasks").select("id,prospect_id,due_date,done_at"),
        ),
        readRows(
          client
            .from("sales_outreach_drafts")
            .select("id,prospect_id,contact_id,status"),
        ),
        readRows(client.from("sales_suppressions").select("id,email,domain")),
        readRows(admin.from("suppressed_emails").select("id,email")),
        inboundPromise,
      ]);
      if (input.unavailable.length)
        throw new Error("Suppression source unavailable");
      const suppressedEmails = new Set(
        input.records
          .filter((r) => r.optedOut)
          .map((r) => r.email?.trim().toLowerCase())
          .filter(Boolean),
      );
      globalSuppressions.forEach((s) =>
        suppressedEmails.add(s.email.trim().toLowerCase()),
      );
      const blocked = new Set(
        prospects.filter((p) => p.opted_out_at).map((p) => p.id),
      );
      for (const c of contacts) {
        const email = c.email?.trim().toLowerCase();
        if (
          c.opted_out_at ||
          (email &&
            (suppressedEmails.has(email) ||
              suppressions.some(
                (s) =>
                  s.email?.trim().toLowerCase() === email ||
                  (s.domain &&
                    s.domain.trim().toLowerCase() === email.split("@")[1]),
              )))
        )
          blocked.add(c.prospect_id);
      }
      const open = prospects.filter(
        (p) => OPEN_STAGES.some((s) => s === p.stage) && !blocked.has(p.id),
      );
      const openIds = new Set(open.map((p) => p.id));
      return {
        open: open.length,
        suppressed: blocked.size,
        overdue:
          open.filter((p) => p.next_action_due && p.next_action_due < today)
            .length +
          tasks.filter(
            (t) =>
              !t.done_at &&
              t.due_date &&
              t.due_date < today &&
              (!t.prospect_id || openIds.has(t.prospect_id)),
          ).length,
        missingAction: open.filter(
          (p) => !p.next_action?.trim() || !p.next_action_due,
        ).length,
        review: drafts.filter(
          (d) =>
            ["draft", "in_review"].includes(d.status) &&
            openIds.has(d.prospect_id) &&
            (!d.contact_id ||
              contacts.some(
                (c) =>
                  c.id === d.contact_id &&
                  c.prospect_id === d.prospect_id &&
                  !c.opted_out_at,
              )),
        ).length,
      };
    }),
    evidence("Existing inbound sources and source links", async () => {
      const result = await inboundPromise;
      if (result.unavailable.length)
        throw new Error("Inbound source unavailable");
      const groups = groupInbound(result.records);
      const linked = new Set(
        result.links.map((l) => `${l.source_table}:${l.source_id}`),
      );
      return {
        eligible: groups.filter(
          (g) =>
            !g.optedOut &&
            g.records.some((r) => !linked.has(`${r.source}:${r.sourceId}`)),
        ).length,
        suppressed: groups.filter((g) => g.optedOut).length,
      };
    }),
    evidence(
      "Existing Sales account reader and subscription metadata",
      async () => {
        const result = await loadAccounts(admin);
        if (!result.available) throw new Error("Accounts unavailable");
        const revenue = computeRevenue(result.rows, DEFAULT_SETTINGS);
        return {
          onboarding: result.onboarding.length,
          overdueMilestones: result.onboarding.reduce(
            (n, o) =>
              n +
              milestoneState(o.signals, now).filter(
                (m) => m.overdue && !o.checks.includes(m.day),
              ).length,
            0,
          ),
          paying: revenue.paidCustomers,
          mrr: revenue.mrr,
          arr: revenue.arr,
        };
      },
    ),
    evidence("Existing LinkedIn marketing queue", async () => {
      const rows = await readRows(
        client
          .from("marketing_posts")
          .select("id,status")
          .eq("channel", "linkedin"),
      );
      return {
        draft: rows.filter((r) => r.status === "draft").length,
        ready: rows.filter((r) => r.status === "ready").length,
      };
    }),
  ]);
  return { sales, inbound, accounts, marketing };
}

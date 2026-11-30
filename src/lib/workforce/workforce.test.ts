import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { salesDb, asRole, FOUNDER } from "../../../tests/salesDbFixture";
import { sqlClient } from "../../../tests/sales-harness/sqlClient";
import { loadWorkforce } from "./workforce.server";
import {
  MANUAL_BASELINE,
  WORKFORCE_CAPABILITIES,
  workforcePriorities,
} from "./workforceModel";
let db: PGlite;
beforeAll(async () => {
  // Existing schema only; the pending repair is not needed by this read-only workspace.
  db = await salesDb(false);
  await db.exec(
    "CREATE TABLE public.marketing_posts(id uuid primary key default gen_random_uuid(),channel text,status text); GRANT SELECT ON public.marketing_posts TO authenticated;",
  );
  await asRole(db, "authenticated", FOUNDER);
});
afterAll(async () => {
  await db?.close();
});
describe("Workforce isolated read-only evidence", () => {
  it("distinguishes successful empty reads from unavailable sources", async () => {
    const client = sqlClient(db);
    const empty = await loadWorkforce(client, client);
    expect(empty.sales).toMatchObject({
      status: "checked",
      data: { open: 0, review: 0 },
    });
    expect(empty.accounts).toMatchObject({
      status: "checked",
      data: { paying: 0, mrr: 0 },
    });
    const failing = {
      ...client,
      from: vi.fn(() => {
        throw new Error("unreachable");
      }),
    };
    const failed = await loadWorkforce(failing, client);
    expect(failed.marketing.status).toBe("unavailable");
    expect(failed.marketing).not.toHaveProperty("data");
    expect(workforcePriorities(failed)[0]?.title).toContain("unavailable");
  });
  it("refreshes real fixtures, respects suppression, strips personal text and performs no writes or sends", async () => {
    await db.exec(
      "RESET ROLE; INSERT INTO sales_prospects(id,name,stage,next_action,next_action_due) VALUES('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Private person text','engaged','Review',CURRENT_DATE-1); INSERT INTO sales_contacts(prospect_id,full_name,email) VALUES('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Private name','PERSON@example.org'); INSERT INTO sales_outreach_drafts(prospect_id,body,status) VALUES('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Private message','draft'); INSERT INTO suppressed_emails(email) VALUES('person@example.org'); INSERT INTO marketing_posts(channel,status) VALUES('linkedin','draft');",
    );
    await asRole(db, "authenticated", FOUNDER);
    const client = sqlClient(db);
    const beforeEvents = await db.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM sales_stage_history",
    );
    const originalFrom = client.from.bind(client);
    const mutations: ReturnType<typeof vi.spyOn>[] = [];
    vi.spyOn(client, "from").mockImplementation((table) => {
      const query = originalFrom(table);
      for (const method of ["insert", "update", "upsert", "delete"] as const)
        mutations.push(vi.spyOn(query, method));
      return query;
    });
    const result = await loadWorkforce(client, client);
    expect(result.sales).toMatchObject({
      status: "checked",
      data: { open: 0, suppressed: 1, review: 0, overdue: 0 },
    });
    expect(result.marketing).toMatchObject({
      status: "checked",
      data: { draft: 1 },
    });
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("Private");
    expect(serialized).not.toContain("example.org");
    expect(Date.parse(result.marketing.checkedAt)).toBeGreaterThan(
      Date.now() - 60000,
    );
    expect(mutations.length).toBeGreaterThan(0);
    mutations.forEach((spy) => expect(spy).not.toHaveBeenCalled());
    const drafts = await db.query<{ status: string; body: string }>(
      "SELECT status,body FROM sales_outreach_drafts",
    );
    expect(drafts.rows).toEqual([{ status: "draft", body: "Private message" }]);
    const events = await db.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM sales_stage_history",
    );
    expect(events.rows).toEqual(beforeEvents.rows);
    expect(WORKFORCE_CAPABILITIES).toEqual({
      reads: true,
      modelCalls: false,
      writes: false,
      sends: false,
      promotion: false,
      schedules: false,
    });
  });
  it("does not substitute the dated manual zero baseline for unknown billing", async () => {
    await db.exec(
      "RESET ROLE; INSERT INTO organizations(id,name) VALUES('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Fixture'); INSERT INTO subscriptions(organization_id,plan,status,environment,stripe_subscription_id,stripe_price_id,updated_at) VALUES('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','solo','active','live','sub_fixture','unknown',now());",
    );
    await asRole(db, "authenticated", FOUNDER);
    const client = sqlClient(db);
    const result = await loadWorkforce(client, client);
    expect(result.accounts).toMatchObject({
      status: "checked",
      data: { paying: 1, mrr: null, arr: null },
    });
    expect(MANUAL_BASELINE).toMatchObject({
      date: "2026-11-29 America/Chicago",
      paying: 0,
      revenue: 0,
    });
    expect(
      workforcePriorities(result).some((p) =>
        p.title.includes("await recovery decision"),
      ),
    ).toBe(true);
  });
});

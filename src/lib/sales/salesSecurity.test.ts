import { afterEach, describe, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  salesDb,
  asRole,
  FOUNDER,
  TENANT,
} from "../../../tests/salesDbFixture";
import { sqlClient } from "../../../tests/sales-harness/sqlClient";
import {
  assertFounder,
  writeSales,
  exportOutreach,
} from "./salesOperations.server";
import { mutationSchema, validateRows } from "./salesValidation";
import { loadInbound, loadAccounts } from "./sales.server";
const dbs: PGlite[] = [];
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.close()));
});
async function setup(repair = true) {
  const db = await salesDb(repair);
  dbs.push(db);
  return db;
}
const first = <T>(rows: T[]) => {
  const row = rows[0];
  if (!row) throw new Error("Fixture missing");
  return row;
};
async function draft(db: PGlite) {
  await asRole(db, "authenticated", FOUNDER);
  const p = first(
    (
      await db.query<{ id: string }>(
        "INSERT INTO sales_prospects(name) VALUES('Fixture') RETURNING id",
      )
    ).rows,
  );
  const c = first(
    (
      await db.query<{ id: string }>(
        "INSERT INTO sales_contacts(prospect_id,full_name,email) VALUES($1,'Director','fixture@example.org') RETURNING id",
        [p.id],
      )
    ).rows,
  );
  const d = first(
    (
      await db.query<{ id: string }>(
        "INSERT INTO sales_outreach_drafts(prospect_id,contact_id,body) VALUES($1,$2,'Message') RETURNING id",
        [p.id, c.id],
      )
    ).rows,
  );
  return { p: p.id, c: c.id, d: d.id };
}
describe("isolated pending database safeguards", () => {
  it("denies every Sales table to tenant and anonymous callers, including audit rows", async () => {
    const db = await setup();
    await draft(db);
    const tables = [
      "sales_prospects",
      "sales_contacts",
      "sales_notes",
      "sales_stage_history",
      "sales_tasks",
      "sales_outreach_drafts",
      "sales_suppressions",
      "sales_lead_links",
      "sales_onboarding_checks",
      "sales_settings",
      "sales_audit_events",
    ];
    for (const uid of [
      TENANT,
      "44444444-4444-4444-4444-444444444444",
      "55555555-5555-5555-5555-555555555555",
    ]) {
      await asRole(db, "authenticated", uid);
      for (const table of tables)
        expect((await db.query(`SELECT * FROM ${table}`)).rows).toHaveLength(0);
      await expect(
        db.exec("INSERT INTO sales_prospects(name) VALUES('Denied')"),
      ).rejects.toThrow(/row-level/);
      expect(
        (
          await db.query(
            "UPDATE sales_prospects SET name='Denied' RETURNING id",
          )
        ).rows,
      ).toHaveLength(0);
      expect(
        (await db.query("DELETE FROM sales_contacts RETURNING id")).rows,
      ).toHaveLength(0);
    }
    await asRole(db, "anon", null);
    for (const table of tables)
      await expect(db.query(`SELECT * FROM ${table}`)).rejects.toThrow(
        /permission denied/,
      );
  });
  it("reproduces the old prospect reassignment bypass, then prevents it in the proposal", async () => {
    const old = await setup(false);
    const a = await draft(old);
    const other = first(
      (
        await old.query<{ id: string }>(
          "INSERT INTO sales_prospects(name) VALUES('Other') RETURNING id",
        )
      ).rows,
    );
    await old.query(
      "UPDATE sales_outreach_drafts SET status='approved' WHERE id=$1",
      [a.d],
    );
    await old.query(
      "UPDATE sales_outreach_drafts SET prospect_id=$1 WHERE id=$2",
      [other.id, a.d],
    );
    expect(
      first(
        (
          await old.query<{ status: string }>(
            "SELECT status FROM sales_outreach_drafts WHERE id=$1",
            [a.d],
          )
        ).rows,
      ).status,
    ).toBe("approved");
    const db = await setup();
    const b = await draft(db);
    const target = first(
      (
        await db.query<{ id: string }>(
          "INSERT INTO sales_prospects(name) VALUES('Other') RETURNING id",
        )
      ).rows,
    );
    await db.query(
      "UPDATE sales_outreach_drafts SET status='approved' WHERE id=$1",
      [b.d],
    );
    await expect(
      db.query("UPDATE sales_outreach_drafts SET prospect_id=$1 WHERE id=$2", [
        target.id,
        b.d,
      ]),
    ).rejects.toThrow(/belong/);
  });
  it("rechecks suppression after approval before recording a send", async () => {
    const db = await setup();
    const a = await draft(db);
    await db.query(
      "UPDATE sales_outreach_drafts SET status='approved' WHERE id=$1",
      [a.d],
    );
    await db.exec(
      "INSERT INTO sales_suppressions(email) VALUES('fixture@example.org')",
    );
    expect(first((await db.query<{ status: string }>("SELECT status FROM sales_outreach_drafts WHERE id=$1", [a.d])).rows).status).toBe("draft");
    await expect(
      db.query("UPDATE sales_outreach_drafts SET status='sent' WHERE id=$1", [
        a.d,
      ]),
    ).rejects.toThrow(/suppression/);
  });
  it("blocks pre-approved inserts, forged approval metadata and sent-status resets", async () => {
    const db = await setup();
    const a = await draft(db);
    await expect(
      db.query(
        "INSERT INTO sales_outreach_drafts(prospect_id,contact_id,body,status) VALUES($1,$2,'x','approved')",
        [a.p, a.c],
      ),
    ).rejects.toThrow(/start as draft/);
    await db.query(
      "UPDATE sales_outreach_drafts SET status='approved',approved_by=$1 WHERE id=$2",
      [TENANT, a.d],
    );
    expect(
      first(
        (
          await db.query<{ approved_by: string }>(
            "SELECT approved_by FROM sales_outreach_drafts WHERE id=$1",
            [a.d],
          )
        ).rows,
      ).approved_by,
    ).toBe(FOUNDER);
    await db.query(
      "UPDATE sales_outreach_drafts SET status='sent' WHERE id=$1",
      [a.d],
    );
    await expect(
      db.query("UPDATE sales_outreach_drafts SET status='draft' WHERE id=$1", [
        a.d,
      ]),
    ).rejects.toThrow(/immutable/);
  });
  it("records immutable audit evidence for review, approval, rejection and edits", async () => {
    const db = await setup();
    const a = await draft(db);
    await db.query(
      "UPDATE sales_outreach_drafts SET status='in_review' WHERE id=$1",
      [a.d],
    );
    await db.query(
      "UPDATE sales_outreach_drafts SET status='approved' WHERE id=$1",
      [a.d],
    );
    await db.query(
      "UPDATE sales_outreach_drafts SET status='rejected',rejected_reason='Check source' WHERE id=$1",
      [a.d],
    );
    await db.query(
      "UPDATE sales_outreach_drafts SET body='Revised' WHERE id=$1",
      [a.d],
    );
    const events = await db.query<{ status: string; actor_id: string }>(
      "SELECT after_row->>'status' status,actor_id FROM sales_audit_events WHERE record_id=$1 ORDER BY occurred_at",
      [a.d],
    );
    expect(events.rows.map((e) => e.status)).toEqual([
      "draft",
      "in_review",
      "approved",
      "rejected",
      "draft",
    ]);
    expect(events.rows.every((e) => e.actor_id === FOUNDER)).toBe(true);
    await expect(
      db.query("DELETE FROM sales_audit_events WHERE record_id=$1", [a.d]),
    ).rejects.toThrow(/permission denied/);
  });
  it("promotes source-linked groups atomically and idempotently without modifying sources", async () => {
    const db = await setup();
    await db.exec(
      "INSERT INTO contact_submissions(id,email,name,organization_name) VALUES('66666666-6666-6666-6666-666666666666','a@example.org','Director','Clinic'); INSERT INTO readiness_submissions(email,first_name,health_center) VALUES('A@example.org','A','Clinic');",
    );
    await asRole(db, "authenticated", FOUNDER);
    const call = () =>
      db.query<{ id: string }>(
        "SELECT sales_promote_inbound('contact_submissions','66666666-6666-6666-6666-666666666666') AS id",
      );
    const a = first((await call()).rows);
    const b = first((await call()).rows);
    expect(a.id).toBe(b.id);
    expect((await db.query("SELECT * FROM sales_prospects")).rows).toHaveLength(
      1,
    );
    expect(
      (await db.query("SELECT * FROM sales_lead_links")).rows,
    ).toHaveLength(2);
    await db.exec("RESET ROLE");
    expect(
      (await db.query("SELECT * FROM contact_submissions")).rows,
    ).toHaveLength(1);
    expect(
      (await db.query("SELECT * FROM readiness_submissions")).rows,
    ).toHaveLength(1);
    await asRole(db, "authenticated", TENANT);
    await expect(call()).rejects.toThrow(/Forbidden/);
  });
});
describe("server-side authorization and validation", () => {
  it("fails closed on missing, false or errored founder role checks", async () => {
    for (const data of [null, false, "true"])
      await expect(
        assertFounder(
          { rpc: async () => ({ data, error: null }) } as never,
          TENANT,
        ),
      ).rejects.toThrow(/Forbidden/);
    await expect(
      assertFounder(
        {
          rpc: async () => ({ data: true, error: new Error("offline") }),
        } as never,
        FOUNDER,
      ),
    ).rejects.toThrow(/Forbidden/);
  });
  it("rejects arbitrary tables, malformed IDs, empty names, invalid dates and unsafe URLs", () => {
    expect(() =>
      mutationSchema.parse({
        table: "profiles",
        operation: "update",
        values: {},
        filters: [],
      }),
    ).toThrow();
    const make = (values: unknown) =>
      mutationSchema.parse({
        table: "sales_prospects",
        operation: "insert",
        values,
        filters: [],
      });
    for (const values of [
      { name: "" },
      { name: "A", source_url: "javascript:alert(1)" },
      { name: "A", site_count: 1.5 },
      { name: "A", source_date: "2026-02-30" },
      { name: "A", stage: "anything" },
    ])
      expect(() => validateRows(make(values))).toThrow();
    expect(() =>
      validateRows(
        mutationSchema.parse({
          table: "sales_outreach_drafts",
          operation: "insert",
          values: { prospect_id: FOUNDER, body: "x", approved_by: TENANT },
          filters: [],
        }),
      ),
    ).toThrow();
  });
  it("blocks export after opt-out and stale edits through actual server operations", async () => {
    const db = await setup();
    const a = await draft(db);
    const client = sqlClient(db);
    await db.query(
      "UPDATE sales_outreach_drafts SET status='approved' WHERE id=$1",
      [a.d],
    );
    await db.query("UPDATE sales_contacts SET opted_out_at=now() WHERE id=$1", [
      a.c,
    ]);
    expect(first((await db.query<{ status: string }>("SELECT status FROM sales_outreach_drafts WHERE id=$1", [a.d])).rows).status).toBe("draft");
    await expect(exportOutreach(client, client, [a.d])).rejects.toThrow(
      /currently approved/,
    );
    const input = mutationSchema.parse({
      table: "sales_outreach_drafts",
      operation: "update",
      values: { body: "changed" },
      filters: [
        { column: "id", value: a.d },
        { column: "updated_at", value: "2020-01-01T00:00:00Z" },
      ],
    });
    await expect(writeSales(client, client, FOUNDER, input)).rejects.toThrow(
      /changed/,
    );
  });
  it("rejects repeated sourced imports without merging or modifying existing data", async () => {
    const db = await setup();
    await asRole(db, "authenticated", FOUNDER);
    const client = sqlClient(db);
    const input = mutationSchema.parse({
      table: "sales_prospects",
      operation: "insert",
      values: {
        name: "Source Fixture",
        state: "GA",
        source_url: "https://data.hrsa.gov/",
      },
      filters: [],
    });
    await writeSales(client, client, FOUNDER, input);
    await expect(writeSales(client, client, FOUNDER, input)).rejects.toThrow(
      /already exists/,
    );
    expect((await db.query("SELECT * FROM sales_prospects")).rows).toHaveLength(
      1,
    );
  });
  it("validates direct writes and rejects unsafe sources or undated decision makers", async () => {
    const db = await setup();
    const a = await draft(db);
    await expect(
      db.exec(
        "INSERT INTO sales_prospects(name,source_url) VALUES('Bad','javascript:alert(1)')",
      ),
    ).rejects.toThrow(/http/);
    await expect(
      db.query("UPDATE sales_contacts SET is_decision_maker=true WHERE id=$1", [
        a.c,
      ]),
    ).rejects.toThrow(/verified/);
    await expect(
      db.exec(
        "INSERT INTO sales_notes(prospect_id,body) VALUES('11111111-1111-1111-1111-111111111111',' ')",
      ),
    ).rejects.toThrow(/Text/);
  });
  it("resets approval for simultaneous text edit and approval through the real server", async () => {
    const db = await setup();
    const a = await draft(db);
    const client = sqlClient(db);
    const before = first(
      (
        await db.query<{ updated_at: Date }>(
          "SELECT updated_at FROM sales_outreach_drafts WHERE id=$1",
          [a.d],
        )
      ).rows,
    );
    await writeSales(
      client,
      client,
      FOUNDER,
      mutationSchema.parse({
        table: "sales_outreach_drafts",
        operation: "update",
        values: { body: "New text", status: "approved" },
        filters: [
          { column: "id", value: a.d },
          { column: "updated_at", value: before.updated_at.toISOString() },
        ],
      }),
    );
    expect(
      first(
        (
          await db.query<{ status: string; approved_at: Date | null }>(
            "SELECT status,approved_at FROM sales_outreach_drafts WHERE id=$1",
            [a.d],
          )
        ).rows,
      ),
    ).toEqual({ status: "draft", approved_at: null });
  });
  it("returns unavailable rather than fake zero when a source read fails", async () => {
    const broken = {
      from: () => {
        const q = {
          select: () => q,
          eq: () => q,
          is: () => q,
          order: () => q,
          range: async () => ({ data: null, error: new Error("offline") }),
        };
        return q;
      },
    };
    const client = broken as unknown as Parameters<typeof loadInbound>[0];
    const result = await loadInbound(client);
    expect(result.unavailable).toContain("Contact form");
    expect(result.unavailable).toContain("Email suppression");
    expect(await loadAccounts(client)).toEqual({ available: false });
  });
  it("paginates beyond 1000 source rows without silently truncating", async () => {
    const all = Array.from({ length: 1201 }, (_, i) => ({
      id: String(i),
      name: "Fixture",
      email: `${i}@example.org`,
      created_at: "2026-11-28T00:00:00Z",
    }));
    const fake = {
      from: (table: string) => {
        const q = {
          select: () => q,
          eq: () => q,
          is: () => q,
          order: () => q,
          range: async (from: number, to: number) => ({
            data:
              table === "contact_submissions" ? all.slice(from, to + 1) : [],
            error: null,
          }),
        };
        return q;
      },
    };
    expect(
      (await loadInbound(fake as unknown as Parameters<typeof loadInbound>[0]))
        .records,
    ).toHaveLength(1201);
  });
});

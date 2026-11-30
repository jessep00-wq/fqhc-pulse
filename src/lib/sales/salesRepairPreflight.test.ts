import { afterEach, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  salesDb,
  asRole,
  FOUNDER,
  TENANT,
} from "../../../tests/salesDbFixture";

const databases: PGlite[] = [];
afterEach(async () => {
  for (const db of databases.splice(0)) await db.close();
});
async function setup() {
  const db = await salesDb();
  databases.push(db);
  return db;
}
const sourceId = "66666666-6666-6666-6666-666666666666";
async function promote(db: PGlite, source = "contact_submissions") {
  const row = (
    await db.query<{ id: string }>("SELECT sales_promote_inbound($1,$2) id", [
      source,
      sourceId,
    ])
  ).rows[0];
  if (!row) throw new Error("Missing promotion result");
  return row.id;
}
it("requires active live non-test non-demo trials and preserves the original source", async () => {
  const db = await setup();
  await db.exec(
    `INSERT INTO auth.users VALUES('${TENANT}','trial@example.org'); INSERT INTO organizations(id,name,owner_id) VALUES('${sourceId}','Trial fixture','${TENANT}');`,
  );
  await asRole(db, "authenticated", FOUNDER);
  await expect(promote(db, "trial")).rejects.toThrow(/ineligible/);
  await db.exec("RESET ROLE");
  await db.query(
    "INSERT INTO subscriptions(organization_id,status,environment,trial_end) VALUES($1,'trialing','test',now()+interval '1 day')",
    [sourceId],
  );
  await asRole(db, "authenticated", FOUNDER);
  await expect(promote(db, "trial")).rejects.toThrow(/ineligible/);
  await db.exec(
    "RESET ROLE; UPDATE subscriptions SET environment='live',trial_end=now()-interval '1 day'",
  );
  await asRole(db, "authenticated", FOUNDER);
  await expect(promote(db, "trial")).rejects.toThrow(/ineligible/);
  await db.exec(
    "RESET ROLE; UPDATE subscriptions SET trial_end=now()+interval '1 day'; UPDATE organizations SET data_mode='demo'",
  );
  await asRole(db, "authenticated", FOUNDER);
  await expect(promote(db, "trial")).rejects.toThrow(/ineligible/);
  await db.exec("RESET ROLE; UPDATE organizations SET data_mode='live'");
  await asRole(db, "authenticated", FOUNDER);
  expect(await promote(db, "trial")).toBe(await promote(db, "trial"));
  expect((await db.query("SELECT id FROM organizations")).rows).toHaveLength(1);
});
it("denies anonymous, tenant and support direct promotion, source enumeration and link forgery", async () => {
  const db = await setup();
  for (const uid of [TENANT, "44444444-4444-4444-4444-444444444444"]) {
    await asRole(db, "authenticated", uid);
    await expect(promote(db)).rejects.toThrow(/Forbidden/);
    await expect(
      db.query("SELECT * FROM sales_inbound_candidates('trial',$1,NULL)", [
        sourceId,
      ]),
    ).rejects.toThrow(/permission denied/);
  }
  await asRole(db, "anon", null);
  await expect(promote(db)).rejects.toThrow(/permission denied/);
  await asRole(db, "authenticated", FOUNDER);
  await expect(
    db.exec(
      `INSERT INTO sales_lead_links(source_table,source_id,prospect_id) VALUES('trial','${sourceId}','${sourceId}')`,
    ),
  ).rejects.toThrow(/permission denied/);
});
it("bounds matched source projection and rolls back partial promotion", async () => {
  const db = await setup();
  await db.exec(
    `INSERT INTO contact_submissions(id,email,name) VALUES('${sourceId}','same@example.org','Director'); INSERT INTO readiness_submissions(email) SELECT 'same@example.org' FROM generate_series(1,101);`,
  );
  await asRole(db, "authenticated", FOUNDER);
  await expect(promote(db)).rejects.toThrow(/limit/);
  expect((await db.query("SELECT * FROM sales_prospects")).rows).toHaveLength(
    0,
  );
  expect((await db.query("SELECT * FROM sales_lead_links")).rows).toHaveLength(
    0,
  );
});
it("keeps sent rows immutable through DELETE and parent cascade and minimizes audit text", async () => {
  const db = await setup();
  await db.exec(
    `INSERT INTO contact_submissions(id,email,name) VALUES('${sourceId}','sensitive@example.org','Private Name');`,
  );
  await asRole(db, "authenticated", FOUNDER);
  const p = await promote(db);
  const contact = (
    await db.query<{ id: string }>(
      "SELECT id FROM sales_contacts WHERE prospect_id=$1",
      [p],
    )
  ).rows[0];
  if (!contact) throw new Error("Missing fixture contact");
  const draft = (
    await db.query<{ id: string }>(
      "INSERT INTO sales_outreach_drafts(prospect_id,contact_id,body) VALUES($1,$2,'Private message') RETURNING id",
      [p, contact.id],
    )
  ).rows[0];
  if (!draft) throw new Error("Missing fixture draft");
  await db.query(
    "UPDATE sales_outreach_drafts SET status='approved' WHERE id=$1",
    [draft.id],
  );
  await db.query("UPDATE sales_outreach_drafts SET status='sent' WHERE id=$1", [
    draft.id,
  ]);
  await expect(
    db.query("DELETE FROM sales_outreach_drafts WHERE id=$1", [draft.id]),
  ).rejects.toThrow(/immutable/);
  await expect(
    db.query("DELETE FROM sales_prospects WHERE id=$1", [p]),
  ).rejects.toThrow(/immutable/);
  const audit = JSON.stringify(
    (await db.query("SELECT before_row,after_row FROM sales_audit_events"))
      .rows,
  );
  expect(audit).not.toContain("sensitive@example.org");
  expect(audit).not.toContain("Private Name");
  expect(audit).not.toContain("Private message");
  expect(
    (await db.query("SELECT id FROM sales_prospects WHERE id=$1", [p])).rows,
  ).toHaveLength(1);
});
it("queued repeated calls are idempotent and an explicit rollback leaves no CRM or audit records", async () => {
  const db = await setup();
  await db.exec(
    `INSERT INTO contact_submissions(id,email) VALUES('${sourceId}','repeat@example.org');`,
  );
  await asRole(db, "authenticated", FOUNDER);
  await db.exec("BEGIN");
  await promote(db);
  await db.exec("ROLLBACK");
  expect((await db.query("SELECT * FROM sales_prospects")).rows).toHaveLength(
    0,
  );
  expect(
    (await db.query("SELECT * FROM sales_audit_events")).rows,
  ).toHaveLength(0);
  const ids = await Promise.all([promote(db), promote(db), promote(db)]);
  expect(new Set(ids).size).toBe(1);
  expect((await db.query("SELECT * FROM sales_lead_links")).rows).toHaveLength(
    1,
  );
});

import { afterEach, expect, it } from "vitest";
import { readFileSync } from "node:fs";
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
  const db = await salesDb(false);
  databases.push(db);
  await db.exec(
    `CREATE TABLE marketing_posts(id uuid primary key default gen_random_uuid(),hook text default 'Hook',body text default 'Body',link_url text,hashtags text[] default '{}',status text default 'draft',posted_at timestamptz,updated_at timestamptz default now()); GRANT ALL ON marketing_posts TO authenticated,service_role; ALTER TABLE marketing_posts ENABLE ROW LEVEL SECURITY; CREATE POLICY founder ON marketing_posts FOR ALL TO authenticated USING(public.is_founder_admin(auth.uid()));`,
  );
  await db.exec(readFileSync("docs/marketing-repair.pending.sql", "utf8"));
  const row = (
    await db.query<{ id: string }>(
      "INSERT INTO marketing_posts DEFAULT VALUES RETURNING id",
    )
  ).rows[0];
  if (!row) throw new Error("Missing fixture");
  await asRole(db, "authenticated", FOUNDER);
  return { db, id: row.id };
}
it("binds approval to revision, invalidates edits and rejects stale or oversized approval", async () => {
  const { db, id } = await setup();
  await db.query("SELECT marketing_review_post($1,1,'approve',NULL)", [id]);
  expect(
    (
      await db.query(
        "SELECT approved_revision FROM marketing_posts WHERE id=$1",
        [id],
      )
    ).rows[0],
  ).toEqual({ approved_revision: 1 });
  await db.query("SELECT marketing_review_post($1,1,'edit',$2)", [
    id,
    JSON.stringify({
      hook: "Revised",
      body: "Body",
      link_url: null,
      hashtags: [],
    }),
  ]);
  expect(
    (
      await db.query(
        "SELECT status,revision,approved_revision FROM marketing_posts WHERE id=$1",
        [id],
      )
    ).rows[0],
  ).toEqual({ status: "draft", revision: 2, approved_revision: null });
  await expect(
    db.query("SELECT marketing_review_post($1,1,'approve',NULL)", [id]),
  ).rejects.toThrow(/changed/);
  await expect(
    db.query("SELECT marketing_review_post($1,2,'edit',$2)", [
      id,
      JSON.stringify({
        hook: "h",
        body: "b".repeat(3001),
        hashtags: [],
        link_url: null,
      }),
    ]),
  ).rejects.toThrow(/3000/);
});
it("claims once, does not mark posted before receipt and blocks direct API forgery", async () => {
  const { db, id } = await setup();
  await db.query("SELECT marketing_review_post($1,1,'approve',NULL)", [id]);
  await expect(
    db.query("SELECT marketing_claim_publication($1,1,false)", [id]),
  ).rejects.toThrow(/confirmation/);
  const attempt = (
    await db.query<{ id: string }>(
      "SELECT marketing_claim_publication($1,1,true) id",
      [id],
    )
  ).rows[0]?.id;
  expect(attempt).toBeTruthy();
  expect(
    (
      await db.query(
        "SELECT status,publication_state FROM marketing_posts WHERE id=$1",
        [id],
      )
    ).rows[0],
  ).toEqual({ status: "ready", publication_state: "publishing" });
  await expect(
    db.query("SELECT marketing_claim_publication($1,1,true)", [id]),
  ).rejects.toThrow(/attempted/);
  await expect(
    db.query("UPDATE marketing_posts SET status='posted' WHERE id=$1", [id]),
  ).rejects.toThrow(/permission/);
  await expect(
    db.query(
      "SELECT marketing_finish_publication($1,'verified','fake',NULL,201,NULL)",
      [attempt],
    ),
  ).rejects.toThrow(/permission/);
  for (const user of [TENANT, "44444444-4444-4444-4444-444444444444"]) {
    await asRole(db, "authenticated", user);
    await expect(
      db.query("SELECT marketing_review_post($1,1,'approve',NULL)", [id]),
    ).rejects.toThrow(/Forbidden/);
    expect(
      (await db.query("SELECT * FROM marketing_publication_attempts")).rows,
    ).toHaveLength(0);
  }
  await asRole(db, "anon", null);
  await expect(
    db.query("SELECT marketing_claim_publication($1,1,true)", [id]),
  ).rejects.toThrow(/permission/);
});
it("unknown outcomes require explicit reconciliation and new approval, while manual is not verified", async () => {
  const { db, id } = await setup();
  await db.query("SELECT marketing_review_post($1,1,'approve',NULL)", [id]);
  const attempt = (
    await db.query<{ id: string }>(
      "SELECT marketing_claim_publication($1,1,true) id",
      [id],
    )
  ).rows[0]?.id;
  await db.exec("RESET ROLE");
  await db.query(
    "SELECT marketing_finish_publication($1,'reconcile',NULL,NULL,NULL,'unknown_outcome')",
    [attempt],
  );
  await asRole(db, "authenticated", FOUNDER);
  await expect(
    db.query("SELECT marketing_claim_publication($1,1,true)", [id]),
  ).rejects.toThrow(/attempted/);
  await db.query(
    "SELECT marketing_reconcile_publication($1,1,'confirmed_absent',NULL,true)",
    [id],
  );
  expect(
    (
      await db.query(
        "SELECT revision,status,approved_revision FROM marketing_posts WHERE id=$1",
        [id],
      )
    ).rows[0],
  ).toEqual({ revision: 2, status: "draft", approved_revision: null });
  await db.query("SELECT marketing_review_post($1,2,'approve',NULL)", [id]);
  await db.query(
    "SELECT marketing_record_manual($1,2,true,'https://www.linkedin.com/posts/fixture')",
    [id],
  );
  expect(
    (
      await db.query(
        "SELECT publication_state FROM marketing_posts WHERE id=$1",
        [id],
      )
    ).rows[0],
  ).toEqual({ publication_state: "manual" });
  await db.exec("RESET ROLE");
  await expect(
    db.query("DELETE FROM marketing_posts WHERE id=$1", [id]),
  ).rejects.toThrow(/deleted/);
});

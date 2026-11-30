// Standalone disposable PostgreSQL check, never accepts the shared backend URL.
import postgres from "postgres";
import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";
const url = "postgres://nobody@127.0.0.1:55439/sales_fixture";
const sql = postgres(url, { max: 3, ssl: false });
const founder = "11111111-1111-1111-1111-111111111111";
const source = "66666666-6666-6666-6666-666666666666";
try {
  const fixture = readFileSync("tests/salesDbFixture.ts", "utf8");
  const setup = fixture.match(/await db.exec\(`([\s\S]*?)`\);/)?.[1];
  if (!setup) throw new Error("Fixture SQL unavailable");
  await sql.unsafe(setup.replaceAll("${FOUNDER}", founder));
  await sql.unsafe(
    readFileSync("drizzle/migrations/0009_sales_command_center.sql", "utf8"),
  );
  await sql.unsafe(readFileSync("docs/sales-repair.pending.sql", "utf8"));
  await sql`INSERT INTO contact_submissions(id,email,name) VALUES(${source},'concurrent@example.org','Concurrent fixture')`;
  const promote = () =>
    sql.begin(async (tx) => {
      await tx`SELECT set_config('request.jwt.claim.sub',${founder},true)`;
      await tx.unsafe("SET LOCAL ROLE authenticated");
      return tx`SELECT sales_promote_inbound('contact_submissions',${source}) id`;
    });
  const results = await Promise.all([promote(), promote(), promote()]);
  assert.equal(new Set(results.map((r) => r[0]?.["id"])).size, 1);
  assert.equal(
    (await sql`SELECT count(*) n FROM sales_prospects`)[0]?.["n"],
    "1",
  );
  assert.equal(
    (await sql`SELECT count(*) n FROM sales_lead_links`)[0]?.["n"],
    "1",
  );
  const p = results[0]?.[0]?.["id"];
  assert.ok(p);
  const c = (
    await sql`SELECT id FROM sales_contacts WHERE prospect_id=${p}`
  )[0]?.["id"];
  assert.ok(c);
  await sql`SELECT set_config('request.jwt.claim.sub',${founder},false)`;
  const d = (
    await sql`INSERT INTO sales_outreach_drafts(prospect_id,contact_id,body) VALUES(${p},${c},'Fixture') RETURNING id`
  )[0]?.["id"];
  assert.ok(d);
  // Hold suppression uncommitted on one session; concurrent approval must wait then refuse.
  let unlock: () => void = () => {};
  let ready: () => void = () => {};
  const waiting = new Promise<void>((resolve) => {
    unlock = resolve;
  });
  const acquired = new Promise<void>((resolve) => {
    ready = resolve;
  });
  const suppression = sql.begin(async (tx) => {
    await tx`INSERT INTO sales_suppressions(email) VALUES('concurrent@example.org')`;
    ready();
    await waiting;
  });
  await acquired;
  let settled = false;
  const approval = sql
    .begin(async (tx) => {
      await tx`SELECT set_config('request.jwt.claim.sub',${founder},true)`;
      await tx.unsafe("SET LOCAL ROLE authenticated");
      await tx`UPDATE sales_outreach_drafts SET status='approved' WHERE id=${d}`;
    })
    .then(
      () => {
        settled = true;
        return null;
      },
      (e: Error) => {
        settled = true;
        return e;
      },
    );
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.equal(
    settled,
    false,
    "approval must wait for suppression transaction",
  );
  unlock();
  await suppression;
  const failure = await approval;
  assert.ok(failure instanceof Error && /suppression/.test(failure.message));
  assert.equal(
    (await sql`SELECT status FROM sales_outreach_drafts WHERE id=${d}`)[0]?.[
      "status"
    ],
    "draft",
  );
  console.log(
    "PASS: 3 concurrent promotions -> 1 prospect/1 link; suppression race waits and refuses approval.",
  );
} finally {
  await sql.end();
}

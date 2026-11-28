// Runs the real Sales Command Center migration in a throwaway PGlite database. No live writes.
import { afterEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const FOUNDER = "11111111-1111-1111-1111-111111111111";
const OTHER = "22222222-2222-2222-2222-222222222222";
const migration = readFileSync(
  "drizzle/migrations/0009_sales_command_center.sql",
  "utf8",
).replace(/--> statement-breakpoint/g, "");

const databases: PGlite[] = [];
afterEach(async () => {
  await Promise.all(databases.splice(0).map((db) => db.close()));
});
async function setup() {
  const db = new PGlite();
  databases.push(db);
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA public, auth TO authenticated, anon;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    CREATE FUNCTION public.is_founder_admin(_id uuid) RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$ SELECT _id = '${FOUNDER}'::uuid $$;
    CREATE FUNCTION public.update_updated_at_column() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
    CREATE TABLE public.suppressed_emails (email text);
    GRANT EXECUTE ON FUNCTION auth.uid(), public.is_founder_admin(uuid) TO authenticated, anon;`);
  await db.exec(migration);
  return db;
}
async function as(
  db: PGlite,
  role: "authenticated" | "anon",
  uid: string | null,
) {
  await db.exec(
    `RESET ROLE; SELECT set_config('request.jwt.claim.sub', '${uid ?? ""}', false); SET ROLE ${role};`,
  );
}

describe("sales authorization", () => {
  it("lets founder admins write and read, and hides everything from other users and visitors", async () => {
    const db = await setup();
    await as(db, "authenticated", FOUNDER);
    await db.exec(
      `INSERT INTO public.sales_prospects (name) VALUES ('Test Clinic')`,
    );
    expect(
      (await db.query("SELECT * FROM public.sales_prospects")).rows,
    ).toHaveLength(1);

    await as(db, "authenticated", OTHER);
    expect(
      (await db.query("SELECT * FROM public.sales_prospects")).rows,
    ).toHaveLength(0);
    await expect(
      db.exec(`INSERT INTO public.sales_prospects (name) VALUES ('Sneaky')`),
    ).rejects.toThrow();
    expect(
      (await db.query("SELECT * FROM public.sales_stage_history")).rows,
    ).toHaveLength(0);

    await as(db, "anon", null);
    await expect(
      db.query("SELECT * FROM public.sales_prospects"),
    ).rejects.toThrow(/permission denied/);
  });

  it("records stage history automatically", async () => {
    const db = await setup();
    await as(db, "authenticated", FOUNDER);
    await db.exec(
      `INSERT INTO public.sales_prospects (name) VALUES ('A'); UPDATE public.sales_prospects SET stage = 'contacted'`,
    );
    const h = await db.query<{ from_stage: string | null; to_stage: string }>(
      "SELECT from_stage, to_stage FROM public.sales_stage_history ORDER BY changed_at, to_stage DESC",
    );
    expect(h.rows.map((r) => r.to_stage).sort()).toEqual([
      "contacted",
      "identified",
    ]);
  });
});

describe("outreach approval guard", () => {
  async function draft(db: PGlite, email = "dm@clinic.org") {
    await as(db, "authenticated", FOUNDER);
    const p = await db.query<{ id: string }>(
      `INSERT INTO public.sales_prospects (name) VALUES ('C') RETURNING id`,
    );
    const c = await db.query<{ id: string }>(
      `INSERT INTO public.sales_contacts (prospect_id, full_name, email) VALUES ($1, 'DM', $2) RETURNING id`,
      [p.rows[0]?.id, email],
    );
    const d = await db.query<{ id: string }>(
      `INSERT INTO public.sales_outreach_drafts (prospect_id, contact_id, body) VALUES ($1, $2, 'Hello') RETURNING id`,
      [p.rows[0]?.id, c.rows[0]?.id],
    );
    const id = d.rows[0]?.id,
      contact = c.rows[0]?.id;
    if (!id || !contact) throw new Error("Fixture insert failed");
    return { id, contact };
  }
  const get = async (db: PGlite, id: string) => {
    const row = (
      await db.query<{ status: string; approved_at: string | null }>(
        "SELECT status, approved_at FROM public.sales_outreach_drafts WHERE id = $1",
        [id],
      )
    ).rows[0];
    if (!row) throw new Error("Fixture missing");
    return row;
  };

  it("invalidates approval when the message is edited", async () => {
    const db = await setup();
    const { id } = await draft(db);
    await db.query(
      "UPDATE public.sales_outreach_drafts SET status = 'approved' WHERE id = $1",
      [id],
    );
    expect((await get(db, id)).approved_at).not.toBeNull();
    await db.query(
      "UPDATE public.sales_outreach_drafts SET body = 'Hello, edited' WHERE id = $1",
      [id],
    );
    const after = await get(db, id);
    expect(after.status).toBe("draft");
    expect(after.approved_at).toBeNull();
  });

  it("allows recording sent only after approval, then locks the text", async () => {
    const db = await setup();
    const { id } = await draft(db);
    await expect(
      db.query(
        "UPDATE public.sales_outreach_drafts SET status = 'sent' WHERE id = $1",
        [id],
      ),
    ).rejects.toThrow(/approved/);
    await db.query(
      "UPDATE public.sales_outreach_drafts SET status = 'approved' WHERE id = $1",
      [id],
    );
    await db.query(
      "UPDATE public.sales_outreach_drafts SET status = 'sent' WHERE id = $1",
      [id],
    );
    expect((await get(db, id)).status).toBe("sent");
    await expect(
      db.query(
        "UPDATE public.sales_outreach_drafts SET body = 'x' WHERE id = $1",
        [id],
      ),
    ).rejects.toThrow(/sent/);
  });

  it("refuses approval for opted-out or suppressed recipients", async () => {
    const db = await setup();
    const a = await draft(db, "out@clinic.org");
    await db.query(
      "UPDATE public.sales_contacts SET opted_out_at = now() WHERE id = $1",
      [a.contact],
    );
    await expect(
      db.query(
        "UPDATE public.sales_outreach_drafts SET status = 'approved' WHERE id = $1",
        [a.id],
      ),
    ).rejects.toThrow(/opted out/);

    const b = await draft(db, "x@blocked.org");
    await db.exec(
      `INSERT INTO public.sales_suppressions (domain) VALUES ('blocked.org')`,
    );
    await expect(
      db.query(
        "UPDATE public.sales_outreach_drafts SET status = 'approved' WHERE id = $1",
        [b.id],
      ),
    ).rejects.toThrow(/suppression/);

    const c = await draft(db, "unsub@clinic.org");
    await db.exec(
      `RESET ROLE; INSERT INTO public.suppressed_emails VALUES ('unsub@clinic.org')`,
    );
    await as(db, "authenticated", FOUNDER);
    await expect(
      db.query(
        "UPDATE public.sales_outreach_drafts SET status = 'approved' WHERE id = $1",
        [c.id],
      ),
    ).rejects.toThrow(/suppression/);
  });
});

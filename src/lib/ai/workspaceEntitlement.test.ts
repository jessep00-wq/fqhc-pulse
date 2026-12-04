import { afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const accessMigration = readFileSync(
  "supabase/migrations/20260513013928_bf716390-0d2b-4fd6-a4b6-e41d73020417.sql",
  "utf8",
);
const workspaceMigration = readFileSync("drizzle/migrations/0005_gate_workspace_reads_on_subscription.sql", "utf8");

function extract(source: string, name: string, terminator: string) {
  const start = source.indexOf(`CREATE OR REPLACE FUNCTION public.${name}`);
  const end = source.indexOf(terminator, start);
  if (start < 0 || end < 0) throw new Error(`Canonical function not found: ${name}`);
  return source.slice(start, end + terminator.length);
}

const accessFunction = extract(accessMigration, "org_access_status", "$function$;");
const workspaceFunction = extract(workspaceMigration, "org_workspace_readable", "$$;");

async function withFixture(test: (db: PGlite, orgId: string, otherOrgId: string) => Promise<void>) {
  const db = new PGlite();
  const orgId = randomUUID();
  const otherOrgId = randomUUID();
  const userId = randomUUID();
  try {
    await db.exec(`
      CREATE ROLE authenticated;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      CREATE TABLE public.profiles(id uuid PRIMARY KEY, organization_id uuid);
      CREATE FUNCTION public.get_user_org_id(_user_id uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER AS $$
        SELECT organization_id FROM public.profiles WHERE id = _user_id
      $$;
      CREATE TABLE public.subscriptions(
        organization_id uuid NOT NULL,
        plan text NOT NULL,
        status text NOT NULL,
        environment text NOT NULL DEFAULT 'sandbox',
        trial_end timestamptz,
        current_period_end timestamptz
      );
      ${accessFunction}
      ${workspaceFunction}
      INSERT INTO public.profiles VALUES ('${userId}', '${orgId}');
      GRANT SELECT, INSERT, UPDATE, DELETE ON public.subscriptions TO authenticated;
      GRANT SELECT ON public.profiles TO authenticated;
    `);
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [userId]);
    await db.exec("SET ROLE authenticated");
    await test(db, orgId, otherOrgId);
  } finally {
    await db.close();
  }
}

async function replaceSubscription(
  db: PGlite,
  orgId: string,
  values: string,
) {
  await db.query("DELETE FROM public.subscriptions WHERE organization_id=$1", [orgId]);
  await db.exec(`INSERT INTO public.subscriptions(organization_id,plan,status,environment,trial_end,current_period_end)
    VALUES ('${orgId}',${values})`);
}

async function readable(db: PGlite, orgId: string) {
  const result = await db.query<{ readable: boolean }>("SELECT public.org_workspace_readable($1) AS readable", [orgId]);
  return result.rows[0]?.readable;
}

describe("canonical canceled paid-through workspace entitlement", () => {
  it("allows before the exact cutoff and denies at and after it", async () => {
    await withFixture(async (db, orgId) => {
      await replaceSubscription(db, orgId, "'solo','canceled','live',NULL,now()+interval '1 day'");
      expect(await readable(db, orgId)).toBe(true);
      await db.query("BEGIN");
      await db.query("UPDATE public.subscriptions SET current_period_end=now() WHERE organization_id=$1", [orgId]);
      // now() is transaction-stable, so this is the exact cutoff, not a near match.
      expect(await readable(db, orgId)).toBe(false);
      await db.query("ROLLBACK");
      await replaceSubscription(db, orgId, "'solo','canceled','live',NULL,now()-interval '1 second'");
      expect(await readable(db, orgId)).toBe(false);
    });
  }, 30000);

  it("fails closed for canceled without a valid date and unknown statuses", async () => {
    await withFixture(async (db, orgId) => {
      await replaceSubscription(db, orgId, "'solo','canceled','live',NULL,NULL");
      expect(await readable(db, orgId)).toBe(false);
      await replaceSubscription(db, orgId, "'solo','mystery','live',NULL,now()+interval '1 day'");
      expect(await readable(db, orgId)).toBe(false);
    });
  }, 30000);

  it("preserves valid trials and denies expired trials and locked workspaces", async () => {
    await withFixture(async (db, orgId) => {
      await replaceSubscription(db, orgId, "'free','trialing','sandbox',now()+interval '1 day',NULL");
      expect(await readable(db, orgId)).toBe(true);
      await replaceSubscription(db, orgId, "'free','trialing','sandbox',now()-interval '1 second',NULL");
      expect(await readable(db, orgId)).toBe(false);
      await db.query("DELETE FROM public.subscriptions WHERE organization_id=$1", [orgId]);
      expect(await readable(db, orgId)).toBe(false);
    });
  }, 30000);

  it("allows explicit active statuses and denies another tenant's subscription", async () => {
    await withFixture(async (db, orgId, otherOrgId) => {
      for (const status of ["active", "trialing", "past_due"]) {
        await db.query("DELETE FROM public.subscriptions WHERE organization_id=$1", [orgId]);
        await replaceSubscription(db, otherOrgId, `'solo','${status}','live',NULL,now()+interval '1 day'`);
        expect(await readable(db, otherOrgId)).toBe(false);
        expect(await readable(db, orgId)).toBe(false);
        await replaceSubscription(db, orgId, `'solo','${status}','live',NULL,now()+interval '1 day'`);
        expect(await readable(db, orgId)).toBe(true);
      }
    });
  }, 30000);
});

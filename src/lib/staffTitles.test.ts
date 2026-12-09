import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const titles = ["Front Desk", "MA/RN", "Provider", "Care Coordinator", "QI Manager", "Quality Director", "Administrator"];
const fix = readFileSync("drizzle/migrations/0010_allow_all_staff_titles.sql", "utf8");
const original = readFileSync("supabase/migrations/20260325205620_78c49e1f-a51e-48d6-8464-b6fab99b730b.sql", "utf8");
const triggerMigration = readFileSync("supabase/migrations/20260331145606_32ebbd56-0104-4635-9483-09dab73efaa1.sql", "utf8");
const db = new PGlite();

describe("staff title saves in isolated PostgreSQL", () => {
  beforeAll(async () => {
    const profiles = original.match(/CREATE TABLE public\.profiles \([\s\S]*?\n\);/)?.[0];
    const trigger = triggerMigration.slice(triggerMigration.indexOf("CREATE OR REPLACE FUNCTION public.handle_new_user()"));
    if (!profiles || !trigger.startsWith("CREATE OR REPLACE")) throw new Error("Signup fixture definitions unavailable");
    await db.exec(`CREATE SCHEMA auth;
      CREATE TABLE auth.users (id uuid PRIMARY KEY, raw_user_meta_data jsonb);
      CREATE TABLE public.organizations (id uuid PRIMARY KEY);
      ${profiles}
      ${trigger}
      CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
        FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();`);
  });
  afterAll(async () => { await db.close(); });

  it("reproduces the original Quality Director signup rollback, then applies the fix", async () => {
    const id = randomUUID();
    await expect(db.query("INSERT INTO auth.users VALUES ($1, $2::jsonb)", [id, JSON.stringify({ staff_role: "Quality Director" })]))
      .rejects.toThrow(/profiles_staff_role_check/);
    expect((await db.query("SELECT id FROM auth.users WHERE id=$1", [id])).rows).toHaveLength(0);
    await db.exec(fix);
  });

  for (const title of titles) {
    it(`creates the account and profile for ${title}`, async () => {
      const id = randomUUID();
      await db.query("INSERT INTO auth.users VALUES ($1, $2::jsonb)", [id, JSON.stringify({ staff_role: title, full_name: "Synthetic User" })]);
      const result = await db.query("SELECT p.staff_role, p.organization_id FROM auth.users u JOIN public.profiles p ON p.id=u.id WHERE u.id=$1", [id]);
      expect(result.rows).toEqual([{ staff_role: title, organization_id: null }]);
    });
    it(`saves Settings updates to ${title}`, async () => {
      const id = randomUUID();
      await db.query("INSERT INTO auth.users VALUES ($1, '{}'::jsonb)", [id]);
      await db.query("UPDATE public.profiles SET staff_role=$1 WHERE id=$2", [title, id]);
      expect((await db.query("SELECT staff_role FROM public.profiles WHERE id=$1", [id])).rows).toEqual([{ staff_role: title }]);
    });
  }

  it("continues to reject unknown titles", async () => {
    await expect(db.query("INSERT INTO auth.users VALUES ($1, $2::jsonb)", [randomUUID(), JSON.stringify({ staff_role: "founder_admin" })]))
      .rejects.toThrow(/profiles_staff_role_check/);
  });

});
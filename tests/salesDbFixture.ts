import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
export const FOUNDER = "11111111-1111-1111-1111-111111111111";
export const TENANT = "22222222-2222-2222-2222-222222222222";
export const BASE_SQL = readFileSync(
  "drizzle/migrations/0009_sales_command_center.sql",
  "utf8",
).replace(/--> statement-breakpoint/g, "");
export const REPAIR_SQL = readFileSync("docs/sales-repair.pending.sql", "utf8");
export async function salesDb(repaired = true) {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA public,auth TO authenticated,anon;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE FUNCTION public.is_founder_admin(_id uuid) RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$ SELECT _id='${FOUNDER}'::uuid $$;
    CREATE FUNCTION public.update_updated_at_column() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at=clock_timestamp(); RETURN NEW; END $$;
    CREATE TABLE public.suppressed_emails(id uuid default gen_random_uuid(),email text,created_at timestamptz default now());
    CREATE TABLE auth.users(id uuid primary key,email text);
    CREATE TABLE public.contact_submissions(id uuid primary key default gen_random_uuid(),email text,name text,organization_name text,role text,number_of_sites text,topic text,message text,unsubscribed_at timestamptz,created_at timestamptz default now());
    CREATE TABLE public.readiness_submissions(id uuid primary key default gen_random_uuid(),email text,first_name text,health_center text,state text,score integer,tier text,created_at timestamptz default now());
    CREATE TABLE public.playbook_leads(id uuid primary key default gen_random_uuid(),work_email text,full_name text,health_center_name text,role text,source text,created_at timestamptz default now());
    CREATE TABLE public.store_waitlist_signups(id uuid primary key default gen_random_uuid(),email text,product_slug text,intent text,created_at timestamptz default now());
    CREATE TABLE public.organizations(id uuid primary key default gen_random_uuid(),name text,owner_id uuid,is_test boolean default false,archived_at timestamptz,data_mode text default 'live',created_at timestamptz default now());
    CREATE TABLE public.subscriptions(id uuid default gen_random_uuid(),organization_id uuid,plan text,status text,environment text,stripe_subscription_id text,stripe_price_id text,current_period_end timestamptz,updated_at timestamptz,trial_end timestamptz,cancel_at_period_end boolean,created_at timestamptz default now());
    CREATE TABLE public.profiles(id uuid default gen_random_uuid(),organization_id uuid,created_at timestamptz default now());
    CREATE TABLE public.team_invitations(id uuid default gen_random_uuid(),organization_id uuid,created_at timestamptz default now());
    CREATE TABLE public.pdsa_cycles(id uuid default gen_random_uuid(),organization_id uuid,deleted_at timestamptz,created_at timestamptz default now());
    CREATE TABLE public.uds_trends(id uuid default gen_random_uuid(),organization_id uuid,created_at timestamptz default now());
    CREATE TABLE public.measure_goals(id uuid default gen_random_uuid(),organization_id uuid,created_at timestamptz default now());
    CREATE TABLE public.tasks(id uuid default gen_random_uuid(),organization_id uuid,created_at timestamptz default now());
    GRANT SELECT ON public.suppressed_emails,public.contact_submissions,public.readiness_submissions,public.playbook_leads,public.store_waitlist_signups,public.organizations,public.subscriptions,public.profiles,public.team_invitations,public.pdsa_cycles,public.uds_trends,public.measure_goals,public.tasks TO authenticated;`);
  await db.exec(BASE_SQL);
  if (repaired) await db.exec(REPAIR_SQL);
  return db;
}
export async function asRole(
  db: PGlite,
  role: "authenticated" | "anon",
  userId: string | null,
) {
  await db.exec(
    `RESET ROLE; SELECT set_config('request.jwt.claim.sub','${userId ?? ""}',false); SET ROLE ${role};`,
  );
}

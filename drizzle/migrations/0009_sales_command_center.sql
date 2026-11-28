-- Sales Command Center: founder-only CRM, kept apart from tenant clinical data. No PHI.
CREATE TABLE public.sales_prospects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'prospect' CHECK (kind IN ('prospect','partner')),
  partner_type text CHECK (partner_type IS NULL OR partner_type IN ('pca','hccn','consultant','other')),
  name text NOT NULL,
  state text,
  city text,
  site_count integer CHECK (site_count IS NULL OR site_count >= 0),
  is_fqhc boolean,
  website text,
  hrsa_directory_url text,
  source_url text,
  source_date date,
  research_notes text,
  stage text NOT NULL DEFAULT 'identified' CHECK (stage IN ('identified','researched','contacted','engaged','qualified','demo','trial','procurement','won','lost','nurture')),
  next_action text,
  next_action_due date,
  estimated_value_cents integer CHECK (estimated_value_cents IS NULL OR estimated_value_cents >= 0),
  linked_organization_id uuid,
  opted_out_at timestamptz,
  opt_out_reason text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sales_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES public.sales_prospects(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  title text,
  email text,
  linkedin_url text,
  is_decision_maker boolean NOT NULL DEFAULT false,
  verified_source_url text,
  verified_at date,
  opted_out_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sales_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES public.sales_prospects(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sales_stage_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES public.sales_prospects(id) ON DELETE CASCADE,
  from_stage text,
  to_stage text NOT NULL,
  changed_by uuid,
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sales_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid REFERENCES public.sales_prospects(id) ON DELETE CASCADE,
  title text NOT NULL,
  due_date date,
  done_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sales_outreach_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES public.sales_prospects(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES public.sales_contacts(id) ON DELETE SET NULL,
  channel text NOT NULL DEFAULT 'email' CHECK (channel IN ('email','linkedin','phone','other')),
  subject text,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','in_review','approved','rejected','sent')),
  approved_at timestamptz,
  approved_by uuid,
  rejected_reason text,
  sent_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sales_suppressions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text,
  domain text,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (email IS NOT NULL OR domain IS NOT NULL)
);
CREATE TABLE public.sales_lead_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_table text NOT NULL CHECK (source_table IN ('contact_submissions','readiness_submissions','playbook_leads','store_waitlist_signups','trial')),
  source_id uuid NOT NULL,
  prospect_id uuid NOT NULL REFERENCES public.sales_prospects(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_table, source_id)
);
CREATE TABLE public.sales_onboarding_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  linked_organization_id uuid NOT NULL,
  milestone_day integer NOT NULL CHECK (milestone_day IN (1,2,3,5,7,10,14)),
  done_at timestamptz NOT NULL DEFAULT now(),
  note text,
  UNIQUE (linked_organization_id, milestone_day)
);
CREATE TABLE public.sales_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX sales_contacts_prospect_idx ON public.sales_contacts (prospect_id);
CREATE INDEX sales_notes_prospect_idx ON public.sales_notes (prospect_id, created_at DESC);
CREATE INDEX sales_stage_history_prospect_idx ON public.sales_stage_history (prospect_id, changed_at DESC);
CREATE INDEX sales_tasks_prospect_idx ON public.sales_tasks (prospect_id);
CREATE INDEX sales_tasks_due_idx ON public.sales_tasks (due_date) WHERE done_at IS NULL;
CREATE INDEX sales_drafts_prospect_idx ON public.sales_outreach_drafts (prospect_id);
CREATE INDEX sales_drafts_contact_idx ON public.sales_outreach_drafts (contact_id);
CREATE INDEX sales_lead_links_prospect_idx ON public.sales_lead_links (prospect_id);
CREATE INDEX sales_prospects_stage_idx ON public.sales_prospects (stage, next_action_due);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.sales_prospects, public.sales_contacts, public.sales_notes,
  public.sales_stage_history, public.sales_tasks, public.sales_outreach_drafts, public.sales_suppressions,
  public.sales_lead_links, public.sales_onboarding_checks, public.sales_settings TO authenticated;
GRANT ALL ON public.sales_prospects, public.sales_contacts, public.sales_notes,
  public.sales_stage_history, public.sales_tasks, public.sales_outreach_drafts, public.sales_suppressions,
  public.sales_lead_links, public.sales_onboarding_checks, public.sales_settings TO service_role;

ALTER TABLE public.sales_prospects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_stage_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_outreach_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_suppressions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_lead_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_onboarding_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Founder admins manage sales prospects" ON public.sales_prospects FOR ALL TO authenticated
  USING ((select public.is_founder_admin((select auth.uid())))) WITH CHECK ((select public.is_founder_admin((select auth.uid()))));
CREATE POLICY "Founder admins manage sales contacts" ON public.sales_contacts FOR ALL TO authenticated
  USING ((select public.is_founder_admin((select auth.uid())))) WITH CHECK ((select public.is_founder_admin((select auth.uid()))));
CREATE POLICY "Founder admins manage sales notes" ON public.sales_notes FOR ALL TO authenticated
  USING ((select public.is_founder_admin((select auth.uid())))) WITH CHECK ((select public.is_founder_admin((select auth.uid()))));
CREATE POLICY "Founder admins read stage history" ON public.sales_stage_history FOR SELECT TO authenticated
  USING ((select public.is_founder_admin((select auth.uid()))));
CREATE POLICY "Founder admins manage sales tasks" ON public.sales_tasks FOR ALL TO authenticated
  USING ((select public.is_founder_admin((select auth.uid())))) WITH CHECK ((select public.is_founder_admin((select auth.uid()))));
CREATE POLICY "Founder admins manage outreach drafts" ON public.sales_outreach_drafts FOR ALL TO authenticated
  USING ((select public.is_founder_admin((select auth.uid())))) WITH CHECK ((select public.is_founder_admin((select auth.uid()))));
CREATE POLICY "Founder admins manage sales suppressions" ON public.sales_suppressions FOR ALL TO authenticated
  USING ((select public.is_founder_admin((select auth.uid())))) WITH CHECK ((select public.is_founder_admin((select auth.uid()))));
CREATE POLICY "Founder admins manage lead links" ON public.sales_lead_links FOR ALL TO authenticated
  USING ((select public.is_founder_admin((select auth.uid())))) WITH CHECK ((select public.is_founder_admin((select auth.uid()))));
CREATE POLICY "Founder admins manage onboarding checks" ON public.sales_onboarding_checks FOR ALL TO authenticated
  USING ((select public.is_founder_admin((select auth.uid())))) WITH CHECK ((select public.is_founder_admin((select auth.uid()))));
CREATE POLICY "Founder admins manage sales settings" ON public.sales_settings FOR ALL TO authenticated
  USING ((select public.is_founder_admin((select auth.uid())))) WITH CHECK ((select public.is_founder_admin((select auth.uid()))));

-- Stage history is written only by this trigger.
CREATE OR REPLACE FUNCTION public.sales_log_stage_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' OR OLD.stage IS DISTINCT FROM NEW.stage THEN
    INSERT INTO public.sales_stage_history (prospect_id, from_stage, to_stage, changed_by)
    VALUES (NEW.id, CASE WHEN TG_OP = 'UPDATE' THEN OLD.stage END, NEW.stage, auth.uid());
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER sales_prospects_stage_log AFTER INSERT OR UPDATE ON public.sales_prospects
  FOR EACH ROW EXECUTE FUNCTION public.sales_log_stage_change();
CREATE TRIGGER sales_prospects_updated_at BEFORE UPDATE ON public.sales_prospects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Outreach review rules: editing an approved/rejected/in-review draft resets it to draft,
-- approval is refused for suppressed or opted-out recipients, and "sent" needs a prior approval.
CREATE OR REPLACE FUNCTION public.sales_guard_outreach_draft()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  rcpt text;
  opted boolean;
BEGIN
  NEW.updated_at := now();
  IF TG_OP = 'UPDATE' AND (OLD.body IS DISTINCT FROM NEW.body OR OLD.subject IS DISTINCT FROM NEW.subject
      OR OLD.contact_id IS DISTINCT FROM NEW.contact_id OR OLD.channel IS DISTINCT FROM NEW.channel) THEN
    IF OLD.status = 'sent' THEN
      RAISE EXCEPTION 'A message already recorded as sent cannot be edited';
    END IF;
    NEW.status := 'draft';
    NEW.approved_at := NULL;
    NEW.approved_by := NULL;
    RETURN NEW;
  END IF;

  IF NEW.status = 'approved' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'approved') THEN
    SELECT lower(c.email), (c.opted_out_at IS NOT NULL) INTO rcpt, opted FROM public.sales_contacts c WHERE c.id = NEW.contact_id;
    IF opted OR EXISTS (SELECT 1 FROM public.sales_prospects p WHERE p.id = NEW.prospect_id AND p.opted_out_at IS NOT NULL) THEN
      RAISE EXCEPTION 'This contact has opted out. Outreach cannot be approved.';
    END IF;
    IF rcpt IS NOT NULL AND (
      EXISTS (SELECT 1 FROM public.sales_suppressions s WHERE lower(s.email) = rcpt OR lower(s.domain) = split_part(rcpt, '@', 2))
      OR EXISTS (SELECT 1 FROM public.suppressed_emails se WHERE lower(se.email) = rcpt)
    ) THEN
      RAISE EXCEPTION 'This address is on a suppression list. Outreach cannot be approved.';
    END IF;
    NEW.approved_at := now();
    NEW.approved_by := auth.uid();
  ELSIF NEW.status IN ('draft','in_review','rejected') THEN
    NEW.approved_at := NULL;
    NEW.approved_by := NULL;
  END IF;

  IF NEW.status = 'sent' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'sent') THEN
    IF TG_OP = 'INSERT' OR OLD.status <> 'approved' THEN
      RAISE EXCEPTION 'Only an approved message can be recorded as sent';
    END IF;
    NEW.sent_at := COALESCE(NEW.sent_at, now());
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER sales_outreach_drafts_guard BEFORE INSERT OR UPDATE ON public.sales_outreach_drafts
  FOR EACH ROW EXECUTE FUNCTION public.sales_guard_outreach_draft();

REVOKE EXECUTE ON FUNCTION public.sales_log_stage_change() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.sales_guard_outreach_draft() FROM public, anon;
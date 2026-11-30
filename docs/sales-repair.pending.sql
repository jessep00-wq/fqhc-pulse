-- REVIEW ONLY. Authorized scope; application blocked by backup/export evidence.
-- Not a registered migration; not applied to the shared database.
-- Tests apply this proposal exclusively to disposable PGlite databases.
CREATE OR REPLACE FUNCTION public.sales_guard_outreach_draft()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE rcpt text; cid uuid; opted boolean; edited boolean := false;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status = 'sent' THEN RAISE EXCEPTION 'Sent outreach is immutable, including deletion'; END IF;
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'sent' THEN
    IF NEW IS DISTINCT FROM OLD THEN RAISE EXCEPTION 'Sent outreach is immutable'; END IF;
    RETURN NEW;
  END IF;
  NEW.updated_at := clock_timestamp();
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'draft' THEN RAISE EXCEPTION 'New outreach must start as draft'; END IF;
    NEW.created_by := auth.uid(); NEW.approved_at := NULL; NEW.approved_by := NULL; NEW.sent_at := NULL;
  ELSE
    NEW.created_by := OLD.created_by; NEW.created_at := OLD.created_at;
    edited := OLD.body IS DISTINCT FROM NEW.body OR OLD.subject IS DISTINCT FROM NEW.subject OR OLD.contact_id IS DISTINCT FROM NEW.contact_id OR OLD.channel IS DISTINCT FROM NEW.channel OR OLD.prospect_id IS DISTINCT FROM NEW.prospect_id;
    IF edited THEN NEW.status := 'draft'; END IF;
    NEW.approved_at := OLD.approved_at; NEW.approved_by := OLD.approved_by; NEW.sent_at := OLD.sent_at;
  END IF;
  IF length(trim(NEW.body)) = 0 OR length(NEW.body) > 20000 THEN RAISE EXCEPTION 'Message must contain 1 to 20000 characters'; END IF;
  IF NEW.contact_id IS NOT NULL THEN
    SELECT c.prospect_id, lower(trim(c.email)), c.opted_out_at IS NOT NULL INTO cid, rcpt, opted FROM public.sales_contacts c WHERE c.id = NEW.contact_id;
    IF cid IS NULL OR cid <> NEW.prospect_id THEN RAISE EXCEPTION 'Contact must belong to this prospect'; END IF;
  END IF;
  IF NEW.status IN ('approved','sent') THEN
    IF NEW.contact_id IS NULL OR (NEW.channel = 'email' AND (rcpt IS NULL OR rcpt !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')) THEN RAISE EXCEPTION 'A valid recipient is required'; END IF;
    IF opted OR EXISTS (SELECT 1 FROM public.sales_prospects p WHERE p.id=NEW.prospect_id AND p.opted_out_at IS NOT NULL) THEN RAISE EXCEPTION 'Recipient opted out'; END IF;
    IF rcpt IS NOT NULL AND (EXISTS (SELECT 1 FROM public.sales_suppressions s WHERE lower(trim(s.email))=rcpt OR lower(trim(s.domain))=split_part(rcpt,'@',2)) OR EXISTS (SELECT 1 FROM public.suppressed_emails s WHERE lower(trim(s.email))=rcpt)) THEN RAISE EXCEPTION 'Recipient is on a suppression list'; END IF;
    IF NEW.status='approved' AND (TG_OP='INSERT' OR OLD.status <> 'approved') THEN NEW.approved_at := clock_timestamp(); NEW.approved_by := auth.uid(); END IF;
    IF NEW.status='sent' AND (TG_OP='INSERT' OR OLD.status <> 'approved') THEN RAISE EXCEPTION 'Only approved outreach may be recorded as sent'; END IF;
    IF NEW.status='sent' THEN NEW.sent_at := clock_timestamp(); END IF;
  ELSE NEW.approved_at := NULL; NEW.approved_by := NULL; NEW.sent_at := NULL;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.sales_guard_outreach_draft() FROM PUBLIC,anon,authenticated;
DROP TRIGGER sales_outreach_drafts_guard ON public.sales_outreach_drafts;
CREATE TRIGGER sales_outreach_drafts_guard BEFORE INSERT OR UPDATE OR DELETE ON public.sales_outreach_drafts
FOR EACH ROW EXECUTE FUNCTION public.sales_guard_outreach_draft();

-- A single transaction lock orders approval/suppression/link changes before row locks.
-- No reads, sends or source mutations are introduced by these triggers.
CREATE FUNCTION public.sales_serialize_write() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(724091,2);
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.sales_serialize_write() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER sales_outreach_serialize BEFORE INSERT OR UPDATE OR DELETE ON public.sales_outreach_drafts FOR EACH STATEMENT EXECUTE FUNCTION public.sales_serialize_write();
CREATE TRIGGER sales_contacts_serialize BEFORE INSERT OR UPDATE OR DELETE ON public.sales_contacts FOR EACH STATEMENT EXECUTE FUNCTION public.sales_serialize_write();
CREATE TRIGGER sales_prospects_serialize BEFORE INSERT OR UPDATE OR DELETE ON public.sales_prospects FOR EACH STATEMENT EXECUTE FUNCTION public.sales_serialize_write();
CREATE TRIGGER sales_suppressions_serialize BEFORE INSERT OR UPDATE OR DELETE ON public.sales_suppressions FOR EACH STATEMENT EXECUTE FUNCTION public.sales_serialize_write();
CREATE TRIGGER sales_global_suppression_serialize BEFORE INSERT OR UPDATE OR DELETE ON public.suppressed_emails FOR EACH STATEMENT EXECUTE FUNCTION public.sales_serialize_write();

-- Changes to recipient identity or suppression invalidate approval, not sent history.
CREATE FUNCTION public.sales_invalidate_recipient_approval() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF TG_TABLE_NAME='sales_contacts' THEN
    IF TG_OP='UPDATE' AND (OLD.email IS DISTINCT FROM NEW.email OR OLD.prospect_id IS DISTINCT FROM NEW.prospect_id OR OLD.opted_out_at IS DISTINCT FROM NEW.opted_out_at OR OLD.linkedin_url IS DISTINCT FROM NEW.linkedin_url) THEN
      UPDATE public.sales_outreach_drafts SET status='draft' WHERE contact_id=NEW.id AND status='approved';
    END IF;
  ELSIF TG_TABLE_NAME='sales_prospects' THEN
    IF TG_OP='UPDATE' AND OLD.opted_out_at IS DISTINCT FROM NEW.opted_out_at THEN
      UPDATE public.sales_outreach_drafts SET status='draft' WHERE prospect_id=NEW.id AND status='approved';
    END IF;
  ELSE
    -- Conservative: suppression changes require review again, even if a match was removed.
    UPDATE public.sales_outreach_drafts SET status='draft' WHERE status='approved';
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.sales_invalidate_recipient_approval() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER sales_contacts_approval AFTER UPDATE ON public.sales_contacts FOR EACH ROW EXECUTE FUNCTION public.sales_invalidate_recipient_approval();
CREATE TRIGGER sales_prospects_approval AFTER UPDATE ON public.sales_prospects FOR EACH ROW EXECUTE FUNCTION public.sales_invalidate_recipient_approval();
CREATE TRIGGER sales_suppressions_approval AFTER INSERT OR UPDATE OR DELETE ON public.sales_suppressions FOR EACH STATEMENT EXECUTE FUNCTION public.sales_invalidate_recipient_approval();
CREATE TRIGGER sales_global_suppression_approval AFTER INSERT OR UPDATE OR DELETE ON public.suppressed_emails FOR EACH STATEMENT EXECUTE FUNCTION public.sales_invalidate_recipient_approval();

CREATE TABLE public.sales_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), table_name text NOT NULL,
  record_id text NOT NULL, operation text NOT NULL, actor_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(), before_row jsonb, after_row jsonb
);
GRANT SELECT ON public.sales_audit_events TO authenticated;
GRANT ALL ON public.sales_audit_events TO service_role;
ALTER TABLE public.sales_audit_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Founder reads sales audit" ON public.sales_audit_events FOR SELECT TO authenticated USING ((select public.is_founder_admin((select auth.uid()))));
-- No names, emails, text, settings values or PHI are duplicated in the audit.
CREATE FUNCTION public.sales_audit_metadata(r jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=public AS $$
  SELECT coalesce(jsonb_object_agg(key,value),'{}'::jsonb) FROM jsonb_each(r)
  WHERE key IN ('id','key','prospect_id','contact_id','status','stage','channel','approved_by','approved_at','sent_at','done_at','due_date','next_action_due','opted_out_at','milestone_day','linked_organization_id','updated_at')
$$;
REVOKE ALL ON FUNCTION public.sales_audit_metadata(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sales_audit_metadata(jsonb) TO service_role;
CREATE INDEX sales_audit_record_time_idx ON public.sales_audit_events(table_name,record_id,occurred_at DESC);
CREATE INDEX sales_audit_actor_time_idx ON public.sales_audit_events(actor_id,occurred_at DESC);
CREATE FUNCTION public.sales_record_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE b jsonb; a jsonb;
BEGIN
  IF TG_OP <> 'INSERT' THEN b:=public.sales_audit_metadata(to_jsonb(OLD)); END IF;
  IF TG_OP <> 'DELETE' THEN a:=public.sales_audit_metadata(to_jsonb(NEW)); END IF;
  INSERT INTO public.sales_audit_events(table_name,record_id,operation,actor_id,before_row,after_row)
    VALUES(TG_TABLE_NAME,coalesce(a->>'id',b->>'id',a->>'key',b->>'key'),TG_OP,auth.uid(),b,a);
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.sales_record_audit() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER sales_prospects_audit AFTER INSERT OR UPDATE OR DELETE ON public.sales_prospects FOR EACH ROW EXECUTE FUNCTION public.sales_record_audit();
CREATE TRIGGER sales_contacts_audit AFTER INSERT OR UPDATE OR DELETE ON public.sales_contacts FOR EACH ROW EXECUTE FUNCTION public.sales_record_audit();
CREATE TRIGGER sales_outreach_audit AFTER INSERT OR UPDATE OR DELETE ON public.sales_outreach_drafts FOR EACH ROW EXECUTE FUNCTION public.sales_record_audit();
CREATE TRIGGER sales_tasks_audit AFTER INSERT OR UPDATE OR DELETE ON public.sales_tasks FOR EACH ROW EXECUTE FUNCTION public.sales_record_audit();
CREATE TRIGGER sales_notes_audit AFTER INSERT OR UPDATE OR DELETE ON public.sales_notes FOR EACH ROW EXECUTE FUNCTION public.sales_record_audit();
CREATE TRIGGER sales_suppressions_audit AFTER INSERT OR UPDATE OR DELETE ON public.sales_suppressions FOR EACH ROW EXECUTE FUNCTION public.sales_record_audit();
CREATE TRIGGER sales_links_audit AFTER INSERT OR UPDATE OR DELETE ON public.sales_lead_links FOR EACH ROW EXECUTE FUNCTION public.sales_record_audit();
CREATE TRIGGER sales_checks_audit AFTER INSERT OR UPDATE OR DELETE ON public.sales_onboarding_checks FOR EACH ROW EXECUTE FUNCTION public.sales_record_audit();
CREATE TRIGGER sales_settings_audit AFTER INSERT OR UPDATE OR DELETE ON public.sales_settings FOR EACH ROW EXECUTE FUNCTION public.sales_record_audit();

-- Targeted projection only. At most 101 matching records per source, 505 total.
-- This helper is private to the promotion definer; no public source enumeration.
CREATE FUNCTION public.sales_inbound_candidates(p_source text,p_source_id uuid,p_email text)
RETURNS TABLE(source text,id uuid,email text,name text,organization text,state text,created_at timestamptz,opted boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  (SELECT 'contact_submissions'::text,id,email,name,organization_name,NULL::text,created_at,unsubscribed_at IS NOT NULL
   FROM public.contact_submissions WHERE (p_source='contact_submissions' AND id=p_source_id) OR (p_email IS NOT NULL AND lower(trim(email))=p_email) ORDER BY id LIMIT 101)
  UNION ALL
  (SELECT 'readiness_submissions',id,email,first_name,health_center,state,created_at,false
   FROM public.readiness_submissions WHERE (p_source='readiness_submissions' AND id=p_source_id) OR (p_email IS NOT NULL AND lower(trim(email))=p_email) ORDER BY id LIMIT 101)
  UNION ALL
  (SELECT 'playbook_leads',id,work_email,full_name,health_center_name,NULL,created_at,false
   FROM public.playbook_leads WHERE (p_source='playbook_leads' AND id=p_source_id) OR (p_email IS NOT NULL AND lower(trim(work_email))=p_email) ORDER BY id LIMIT 101)
  UNION ALL
  (SELECT 'store_waitlist_signups',id,email,NULL,NULL,NULL,created_at,false
   FROM public.store_waitlist_signups WHERE (p_source='store_waitlist_signups' AND id=p_source_id) OR (p_email IS NOT NULL AND lower(trim(email))=p_email) ORDER BY id LIMIT 101)
  UNION ALL
  (SELECT 'trial',o.id,u.email,NULL,o.name,NULL,o.created_at,false
   FROM public.organizations o JOIN auth.users u ON u.id=o.owner_id
   WHERE NOT o.is_test AND o.archived_at IS NULL AND o.data_mode='live'
     AND EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.organization_id=o.id AND s.status='trialing' AND s.environment='live' AND s.trial_end>now())
     AND ((p_source='trial' AND o.id=p_source_id) OR (p_email IS NOT NULL AND lower(trim(u.email))=p_email)) ORDER BY o.id LIMIT 101)
$$;
REVOKE ALL ON FUNCTION public.sales_inbound_candidates(text,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sales_inbound_candidates(text,uuid,text) TO service_role;

CREATE FUNCTION public.sales_promote_inbound(p_source text,p_source_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE src record; srcs jsonb; target uuid; ids uuid[]; recipient_email text; is_opted boolean;
BEGIN
  IF NOT coalesce(public.is_founder_admin(auth.uid()),false) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF p_source NOT IN ('contact_submissions','readiness_submissions','playbook_leads','store_waitlist_signups','trial') OR p_source_id IS NULL THEN RAISE EXCEPTION 'Invalid source'; END IF;
  PERFORM pg_advisory_xact_lock(724091,2);
  SELECT * INTO src FROM public.sales_inbound_candidates(p_source,p_source_id,NULL) WHERE source=p_source AND id=p_source_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Source unavailable or trial ineligible'; END IF;
  recipient_email:=nullif(lower(trim(src.email)),'');
  SELECT jsonb_agg(to_jsonb(x)) INTO srcs FROM public.sales_inbound_candidates(p_source,p_source_id,recipient_email) x;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(srcs) x GROUP BY x->>'source' HAVING count(*)>100) THEN RAISE EXCEPTION 'Source match limit reached; review manually'; END IF;
  SELECT array_agg(DISTINCT l.prospect_id) INTO ids FROM public.sales_lead_links l JOIN jsonb_array_elements(srcs) x ON l.source_table=x->>'source' AND l.source_id=(x->>'id')::uuid;
  IF cardinality(ids)>1 THEN RAISE EXCEPTION 'Source records link to different prospects. Review without merging.'; END IF;
  target:=ids[1];
  SELECT coalesce(bool_or((x->>'opted')::boolean),false) INTO is_opted FROM jsonb_array_elements(srcs) x;
  is_opted:=is_opted OR EXISTS(SELECT 1 FROM public.suppressed_emails s WHERE lower(trim(s.email))=recipient_email) OR EXISTS(SELECT 1 FROM public.sales_suppressions s WHERE lower(trim(s.email))=recipient_email OR lower(trim(s.domain))=split_part(recipient_email,'@',2));
  IF target IS NULL THEN
    INSERT INTO public.sales_prospects(name,state,stage,next_action,next_action_due,source_date,research_notes,opted_out_at,created_by)
    VALUES(coalesce(nullif(src.organization,''),nullif(src.name,''),recipient_email,'Inbound lead'),src.state,'engaged',CASE WHEN NOT is_opted THEN 'Review and reply to inbound lead' END,CASE WHEN NOT is_opted THEN (now() AT TIME ZONE 'America/Chicago')::date END,src.created_at::date,'Inbound, original source records retained',CASE WHEN is_opted THEN now() END,auth.uid()) RETURNING id INTO target;
    IF recipient_email IS NOT NULL OR src.name IS NOT NULL THEN INSERT INTO public.sales_contacts(prospect_id,full_name,email,notes,opted_out_at) VALUES(target,coalesce(src.name,recipient_email),recipient_email,'Provided through an inbound form',CASE WHEN is_opted THEN now() END); END IF;
  ELSIF is_opted THEN
    UPDATE public.sales_prospects SET opted_out_at=coalesce(opted_out_at,now()) WHERE id=target;
  END IF;
  INSERT INTO public.sales_lead_links(source_table,source_id,prospect_id) SELECT x->>'source',(x->>'id')::uuid,target FROM jsonb_array_elements(srcs) x ON CONFLICT(source_table,source_id) DO NOTHING;
  IF EXISTS(SELECT 1 FROM public.sales_lead_links l JOIN jsonb_array_elements(srcs) x ON l.source_table=x->>'source' AND l.source_id=(x->>'id')::uuid WHERE l.prospect_id<>target) THEN RAISE EXCEPTION 'Conflicting source link; no records saved'; END IF;
  RETURN target;
END $$;
REVOKE ALL ON FUNCTION public.sales_promote_inbound(text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sales_promote_inbound(text,uuid) TO authenticated,service_role;
-- Prevent direct link forgery or reassignment; only the founder-checked atomic RPC writes links.
REVOKE INSERT,UPDATE,DELETE ON public.sales_lead_links FROM authenticated,anon;

-- Validation applies even to direct Data API writes; existing rows are not rewritten.
CREATE FUNCTION public.sales_validate_record() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE row_data jsonb := to_jsonb(NEW); field text; value text; source_key text;
BEGIN
  FOREACH field IN ARRAY ARRAY['name','full_name','body','title'] LOOP
    IF row_data ? field AND row_data->>field IS NOT NULL AND (length(trim(row_data->>field))=0 OR length(row_data->>field)>20000) THEN RAISE EXCEPTION 'Text must contain 1 to 20000 characters'; END IF;
  END LOOP;
  FOREACH field IN ARRAY ARRAY['source_url','website','linkedin_url','verified_source_url'] LOOP
    value:=row_data->>field;
    IF value IS NOT NULL AND (value !~* '^https?://[^[:space:]]+$' OR value ~* '^https?://[^/]*@') THEN RAISE EXCEPTION 'Evidence links must use http or https without credentials'; END IF;
  END LOOP;
  IF TG_TABLE_NAME='sales_contacts' THEN
    IF NEW.is_decision_maker AND (NEW.verified_source_url IS NULL OR NEW.verified_at IS NULL) THEN RAISE EXCEPTION 'Decision makers require dated verified evidence'; END IF;
  END IF;
  IF TG_TABLE_NAME='sales_prospects' THEN
    IF NEW.source_url IS NOT NULL THEN
    source_key:=NEW.kind||'|'||lower(trim(NEW.name))||'|'||coalesce(upper(trim(NEW.state)),'')||'|'||trim(NEW.source_url);
    PERFORM pg_advisory_xact_lock(hashtext(source_key));
    IF EXISTS(SELECT 1 FROM public.sales_prospects p WHERE p.id<>NEW.id AND p.kind=NEW.kind AND lower(trim(p.name))=lower(trim(NEW.name)) AND coalesce(upper(trim(p.state)),'')=coalesce(upper(trim(NEW.state)),'') AND trim(p.source_url)=trim(NEW.source_url)) THEN RAISE EXCEPTION 'Duplicate sourced prospect; review the existing record without merging'; END IF;
    END IF;
  END IF;
  IF row_data ? 'created_by' THEN
    NEW:=jsonb_populate_record(NEW,jsonb_build_object('created_by',CASE WHEN TG_OP='INSERT' THEN auth.uid() ELSE (to_jsonb(OLD)->>'created_by')::uuid END));
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.sales_validate_record() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER sales_prospects_validate BEFORE INSERT OR UPDATE ON public.sales_prospects FOR EACH ROW EXECUTE FUNCTION public.sales_validate_record();
CREATE TRIGGER sales_contacts_validate BEFORE INSERT OR UPDATE ON public.sales_contacts FOR EACH ROW EXECUTE FUNCTION public.sales_validate_record();
CREATE TRIGGER sales_notes_validate BEFORE INSERT OR UPDATE ON public.sales_notes FOR EACH ROW EXECUTE FUNCTION public.sales_validate_record();
CREATE TRIGGER sales_tasks_validate BEFORE INSERT OR UPDATE ON public.sales_tasks FOR EACH ROW EXECUTE FUNCTION public.sales_validate_record();

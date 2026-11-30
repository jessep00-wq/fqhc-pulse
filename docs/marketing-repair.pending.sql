-- REVIEW ONLY: not applied. Separate from authorized scoped Sales migration.
-- Requires backup/recovery gate and founder review before shared application.
ALTER TABLE public.marketing_posts ADD COLUMN revision integer NOT NULL DEFAULT 1;
ALTER TABLE public.marketing_posts ADD COLUMN approved_revision integer;
ALTER TABLE public.marketing_posts ADD COLUMN publication_state text NOT NULL DEFAULT 'legacy_unverified';
ALTER TABLE public.marketing_posts ADD COLUMN active_attempt_id uuid;
ALTER TABLE public.marketing_posts ADD COLUMN provider_post_id text;
ALTER TABLE public.marketing_posts ADD COLUMN provider_post_url text;
ALTER TABLE public.marketing_posts ADD CONSTRAINT marketing_publication_state_check CHECK(publication_state IN ('idle','publishing','reconcile','verified','manual','legacy_unverified'));

CREATE TABLE public.marketing_publication_attempts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), post_id uuid NOT NULL REFERENCES public.marketing_posts(id),
 revision integer NOT NULL, state text NOT NULL DEFAULT 'publishing' CHECK(state IN ('publishing','rejected','reconcile','verified','manual')),
 actor_id uuid NOT NULL, started_at timestamptz NOT NULL DEFAULT clock_timestamp(), completed_at timestamptz,
 provider_post_id text, provider_post_url text, provider_status integer, error_category text,
 UNIQUE(post_id,revision)
);
GRANT SELECT ON public.marketing_publication_attempts TO authenticated;
GRANT ALL ON public.marketing_publication_attempts TO service_role;
ALTER TABLE public.marketing_publication_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Founder reads publication attempts" ON public.marketing_publication_attempts FOR SELECT TO authenticated USING((select public.is_founder_admin((select auth.uid()))));
CREATE INDEX marketing_attempt_actor_time_idx ON public.marketing_publication_attempts(actor_id,started_at DESC);
REVOKE INSERT,UPDATE,DELETE ON public.marketing_posts FROM authenticated,anon;
-- Existing scheduled drafting uses the server admin client, not authenticated direct INSERT.
CREATE FUNCTION public.marketing_guard_revision() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE edited boolean;
BEGIN
 IF TG_OP='DELETE' THEN
   IF OLD.status='posted' OR OLD.publication_state IN ('publishing','reconcile','verified','manual') THEN RAISE EXCEPTION 'Published or ambiguous posts cannot be deleted'; END IF;
   RETURN OLD;
 END IF;
 IF TG_OP='INSERT' THEN
   IF NEW.status<>'draft' THEN RAISE EXCEPTION 'New posts must start as draft'; END IF;
   NEW.revision:=1; NEW.approved_revision:=NULL; NEW.publication_state:='idle';
 ELSE
   edited:=OLD.hook IS DISTINCT FROM NEW.hook OR OLD.body IS DISTINCT FROM NEW.body OR OLD.link_url IS DISTINCT FROM NEW.link_url OR OLD.hashtags IS DISTINCT FROM NEW.hashtags;
   IF edited AND (OLD.status='posted' OR OLD.publication_state IN ('publishing','reconcile','verified','manual')) THEN RAISE EXCEPTION 'Post locked; reconcile publication first'; END IF;
   NEW.revision:=OLD.revision;
   IF OLD.publication_state IN ('publishing','reconcile') AND NEW.publication_state='idle' AND NEW.status='draft' AND NEW.active_attempt_id IS NULL THEN
     NEW.revision:=OLD.revision+1; NEW.approved_revision:=NULL;
   END IF;
   IF edited THEN NEW.revision:=OLD.revision+1; NEW.status:='draft'; NEW.approved_revision:=NULL; NEW.publication_state:='idle'; NEW.active_attempt_id:=NULL;
   ELSIF NEW.status='ready' THEN NEW.approved_revision:=NEW.revision;
   ELSIF NEW.status NOT IN ('ready','posted') THEN NEW.approved_revision:=NULL;
   END IF;
 END IF;
 NEW.updated_at:=clock_timestamp();
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.marketing_guard_revision() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER marketing_revision_guard BEFORE INSERT OR UPDATE OR DELETE ON public.marketing_posts FOR EACH ROW EXECUTE FUNCTION public.marketing_guard_revision();

CREATE FUNCTION public.marketing_review_post(p_id uuid,p_revision integer,p_action text,p_content jsonb DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE post public.marketing_posts; text_value text;
BEGIN
 IF NOT coalesce(public.is_founder_admin(auth.uid()),false) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 SELECT * INTO post FROM public.marketing_posts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR post.revision<>p_revision THEN RAISE EXCEPTION 'Post changed; reload'; END IF;
 IF post.status='posted' OR post.publication_state IN ('publishing','reconcile','verified','manual') THEN RAISE EXCEPTION 'Post locked; reconcile first'; END IF;
 IF p_action='edit' THEN
   IF p_content IS NULL OR length(trim(p_content->>'hook'))=0 OR length(trim(p_content->>'body'))=0 THEN RAISE EXCEPTION 'Hook and body required'; END IF;
   IF p_content->>'link_url' IS NOT NULL AND (p_content->>'link_url' !~ '^https?://[^[:space:]]+$' OR p_content->>'link_url' ~ '^https?://[^/]*@') THEN RAISE EXCEPTION 'Invalid link'; END IF;
   IF jsonb_typeof(p_content->'hashtags')<>'array' OR jsonb_array_length(p_content->'hashtags')>10 THEN RAISE EXCEPTION 'Invalid hashtags'; END IF;
   IF EXISTS(SELECT 1 FROM jsonb_array_elements_text(p_content->'hashtags') h WHERE h !~ '^#[[:alnum:]_]+$') THEN RAISE EXCEPTION 'Invalid hashtag'; END IF;
   text_value:=trim(concat(p_content->>'hook',E'\n\n',p_content->>'body',E'\n\n',p_content->>'link_url',E'\n\n',(SELECT string_agg(h,' ') FROM jsonb_array_elements_text(p_content->'hashtags') h)));
   IF length(text_value)>3000 THEN RAISE EXCEPTION 'Post exceeds 3000 characters'; END IF;
   UPDATE public.marketing_posts SET hook=p_content->>'hook',body=p_content->>'body',link_url=p_content->>'link_url',hashtags=ARRAY(SELECT jsonb_array_elements_text(p_content->'hashtags')) WHERE id=p_id;
 ELSIF p_action='approve' THEN
   text_value:=trim(concat(post.hook,E'\n\n',post.body,E'\n\n',post.link_url,E'\n\n',array_to_string(post.hashtags,' ')));
   IF length(trim(post.hook))=0 OR length(trim(post.body))=0 OR length(text_value)>3000 THEN RAISE EXCEPTION 'Invalid post length'; END IF;
   UPDATE public.marketing_posts SET status='ready',approved_revision=revision,publication_state='idle' WHERE id=p_id;
 ELSIF p_action IN ('archive','restore') THEN
   UPDATE public.marketing_posts SET status=CASE WHEN p_action='archive' THEN 'archived' ELSE 'draft' END,publication_state='idle' WHERE id=p_id;
 ELSE RAISE EXCEPTION 'Invalid action'; END IF;
 RETURN p_id;
END $$;
REVOKE ALL ON FUNCTION public.marketing_review_post(uuid,integer,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.marketing_review_post(uuid,integer,text,jsonb) TO authenticated,service_role;

CREATE FUNCTION public.marketing_claim_publication(p_id uuid,p_revision integer,p_confirm boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE post public.marketing_posts; attempt uuid;
BEGIN
 IF NOT coalesce(public.is_founder_admin(auth.uid()),false) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF p_confirm IS DISTINCT FROM true THEN RAISE EXCEPTION 'Explicit public publication confirmation required'; END IF;
 SELECT * INTO post FROM public.marketing_posts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR post.revision<>p_revision OR post.approved_revision<>post.revision OR post.approved_revision IS NULL OR post.status<>'ready' OR post.publication_state<>'idle' THEN RAISE EXCEPTION 'Approved revision unavailable or publication already attempted'; END IF;
 INSERT INTO public.marketing_publication_attempts(post_id,revision,actor_id) VALUES(p_id,p_revision,auth.uid()) RETURNING id INTO attempt;
 UPDATE public.marketing_posts SET publication_state='publishing',active_attempt_id=attempt WHERE id=p_id;
 RETURN attempt;
END $$;
REVOKE ALL ON FUNCTION public.marketing_claim_publication(uuid,integer,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.marketing_claim_publication(uuid,integer,boolean) TO authenticated,service_role;

-- Only privileged server completion after a checked founder caller; no client receipt forgery.
CREATE FUNCTION public.marketing_finish_publication(p_attempt uuid,p_state text,p_provider_id text,p_provider_url text,p_status integer,p_error text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.marketing_publication_attempts;
BEGIN
 IF p_state NOT IN ('rejected','reconcile','verified') THEN RAISE EXCEPTION 'Invalid outcome'; END IF;
 SELECT * INTO a FROM public.marketing_publication_attempts WHERE id=p_attempt FOR UPDATE;
 IF NOT FOUND OR a.state<>'publishing' THEN RAISE EXCEPTION 'Attempt unavailable'; END IF;
 IF p_state='verified' AND nullif(p_provider_id,'') IS NULL THEN RAISE EXCEPTION 'Provider receipt required'; END IF;
 UPDATE public.marketing_publication_attempts SET state=p_state,completed_at=clock_timestamp(),provider_post_id=p_provider_id,provider_post_url=p_provider_url,provider_status=p_status,error_category=p_error WHERE id=p_attempt;
 UPDATE public.marketing_posts SET publication_state=CASE WHEN p_state='verified' THEN 'verified' ELSE 'reconcile' END,status=CASE WHEN p_state='verified' THEN 'posted' ELSE status END,posted_at=CASE WHEN p_state='verified' THEN clock_timestamp() ELSE posted_at END,provider_post_id=p_provider_id,provider_post_url=p_provider_url WHERE id=a.post_id AND active_attempt_id=p_attempt;
END $$;
REVOKE ALL ON FUNCTION public.marketing_finish_publication(uuid,text,text,text,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.marketing_finish_publication(uuid,text,text,text,integer,text) TO service_role;

CREATE FUNCTION public.marketing_record_manual(p_id uuid,p_revision integer,p_confirm boolean,p_url text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE post public.marketing_posts;
BEGIN
 IF NOT coalesce(public.is_founder_admin(auth.uid()),false) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF p_confirm IS DISTINCT FROM true THEN RAISE EXCEPTION 'Manual posting confirmation required'; END IF;
 SELECT * INTO post FROM public.marketing_posts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR post.revision<>p_revision OR post.status<>'ready' OR post.publication_state<>'idle' OR post.approved_revision IS DISTINCT FROM post.revision THEN RAISE EXCEPTION 'Approved unattempted revision required'; END IF;
 IF p_url IS NOT NULL AND p_url !~ '^https://www\.linkedin\.com/(feed/update/|posts/)' THEN RAISE EXCEPTION 'Use the actual LinkedIn post URL'; END IF;
 INSERT INTO public.marketing_publication_attempts(post_id,revision,actor_id,state,completed_at,provider_post_url) VALUES(p_id,p_revision,auth.uid(),'manual',clock_timestamp(),p_url);
 UPDATE public.marketing_posts SET status='posted',publication_state='manual',posted_at=clock_timestamp(),provider_post_url=p_url WHERE id=p_id;
 RETURN p_id;
END $$;
REVOKE ALL ON FUNCTION public.marketing_record_manual(uuid,integer,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.marketing_record_manual(uuid,integer,boolean,text) TO authenticated,service_role;

-- Human reconciliation is self-reported, never provider-verified. No automatic replay.
CREATE FUNCTION public.marketing_reconcile_publication(p_id uuid,p_revision integer,p_outcome text,p_url text,p_confirm boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE post public.marketing_posts;
BEGIN
 IF NOT coalesce(public.is_founder_admin(auth.uid()),false) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF p_confirm IS DISTINCT FROM true OR p_outcome NOT IN ('manual_post_exists','confirmed_absent') THEN RAISE EXCEPTION 'Explicit reconciliation required'; END IF;
 SELECT * INTO post FROM public.marketing_posts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR post.revision<>p_revision OR post.publication_state NOT IN ('publishing','reconcile') THEN RAISE EXCEPTION 'Reconciliation unavailable'; END IF;
 IF post.publication_state='publishing' AND EXISTS(SELECT 1 FROM public.marketing_publication_attempts WHERE id=post.active_attempt_id AND started_at>now()-interval '10 minutes') THEN RAISE EXCEPTION 'Attempt may still be running; wait before reconciling'; END IF;
 IF p_outcome='manual_post_exists' THEN
   IF p_url IS NULL OR p_url !~ '^https://www\.linkedin\.com/(feed/update/|posts/)' THEN RAISE EXCEPTION 'Actual LinkedIn URL required'; END IF;
   UPDATE public.marketing_publication_attempts SET state='manual',completed_at=clock_timestamp(),provider_post_url=p_url,error_category='founder_reported_exists' WHERE id=post.active_attempt_id;
   UPDATE public.marketing_posts SET publication_state='manual',status='posted',posted_at=clock_timestamp(),provider_post_url=p_url WHERE id=p_id;
 ELSE
   UPDATE public.marketing_publication_attempts SET state='rejected',completed_at=clock_timestamp(),error_category='founder_confirmed_absent' WHERE id=post.active_attempt_id;
   -- A new revision is explicit, not a replay of the old attempt; approval required again.
   UPDATE public.marketing_posts SET status='draft',publication_state='idle',active_attempt_id=NULL,approved_revision=NULL WHERE id=p_id;
 END IF;
 RETURN p_id;
END $$;
REVOKE ALL ON FUNCTION public.marketing_reconcile_publication(uuid,integer,text,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.marketing_reconcile_publication(uuid,integer,text,text,boolean) TO authenticated,service_role;
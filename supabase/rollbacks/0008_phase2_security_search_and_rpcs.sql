-- Down script for migration 0008 (Phase 2 security hardening, search vectors,
-- account lifecycle, storage RLS, idempotency & monetization RPCs).
-- Restores the exact 0007 schema state. Verified by comparing pg_dump snapshots
-- (0001..0007 vs 0001..0008 + this script) on Supabase Postgres 17.6.
--
-- DATA LOSS: drops the 0008 tables idempotency_keys, contact_events, request_feedback,
-- analytics_events, favorite_lists and favorite_list_items with their rows.
-- Run inside a transaction (scripts/db-rollback.mjs wraps it in BEGIN/COMMIT) and only
-- after a backup (scripts/db-backup.mjs).

-- 0. Guard: 0007 requires these attribution columns to be NOT NULL. Rows anonymized
--    under 0008 (account deletion) would make the rollback fail halfway, so stop first.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.service_requests WHERE requester_id IS NULL)
     OR EXISTS (SELECT 1 FROM public.moderation_actions WHERE moderator_id IS NULL)
     OR EXISTS (SELECT 1 FROM public.verification_checks WHERE verifier_id IS NULL)
     OR EXISTS (SELECT 1 FROM public.verification_documents WHERE uploaded_by IS NULL) THEN
    RAISE EXCEPTION 'Rollback 0008 -> 0007 refused: anonymized rows (NULL requester/moderator/verifier/uploader) cannot satisfy 0007 NOT NULL constraints';
  END IF;
END;
$$;

-- 1. storage.objects policies (listing-media-public & partner-kyb-private buckets)
DROP POLICY IF EXISTS listing_media_public_read ON storage.objects;
DROP POLICY IF EXISTS listing_media_public_insert ON storage.objects;
DROP POLICY IF EXISTS listing_media_public_update ON storage.objects;
DROP POLICY IF EXISTS listing_media_public_delete ON storage.objects;
DROP POLICY IF EXISTS partner_kyb_private_verifier_select ON storage.objects;
DROP POLICY IF EXISTS partner_kyb_private_upload_insert ON storage.objects;
DROP POLICY IF EXISTS partner_kyb_private_admin_delete ON storage.objects;

-- 2. Triggers added by 0008 on pre-existing tables
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS trg_guides_updated_at ON public.guides;
DROP TRIGGER IF EXISTS trg_listing_aliases_search_vector ON public.listing_aliases;
DROP TRIGGER IF EXISTS trg_listing_translations_search_vector ON public.listing_translations;
DROP TRIGGER IF EXISTS trg_listing_translations_updated_at ON public.listing_translations;
DROP TRIGGER IF EXISTS trg_listings_search_vector ON public.listings;
DROP TRIGGER IF EXISTS trg_notifications_restrict_owner_update ON public.notifications;
DROP TRIGGER IF EXISTS trg_profiles_protect_sensitive_columns ON public.profiles;
DROP TRIGGER IF EXISTS trg_request_assignments_guardrails ON public.request_assignments;
DROP TRIGGER IF EXISTS trg_request_assignments_updated_at ON public.request_assignments;
DROP TRIGGER IF EXISTS trg_trips_updated_at ON public.trips;

-- 3. Safe public projection view
DROP VIEW IF EXISTS public.organizations_public;

-- 4. Policies added or replaced by 0008 on pre-existing tables
DROP POLICY IF EXISTS notifications_recipient_update ON public.notifications;
DROP POLICY IF EXISTS profiles_admin_update ON public.profiles;
DROP POLICY IF EXISTS reviews_author_insert ON public.reviews;
DROP POLICY IF EXISTS trip_items_owner_read ON public.trip_items;
DROP POLICY IF EXISTS trips_owner_read ON public.trips;
DROP POLICY IF EXISTS claims_authenticated_insert ON public.claims;
DROP POLICY IF EXISTS organizations_member_or_staff_read ON public.organizations;
DROP POLICY IF EXISTS reports_reporter_insert ON public.reports;
DROP POLICY IF EXISTS request_events_related_read ON public.request_events;

-- 5. Restore the 0007 policy definitions
CREATE POLICY claims_authenticated_insert ON public.claims FOR INSERT TO authenticated WITH CHECK ((claimant_user_id = auth.uid()));
CREATE POLICY organizations_member_or_staff_read ON public.organizations FOR SELECT TO authenticated USING (((status = 'active'::text) OR public.is_org_member(id) OR public.has_staff_role(ARRAY['verifier'::public.staff_role_key, 'sales'::public.staff_role_key, 'admin'::public.staff_role_key])));
CREATE POLICY reports_reporter_insert ON public.reports FOR INSERT TO authenticated WITH CHECK ((reporter_user_id = auth.uid()));
CREATE POLICY request_events_related_read ON public.request_events FOR SELECT TO authenticated USING (((EXISTS ( SELECT 1
   FROM public.service_requests sr
  WHERE ((sr.id = request_events.request_id) AND (sr.requester_id = auth.uid())))) OR public.has_staff_role(ARRAY['sales'::public.staff_role_key, 'admin'::public.staff_role_key])));
CREATE POLICY trip_items_owner_or_shared_read ON public.trip_items FOR SELECT TO authenticated, anon USING ((EXISTS ( SELECT 1
   FROM public.trips t
  WHERE ((t.id = trip_items.trip_id) AND ((t.user_id = auth.uid()) OR (t.is_public_readonly = true))))));
CREATE POLICY trips_owner_or_shared_read ON public.trips FOR SELECT TO authenticated, anon USING (((user_id = auth.uid()) OR (is_public_readonly = true)));

-- 6. Tables created by 0008 (their policies, indexes and triggers go with them)
DROP TABLE IF EXISTS public.favorite_list_items CASCADE;
DROP TABLE IF EXISTS public.favorite_lists CASCADE;
DROP TABLE IF EXISTS public.request_feedback CASCADE;
DROP TABLE IF EXISTS public.contact_events CASCADE;
DROP TABLE IF EXISTS public.analytics_events CASCADE;
DROP TABLE IF EXISTS public.idempotency_keys CASCADE;

-- 7. Trigram indexes added on pre-existing tables
DROP INDEX IF EXISTS public.idx_listing_translations_title_trgm;
DROP INDEX IF EXISTS public.idx_listings_common_name_trgm;
DROP INDEX IF EXISTS public.idx_listings_official_name_trgm;

-- 8. Functions created by 0008
DROP FUNCTION IF EXISTS public.compute_listing_search_vector(uuid, text, text, text, text, uuid);
DROP FUNCTION IF EXISTS public.rebuild_listing_search_vector(uuid);
DROP FUNCTION IF EXISTS public.trg_fn_listings_search_vector();
DROP FUNCTION IF EXISTS public.trg_fn_listing_related_search_vector();
DROP FUNCTION IF EXISTS public.handle_new_user();
DROP FUNCTION IF EXISTS public.delete_user_account_and_anonymize(uuid);
DROP FUNCTION IF EXISTS public.get_shared_trip_by_token(text);
DROP FUNCTION IF EXISTS public.protect_profiles_sensitive_columns();
DROP FUNCTION IF EXISTS public.list_public_organizations();
DROP FUNCTION IF EXISTS public.restrict_notification_owner_update();
DROP FUNCTION IF EXISTS public.is_review_interaction_eligible(uuid, uuid, text, uuid);
DROP FUNCTION IF EXISTS public.refund_assignment_credits(uuid, text, uuid, text);
DROP FUNCTION IF EXISTS public.credit_organization_wallet(uuid, integer, text, text, uuid, text);
DROP FUNCTION IF EXISTS public.enforce_request_assignment_guardrails();

-- 9. Restore the 0007 version of accept_assignment_and_debit_credits (grants are kept)
CREATE OR REPLACE FUNCTION public.accept_assignment_and_debit_credits(p_assignment_id uuid, p_actor_user_id uuid, p_idempotency_key text) RETURNS public.request_assignments
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_assignment public.request_assignments;
  v_existing_ledger uuid;
BEGIN
  SELECT id INTO v_existing_ledger
  FROM public.credit_ledger
  WHERE idempotency_key = p_idempotency_key;
  IF v_existing_ledger IS NOT NULL THEN
    SELECT * INTO v_assignment FROM public.request_assignments WHERE id = p_assignment_id;
    RETURN v_assignment;
  END IF;
  SELECT * INTO v_assignment
  FROM public.request_assignments
  WHERE id = p_assignment_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Assignment % not found', p_assignment_id;
  END IF;
  IF v_assignment.status <> 'offered' THEN
    RAISE EXCEPTION 'Assignment % cannot be accepted from status %', p_assignment_id, v_assignment.status;
  END IF;
  IF v_assignment.expires_at <= now() THEN
    RAISE EXCEPTION 'Assignment % has expired', p_assignment_id;
  END IF;
  IF v_assignment.credit_cost > 0 THEN
    UPDATE public.credit_wallets
    SET balance = balance - v_assignment.credit_cost,
        updated_at = now()
    WHERE organization_id = v_assignment.organization_id
      AND balance >= v_assignment.credit_cost;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Insufficient credit balance for organization %', v_assignment.organization_id;
    END IF;
    INSERT INTO public.credit_ledger (
      organization_id,
      delta,
      entry_reason,
      request_assignment_id,
      idempotency_key,
      created_by
    ) VALUES (
      v_assignment.organization_id,
      -v_assignment.credit_cost,
      'lead_acceptance_debit',
      v_assignment.id,
      p_idempotency_key,
      p_actor_user_id
    );
  END IF;
  UPDATE public.request_assignments
  SET status = 'accepted',
      accepted_at = now(),
      updated_at = now()
  WHERE id = p_assignment_id
  RETURNING * INTO v_assignment;
  UPDATE public.service_requests
  SET status = 'accepted',
      updated_at = now()
  WHERE id = v_assignment.request_id
    AND status = 'matched';
  INSERT INTO public.request_events (request_id, actor_id, from_status, to_status, note)
  VALUES (v_assignment.request_id, p_actor_user_id, 'matched', 'accepted', 'Partner accepted assignment');
  RETURN v_assignment;
END;
$$;

-- 10. Restore the 0007 foreign keys (NO ACTION, and CASCADE for service_requests.requester_id)
ALTER TABLE public.claims DROP CONSTRAINT IF EXISTS claims_reviewed_by_fkey;
ALTER TABLE public.credit_ledger DROP CONSTRAINT IF EXISTS credit_ledger_created_by_fkey;
ALTER TABLE public.credit_ledger DROP CONSTRAINT IF EXISTS credit_ledger_request_assignment_id_fkey;
ALTER TABLE public.guides DROP CONSTRAINT IF EXISTS guides_author_id_fkey;
ALTER TABLE public.guides DROP CONSTRAINT IF EXISTS guides_reviewer_id_fkey;
ALTER TABLE public.moderation_actions DROP CONSTRAINT IF EXISTS moderation_actions_moderator_id_fkey;
ALTER TABLE public.request_events DROP CONSTRAINT IF EXISTS request_events_actor_id_fkey;
ALTER TABLE public.service_requests DROP CONSTRAINT IF EXISTS service_requests_requester_id_fkey;
ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_granted_by_fkey;
ALTER TABLE public.verification_cases DROP CONSTRAINT IF EXISTS verification_cases_assigned_verifier_id_fkey;
ALTER TABLE public.verification_checks DROP CONSTRAINT IF EXISTS verification_checks_verifier_id_fkey;
ALTER TABLE public.verification_documents DROP CONSTRAINT IF EXISTS verification_documents_uploaded_by_fkey;
ALTER TABLE public.claims
    ADD CONSTRAINT claims_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.profiles(id);
ALTER TABLE public.credit_ledger
    ADD CONSTRAINT credit_ledger_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id);
ALTER TABLE public.credit_ledger
    ADD CONSTRAINT credit_ledger_request_assignment_id_fkey FOREIGN KEY (request_assignment_id) REFERENCES public.request_assignments(id);
ALTER TABLE public.guides
    ADD CONSTRAINT guides_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.profiles(id);
ALTER TABLE public.guides
    ADD CONSTRAINT guides_reviewer_id_fkey FOREIGN KEY (reviewer_id) REFERENCES public.profiles(id);
ALTER TABLE public.moderation_actions
    ADD CONSTRAINT moderation_actions_moderator_id_fkey FOREIGN KEY (moderator_id) REFERENCES public.profiles(id);
ALTER TABLE public.request_events
    ADD CONSTRAINT request_events_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.profiles(id);
ALTER TABLE public.service_requests
    ADD CONSTRAINT service_requests_requester_id_fkey FOREIGN KEY (requester_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.user_roles
    ADD CONSTRAINT user_roles_granted_by_fkey FOREIGN KEY (granted_by) REFERENCES public.profiles(id);
ALTER TABLE public.verification_cases
    ADD CONSTRAINT verification_cases_assigned_verifier_id_fkey FOREIGN KEY (assigned_verifier_id) REFERENCES public.profiles(id);
ALTER TABLE public.verification_checks
    ADD CONSTRAINT verification_checks_verifier_id_fkey FOREIGN KEY (verifier_id) REFERENCES public.profiles(id);
ALTER TABLE public.verification_documents
    ADD CONSTRAINT verification_documents_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES public.profiles(id);

-- 11. Restore NOT NULL on attribution columns
ALTER TABLE public.verification_checks ALTER COLUMN verifier_id SET NOT NULL;
ALTER TABLE public.verification_documents ALTER COLUMN uploaded_by SET NOT NULL;
ALTER TABLE public.moderation_actions ALTER COLUMN moderator_id SET NOT NULL;
ALTER TABLE public.service_requests ALTER COLUMN requester_id SET NOT NULL;

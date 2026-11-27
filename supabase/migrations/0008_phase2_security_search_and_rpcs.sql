-- =============================================================================
-- Migration 0008: Phase 2 Security Hardening, Search Vectors, Account Lifecycle,
--                 Storage RLS, Idempotency & Monetization RPCs
-- =============================================================================

-- -----------------------------------------------------------------------------
-- F1. Full-Text Search Vector, Trigram Indexes & Missing updated_at Triggers
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.compute_listing_search_vector(
  p_listing_id uuid,
  p_official_name text,
  p_common_name text,
  p_address_zh text,
  p_nearest_metro text,
  p_district_id uuid
)
RETURNS tsvector
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_district_names text := '';
  v_titles text := '';
  v_summaries text := '';
  v_descriptions text := '';
  v_addresses_tr text := '';
  v_tags text := '';
  v_aliases text := '';
  v_transliterations text := '';
BEGIN
  SELECT
    trim(concat_ws(' ', d.name_fr, d.name_en, d.name_zh))
  INTO v_district_names
  FROM public.districts d
  WHERE d.id = p_district_id;

  SELECT
    COALESCE(string_agg(lt.title, ' '), ''),
    COALESCE(string_agg(lt.summary, ' '), ''),
    COALESCE(string_agg(lt.description, ' '), ''),
    COALESCE(string_agg(lt.address_translated, ' '), ''),
    COALESCE(string_agg(array_to_string(lt.services_tags, ' '), ' '), '')
  INTO
    v_titles,
    v_summaries,
    v_descriptions,
    v_addresses_tr,
    v_tags
  FROM public.listing_translations lt
  WHERE lt.listing_id = p_listing_id;

  SELECT
    COALESCE(string_agg(la.alias, ' '), ''),
    COALESCE(string_agg(COALESCE(la.transliteration, ''), ' '), '')
  INTO
    v_aliases,
    v_transliterations
  FROM public.listing_aliases la
  WHERE la.listing_id = p_listing_id;

  RETURN
    setweight(
      to_tsvector(
        'simple',
        extensions.unaccent(
          trim(concat_ws(' ', p_official_name, p_common_name, v_titles, v_aliases, v_transliterations))
        )
      ),
      'A'
    )
    || setweight(
      to_tsvector(
        'simple',
        extensions.unaccent(
          trim(concat_ws(' ', v_tags, v_summaries, v_district_names))
        )
      ),
      'B'
    )
    || setweight(
      to_tsvector(
        'simple',
        extensions.unaccent(
          trim(concat_ws(' ', p_address_zh, p_nearest_metro, v_addresses_tr))
        )
      ),
      'C'
    )
    || setweight(
      to_tsvector(
        'simple',
        extensions.unaccent(COALESCE(v_descriptions, ''))
      ),
      'D'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.compute_listing_search_vector(uuid, text, text, text, text, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.rebuild_listing_search_vector(p_listing_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_listing public.listings;
BEGIN
  SELECT * INTO v_listing
  FROM public.listings
  WHERE id = p_listing_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  UPDATE public.listings
  SET search_vector = public.compute_listing_search_vector(
    v_listing.id,
    v_listing.official_name,
    v_listing.common_name,
    v_listing.address_zh,
    v_listing.nearest_metro_or_landmark,
    v_listing.district_id
  )
  WHERE id = p_listing_id;
END;
$$;

REVOKE ALL ON FUNCTION public.rebuild_listing_search_vector(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rebuild_listing_search_vector(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.trg_fn_listings_search_vector()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
BEGIN
  NEW.search_vector := public.compute_listing_search_vector(
    NEW.id,
    NEW.official_name,
    NEW.common_name,
    NEW.address_zh,
    NEW.nearest_metro_or_landmark,
    NEW.district_id
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.trg_fn_listings_search_vector() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_listings_search_vector ON public.listings;
CREATE TRIGGER trg_listings_search_vector
  BEFORE INSERT OR UPDATE OF official_name, common_name, address_zh, nearest_metro_or_landmark, district_id
  ON public.listings
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_fn_listings_search_vector();

CREATE OR REPLACE FUNCTION public.trg_fn_listing_related_search_vector()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
BEGIN
  PERFORM public.rebuild_listing_search_vector(COALESCE(NEW.listing_id, OLD.listing_id));
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.trg_fn_listing_related_search_vector() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_listing_translations_search_vector ON public.listing_translations;
CREATE TRIGGER trg_listing_translations_search_vector
  AFTER INSERT OR UPDATE OR DELETE
  ON public.listing_translations
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_fn_listing_related_search_vector();

DROP TRIGGER IF EXISTS trg_listing_aliases_search_vector ON public.listing_aliases;
CREATE TRIGGER trg_listing_aliases_search_vector
  AFTER INSERT OR UPDATE OR DELETE
  ON public.listing_aliases
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_fn_listing_related_search_vector();

-- Backfill existing listings rows
SELECT public.rebuild_listing_search_vector(id) FROM public.listings;

-- Trigram GIN indexes for autocomplete & fuzzy matching
CREATE INDEX IF NOT EXISTS idx_listings_official_name_trgm
  ON public.listings USING GIN (official_name extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_listings_common_name_trgm
  ON public.listings USING GIN (common_name extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_listing_translations_title_trgm
  ON public.listing_translations USING GIN (title extensions.gin_trgm_ops);

-- Missing touch_updated_at triggers
DROP TRIGGER IF EXISTS trg_listing_translations_updated_at ON public.listing_translations;
CREATE TRIGGER trg_listing_translations_updated_at
  BEFORE UPDATE ON public.listing_translations
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_request_assignments_updated_at ON public.request_assignments;
CREATE TRIGGER trg_request_assignments_updated_at
  BEFORE UPDATE ON public.request_assignments
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_guides_updated_at ON public.guides;
CREATE TRIGGER trg_guides_updated_at
  BEFORE UPDATE ON public.guides
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_trips_updated_at ON public.trips;
CREATE TRIGGER trg_trips_updated_at
  BEFORE UPDATE ON public.trips
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- F2. Account Creation Trigger, Profile/Ledger FKs & Account Anonymization RPC
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_display_name text;
  v_raw_locale text;
  v_locale public.app_locale;
BEGIN
  v_display_name := NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'display_name', '')), '');
  IF v_display_name IS NULL THEN
    v_display_name := COALESCE(NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''), '');
  END IF;

  v_raw_locale := COALESCE(NEW.raw_user_meta_data->>'preferred_locale', 'fr');
  IF v_raw_locale IN ('fr', 'en', 'pt', 'zh-CN') THEN
    v_locale := v_raw_locale::public.app_locale;
  ELSE
    v_locale := 'fr'::public.app_locale;
  END IF;

  INSERT INTO public.profiles (id, display_name, preferred_locale)
  VALUES (NEW.id, v_display_name, v_locale)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Drop NOT NULL on attribution columns so ON DELETE SET NULL succeeds cleanly
ALTER TABLE public.verification_checks ALTER COLUMN verifier_id DROP NOT NULL;
ALTER TABLE public.verification_documents ALTER COLUMN uploaded_by DROP NOT NULL;
ALTER TABLE public.moderation_actions ALTER COLUMN moderator_id DROP NOT NULL;
ALTER TABLE public.service_requests ALTER COLUMN requester_id DROP NOT NULL;

-- Replace NO ACTION FKs referencing public.profiles(id), service_requests.requester_id,
-- and credit_ledger.request_assignment_id with ON DELETE SET NULL
DO $$
DECLARE
  v_fk record;
BEGIN
  FOR v_fk IN
    SELECT
      c.conrelid::regclass AS table_name,
      c.conname AS constraint_name,
      a.attname AS column_name
    FROM pg_constraint c
    JOIN pg_attribute a
      ON a.attrelid = c.conrelid
     AND a.attnum = ANY (c.conkey)
    WHERE c.contype = 'f'
      AND c.confrelid = 'public.profiles'::regclass
      AND (
        c.confdeltype = 'a'
        OR (c.conrelid = 'public.service_requests'::regclass AND a.attname = 'requester_id')
      )
  LOOP
    EXECUTE format(
      'ALTER TABLE %s DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.profiles(id) ON DELETE SET NULL',
      v_fk.table_name,
      v_fk.constraint_name,
      v_fk.constraint_name,
      v_fk.column_name
    );
  END LOOP;

  FOR v_fk IN
    SELECT
      c.conrelid::regclass AS table_name,
      c.conname AS constraint_name,
      a.attname AS column_name
    FROM pg_constraint c
    JOIN pg_attribute a
      ON a.attrelid = c.conrelid
     AND a.attnum = ANY (c.conkey)
    WHERE c.contype = 'f'
      AND c.conrelid = 'public.credit_ledger'::regclass
      AND c.confrelid = 'public.request_assignments'::regclass
      AND c.confdeltype = 'a'
  LOOP
    EXECUTE format(
      'ALTER TABLE %s DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.request_assignments(id) ON DELETE SET NULL',
      v_fk.table_name,
      v_fk.constraint_name,
      v_fk.constraint_name,
      v_fk.column_name
    );
  END LOOP;
END;
$$;

-- -----------------------------------------------------------------------------
-- F4 Part A. New Tables (each immediately enables & forces RLS)
-- -----------------------------------------------------------------------------

CREATE TABLE public.idempotency_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_scope text NOT NULL,
  http_method text NOT NULL,
  route_path text NOT NULL,
  idempotency_key text NOT NULL CHECK (char_length(idempotency_key) BETWEEN 12 AND 128),
  request_hash text NOT NULL,
  response_status integer NOT NULL,
  response_body jsonb NOT NULL DEFAULT '{}'::jsonb,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '48 hours'),
  UNIQUE (actor_scope, http_method, route_path, idempotency_key)
);
ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.idempotency_keys FORCE ROW LEVEL SECURITY;

CREATE INDEX idx_idempotency_keys_expires_at ON public.idempotency_keys(expires_at);

CREATE TABLE public.contact_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  channel public.contact_channel NOT NULL,
  event_source text NOT NULL CHECK (event_source IN ('web_click', 'mobile_click', 'partner_qr_scan')),
  tracking_ref text NOT NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.contact_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_events FORCE ROW LEVEL SECURITY;

CREATE INDEX idx_contact_events_user_listing ON public.contact_events(user_id, listing_id);
CREATE INDEX idx_contact_events_tracking_ref ON public.contact_events(tracking_ref);

CREATE TABLE public.request_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.service_requests(id) ON DELETE CASCADE,
  assignment_id uuid REFERENCES public.request_assignments(id) ON DELETE CASCADE,
  author_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  author_side text NOT NULL CHECK (author_side IN ('requester', 'partner')),
  outcome_rating smallint NOT NULL CHECK (outcome_rating BETWEEN 1 AND 5),
  would_recommend boolean NOT NULL,
  feedback_tags text[] NOT NULL DEFAULT ARRAY[]::text[],
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (request_id, author_side, author_user_id)
);
ALTER TABLE public.request_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_feedback FORCE ROW LEVEL SECURITY;

CREATE INDEX idx_request_feedback_request ON public.request_feedback(request_id);

CREATE TABLE public.analytics_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name text NOT NULL CHECK (
    event_name IN (
      'app_visited',
      'search_performed',
      'listing_viewed',
      'favorite_saved',
      'trip_created',
      'contact_action_clicked',
      'request_started',
      'request_consented_submitted',
      'partner_assigned',
      'partner_contact_confirmed',
      'request_outcome_declared'
    )
  ),
  distinct_id text NOT NULL,
  listing_id uuid REFERENCES public.listings(id) ON DELETE SET NULL,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  locale public.app_locale,
  properties jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_events FORCE ROW LEVEL SECURITY;

CREATE INDEX idx_analytics_events_org_occurred ON public.analytics_events(organization_id, occurred_at DESC);
CREATE INDEX idx_analytics_events_listing_occurred ON public.analytics_events(listing_id, occurred_at DESC);

CREATE TABLE public.favorite_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);
ALTER TABLE public.favorite_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorite_lists FORCE ROW LEVEL SECURITY;

CREATE TRIGGER trg_favorite_lists_updated_at
  BEFORE UPDATE ON public.favorite_lists
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.favorite_list_items (
  list_id uuid NOT NULL REFERENCES public.favorite_lists(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (list_id, listing_id)
);
ALTER TABLE public.favorite_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorite_list_items FORCE ROW LEVEL SECURITY;

-- Policies for new F4 tables
CREATE POLICY contact_events_related_read ON public.contact_events
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR (organization_id IS NOT NULL AND public.is_org_member(organization_id))
    OR public.has_staff_role(ARRAY['moderator', 'sales', 'admin']::public.staff_role_key[])
  );

CREATE POLICY contact_events_owner_insert ON public.contact_events
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND verified_at IS NULL);

CREATE POLICY request_feedback_related_read ON public.request_feedback
  FOR SELECT TO authenticated
  USING (
    author_user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.service_requests sr
      WHERE sr.id = request_feedback.request_id AND sr.requester_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.request_assignments ra
      WHERE ra.request_id = request_feedback.request_id
        AND ra.status IN ('accepted', 'contacted', 'quoted', 'won', 'lost')
        AND public.is_org_member(ra.organization_id)
    )
    OR public.has_staff_role(ARRAY['sales', 'moderator', 'admin']::public.staff_role_key[])
  );

CREATE POLICY request_feedback_participant_insert ON public.request_feedback
  FOR INSERT TO authenticated
  WITH CHECK (
    author_user_id = auth.uid()
    AND (
      (
        author_side = 'requester'
        AND EXISTS (
          SELECT 1 FROM public.service_requests sr
          WHERE sr.id = request_feedback.request_id AND sr.requester_id = auth.uid()
        )
      )
      OR (
        author_side = 'partner'
        AND assignment_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.request_assignments ra
          WHERE ra.id = request_feedback.assignment_id
            AND ra.request_id = request_feedback.request_id
            AND ra.status IN ('accepted', 'contacted', 'quoted', 'won', 'lost')
            AND public.is_org_member(ra.organization_id)
        )
      )
    )
  );

CREATE POLICY analytics_events_org_or_staff_read ON public.analytics_events
  FOR SELECT TO authenticated
  USING (
    (organization_id IS NOT NULL AND public.is_org_member(organization_id, ARRAY['owner', 'manager']))
    OR public.has_staff_role(ARRAY['sales', 'admin']::public.staff_role_key[])
  );

CREATE POLICY favorite_lists_owner_all ON public.favorite_lists
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY favorite_list_items_owner_all ON public.favorite_list_items
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.favorite_lists fl
      WHERE fl.id = favorite_list_items.list_id AND fl.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.favorite_lists fl
      WHERE fl.id = favorite_list_items.list_id AND fl.user_id = auth.uid()
    )
  );

-- Account deletion & anonymization RPC (depends on favorite_lists & contact_events)
CREATE OR REPLACE FUNCTION public.delete_user_account_and_anonymize(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_profile public.profiles;
  v_blocking_org record;
  v_deletion_ts timestamptz := now();
  v_req_count integer := 0;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'p_user_id cannot be null';
  END IF;

  IF current_user IN ('anon', 'authenticated')
     AND auth.uid() IS NOT NULL
     AND auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Insufficient privilege to delete another user account' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile % not found', p_user_id;
  END IF;

  SELECT o.id, o.display_name
  INTO v_blocking_org
  FROM public.organization_members om
  JOIN public.organizations o ON o.id = om.organization_id
  WHERE om.user_id = p_user_id
    AND om.member_role = 'owner'
    AND om.status = 'active'
    AND o.status IN ('pending', 'active')
    AND NOT EXISTS (
      SELECT 1
      FROM public.organization_members om2
      WHERE om2.organization_id = om.organization_id
        AND om2.user_id <> p_user_id
        AND om2.member_role = 'owner'
        AND om2.status = 'active'
    )
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'Cannot delete account while sole active owner of organization % (%)',
      v_blocking_org.display_name, v_blocking_org.id;
  END IF;

  DELETE FROM public.favorites WHERE user_id = p_user_id;
  DELETE FROM public.favorite_lists WHERE user_id = p_user_id;
  DELETE FROM public.trips WHERE user_id = p_user_id;
  DELETE FROM public.device_tokens WHERE user_id = p_user_id;
  DELETE FROM public.notifications WHERE recipient_user_id = p_user_id;
  DELETE FROM public.organization_members WHERE user_id = p_user_id;

  UPDATE public.contact_events
  SET user_id = NULL
  WHERE user_id = p_user_id;

  UPDATE public.service_requests
  SET verified_contact_value_encrypted = NULL,
      summary_need = '[Anonymized upon account deletion]',
      business_payload = '{}'::jsonb,
      requester_id = NULL,
      status = CASE
        WHEN status IN ('draft', 'contact_verified', 'consented', 'qualified', 'matched')
          THEN 'cancelled'::public.request_status
        ELSE status
      END,
      updated_at = v_deletion_ts
  WHERE requester_id = p_user_id;

  GET DIAGNOSTICS v_req_count = ROW_COUNT;

  UPDATE public.user_consents
  SET evidence = '{}'::jsonb,
      revoked_at = COALESCE(revoked_at, v_deletion_ts)
  WHERE user_id = p_user_id;

  UPDATE public.profiles
  SET display_name = 'Deleted User',
      country_code = NULL,
      is_blocked = true,
      deletion_requested_at = COALESCE(deletion_requested_at, v_deletion_ts),
      notification_preferences = '{"transactional": false, "request_updates": false, "sponsored_campaigns": false}'::jsonb,
      updated_at = v_deletion_ts
  WHERE id = p_user_id;

  INSERT INTO public.audit_logs (
    actor_id,
    actor_role,
    action,
    resource_type,
    resource_id,
    request_id,
    before_redacted,
    after_redacted
  ) VALUES (
    p_user_id,
    'user_self',
    'user_account_anonymized',
    'profile',
    p_user_id::text,
    'rpc:delete_user_account_and_anonymize',
    jsonb_build_object('had_profile', true),
    jsonb_build_object('anonymized', true, 'anonymized_requests', v_req_count)
  );

  RETURN jsonb_build_object(
    'user_id', p_user_id,
    'anonymized', true,
    'deletion_requested_at', v_deletion_ts,
    'anonymized_requests_count', v_req_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.delete_user_account_and_anonymize(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_user_account_and_anonymize(uuid) TO service_role;

-- -----------------------------------------------------------------------------
-- F3. RLS Security Fixes, Safe Public Projections & Storage Policies
-- -----------------------------------------------------------------------------

-- 1. trips & trip_items: prevent anon enumeration and private_note leakage
DROP POLICY IF EXISTS trips_owner_or_shared_read ON public.trips;
CREATE POLICY trips_owner_read ON public.trips
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS trip_items_owner_or_shared_read ON public.trip_items;
CREATE POLICY trip_items_owner_read ON public.trip_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.trips t
      WHERE t.id = trip_items.trip_id AND t.user_id = auth.uid()
    )
  );

CREATE OR REPLACE FUNCTION public.get_shared_trip_by_token(p_share_token text)
RETURNS TABLE (
  id uuid,
  title text,
  start_date date,
  end_date date,
  share_token text,
  is_public_readonly boolean,
  created_at timestamptz,
  updated_at timestamptz,
  items jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_share_token IS NULL OR btrim(p_share_token) = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    t.id,
    t.title,
    t.start_date,
    t.end_date,
    t.share_token,
    t.is_public_readonly,
    t.created_at,
    t.updated_at,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', ti.id,
            'listing_id', ti.listing_id,
            'sort_order', ti.sort_order,
            'slug', l.slug,
            'official_name', l.official_name,
            'common_name', l.common_name,
            'city_code', l.city_code,
            'address_zh', l.address_zh,
            'trust_status', l.trust_status
          )
          ORDER BY ti.sort_order ASC
        )
        FROM public.trip_items ti
        JOIN public.listings l ON l.id = ti.listing_id
        WHERE ti.trip_id = t.id
          AND l.status = 'published'
      ),
      '[]'::jsonb
    ) AS items
  FROM public.trips t
  WHERE t.is_public_readonly = true
    AND t.share_token = p_share_token;
END;
$$;

REVOKE ALL ON FUNCTION public.get_shared_trip_by_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_trip_by_token(text) TO anon, authenticated, service_role;

-- 2. profiles: admin update policy + non-admin is_blocked protection
CREATE POLICY profiles_admin_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.has_staff_role(ARRAY['admin']::public.staff_role_key[]))
  WITH CHECK (public.has_staff_role(ARRAY['admin']::public.staff_role_key[]));

CREATE OR REPLACE FUNCTION public.protect_profiles_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated')
     AND NOT public.has_staff_role(ARRAY['admin']::public.staff_role_key[]) THEN
    IF NEW.is_blocked IS DISTINCT FROM OLD.is_blocked THEN
      RAISE EXCEPTION 'Only administrators may modify profiles.is_blocked'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_protect_sensitive_columns ON public.profiles;
CREATE TRIGGER trg_profiles_protect_sensitive_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profiles_sensitive_columns();

-- 3. claims & reports: constrain authenticated INSERT fields
DROP POLICY IF EXISTS claims_authenticated_insert ON public.claims;
CREATE POLICY claims_authenticated_insert ON public.claims
  FOR INSERT TO authenticated
  WITH CHECK (
    claimant_user_id = auth.uid()
    AND status = 'submitted'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
  );

DROP POLICY IF EXISTS reports_reporter_insert ON public.reports;
CREATE POLICY reports_reporter_insert ON public.reports
  FOR INSERT TO authenticated
  WITH CHECK (
    reporter_user_id = auth.uid()
    AND status = 'open'
    AND priority = 'normal'
  );

-- 4. organizations: restrict direct SELECT to members/staff & expose safe projection
DROP POLICY IF EXISTS organizations_member_or_staff_read ON public.organizations;
CREATE POLICY organizations_member_or_staff_read ON public.organizations
  FOR SELECT TO authenticated
  USING (
    public.is_org_member(id)
    OR public.has_staff_role(ARRAY['verifier', 'sales', 'admin']::public.staff_role_key[])
  );

CREATE OR REPLACE FUNCTION public.list_public_organizations()
RETURNS TABLE (
  id uuid,
  display_name text,
  org_type text,
  trust_status public.trust_level,
  last_verified_at timestamptz,
  verification_expires_at timestamptz,
  status text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    o.id,
    o.display_name,
    o.org_type,
    o.trust_status,
    o.last_verified_at,
    o.verification_expires_at,
    o.status
  FROM public.organizations o
  WHERE o.status = 'active';
$$;

REVOKE ALL ON FUNCTION public.list_public_organizations() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_public_organizations() TO anon, authenticated, service_role;

CREATE OR REPLACE VIEW public.organizations_public
WITH (security_invoker = true) AS
SELECT
  id,
  display_name,
  org_type,
  trust_status,
  last_verified_at,
  verification_expires_at,
  status
FROM public.list_public_organizations();

GRANT SELECT ON public.organizations_public TO anon, authenticated, service_role;

-- 5. notifications: owner UPDATE restricted to read_at
CREATE POLICY notifications_recipient_update ON public.notifications
  FOR UPDATE TO authenticated
  USING (recipient_user_id = auth.uid())
  WITH CHECK (recipient_user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.restrict_notification_owner_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.recipient_user_id IS DISTINCT FROM OLD.recipient_user_id
       OR NEW.notification_type IS DISTINCT FROM OLD.notification_type
       OR NEW.payload IS DISTINCT FROM OLD.payload
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Recipients may only update read_at on notifications'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notifications_restrict_owner_update ON public.notifications;
CREATE TRIGGER trg_notifications_restrict_owner_update
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.restrict_notification_owner_update();

-- 6. request_events: include accepted partners
DROP POLICY IF EXISTS request_events_related_read ON public.request_events;
CREATE POLICY request_events_related_read ON public.request_events
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_requests sr
      WHERE sr.id = request_events.request_id AND sr.requester_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.request_assignments ra
      WHERE ra.request_id = request_events.request_id
        AND ra.status IN ('accepted', 'contacted', 'quoted', 'won', 'lost')
        AND public.is_org_member(ra.organization_id)
    )
    OR public.has_staff_role(ARRAY['sales', 'admin']::public.staff_role_key[])
  );

-- 7. reviews: eligibility helper + authenticated INSERT policy
CREATE OR REPLACE FUNCTION public.is_review_interaction_eligible(
  p_user_id uuid,
  p_listing_id uuid,
  p_interaction_type text,
  p_interaction_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN p_user_id IS NULL OR p_listing_id IS NULL OR p_interaction_id IS NULL THEN false
    WHEN current_user IN ('anon', 'authenticated') AND p_user_id IS DISTINCT FROM auth.uid() THEN false
    WHEN p_interaction_type = 'accepted_request_assignment' THEN EXISTS (
      SELECT 1
      FROM public.request_assignments ra
      JOIN public.service_requests sr ON sr.id = ra.request_id
      JOIN public.listings l ON l.organization_id = ra.organization_id
      WHERE ra.id = p_interaction_id
        AND sr.requester_id = p_user_id
        AND l.id = p_listing_id
        AND ra.status IN ('accepted', 'contacted', 'quoted', 'won', 'lost')
    )
    WHEN p_interaction_type IN ('logged_contact_event', 'partner_qr_scan') THEN EXISTS (
      SELECT 1
      FROM public.contact_events ce
      WHERE ce.id = p_interaction_id
        AND ce.user_id = p_user_id
        AND ce.listing_id = p_listing_id
        AND ce.verified_at IS NOT NULL
        AND (
          (p_interaction_type = 'logged_contact_event' AND ce.event_source IN ('web_click', 'mobile_click'))
          OR (p_interaction_type = 'partner_qr_scan' AND ce.event_source = 'partner_qr_scan')
        )
    )
    ELSE false
  END;
$$;

REVOKE ALL ON FUNCTION public.is_review_interaction_eligible(uuid, uuid, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_review_interaction_eligible(uuid, uuid, text, uuid) TO authenticated, service_role;

CREATE POLICY reviews_author_insert ON public.reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    author_user_id = auth.uid()
    AND status = 'pending_moderation'
    AND partner_reply IS NULL
    AND partner_replied_at IS NULL
    AND public.is_review_interaction_eligible(
      auth.uid(),
      listing_id,
      traceable_interaction_type,
      traceable_interaction_id
    )
  );

-- 8. storage.objects RLS policies for listing-media-public & partner-kyb-private
DROP POLICY IF EXISTS listing_media_public_read ON storage.objects;
CREATE POLICY listing_media_public_read ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'listing-media-public');

DROP POLICY IF EXISTS listing_media_public_insert ON storage.objects;
CREATE POLICY listing_media_public_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'listing-media-public'
    AND (
      public.has_staff_role(ARRAY['editor', 'admin']::public.staff_role_key[])
      OR CASE
        WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN public.is_org_member((storage.foldername(name))[1]::uuid, ARRAY['owner', 'manager'])
        ELSE false
      END
    )
  );

DROP POLICY IF EXISTS listing_media_public_update ON storage.objects;
CREATE POLICY listing_media_public_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'listing-media-public'
    AND (
      public.has_staff_role(ARRAY['editor', 'admin']::public.staff_role_key[])
      OR CASE
        WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN public.is_org_member((storage.foldername(name))[1]::uuid, ARRAY['owner', 'manager'])
        ELSE false
      END
    )
  )
  WITH CHECK (
    bucket_id = 'listing-media-public'
    AND (
      public.has_staff_role(ARRAY['editor', 'admin']::public.staff_role_key[])
      OR CASE
        WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN public.is_org_member((storage.foldername(name))[1]::uuid, ARRAY['owner', 'manager'])
        ELSE false
      END
    )
  );

DROP POLICY IF EXISTS listing_media_public_delete ON storage.objects;
CREATE POLICY listing_media_public_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'listing-media-public'
    AND (
      public.has_staff_role(ARRAY['editor', 'admin']::public.staff_role_key[])
      OR CASE
        WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN public.is_org_member((storage.foldername(name))[1]::uuid, ARRAY['owner', 'manager'])
        ELSE false
      END
    )
  );

DROP POLICY IF EXISTS partner_kyb_private_verifier_select ON storage.objects;
CREATE POLICY partner_kyb_private_verifier_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'partner-kyb-private'
    AND public.has_staff_role(ARRAY['verifier', 'admin']::public.staff_role_key[])
  );

DROP POLICY IF EXISTS partner_kyb_private_upload_insert ON storage.objects;
CREATE POLICY partner_kyb_private_upload_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'partner-kyb-private'
    AND (
      public.has_staff_role(ARRAY['verifier', 'admin']::public.staff_role_key[])
      OR CASE
        WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN public.is_org_member((storage.foldername(name))[1]::uuid, ARRAY['owner', 'manager'])
         AND EXISTS (
           SELECT 1
           FROM public.verification_cases vc
           WHERE vc.id = (storage.foldername(name))[2]::uuid
             AND vc.organization_id = (storage.foldername(name))[1]::uuid
         )
        ELSE false
      END
    )
  );

DROP POLICY IF EXISTS partner_kyb_private_admin_delete ON storage.objects;
CREATE POLICY partner_kyb_private_admin_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'partner-kyb-private'
    AND public.has_staff_role(ARRAY['admin']::public.staff_role_key[])
  );

-- -----------------------------------------------------------------------------
-- F4 Part B. Hardened Credit RPCs & DB-Level Assignment Guardrails
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.accept_assignment_and_debit_credits(
  p_assignment_id uuid,
  p_actor_user_id uuid,
  p_idempotency_key text
)
RETURNS public.request_assignments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_assignment public.request_assignments;
  v_req public.service_requests;
  v_org_status text;
  v_is_blocked boolean;
  v_idem public.idempotency_keys;
  v_existing_ledger public.credit_ledger;
  v_next_req_status public.request_status;
BEGIN
  IF p_idempotency_key IS NULL OR char_length(btrim(p_idempotency_key)) NOT BETWEEN 12 AND 128 THEN
    RAISE EXCEPTION 'Invalid idempotency key length (expected 12..128 chars)';
  END IF;

  IF p_actor_user_id IS NULL THEN
    RAISE EXCEPTION 'p_actor_user_id is required';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('accept_assignment:' || p_idempotency_key));

  IF EXISTS (
    SELECT 1
    FROM public.idempotency_keys ik
    WHERE ik.idempotency_key = p_idempotency_key
      AND ik.actor_scope <> 'rpc:accept_assignment'
  ) THEN
    RAISE EXCEPTION 'Idempotency key conflict: key % already used by another operation', p_idempotency_key;
  END IF;

  SELECT * INTO v_idem
  FROM public.idempotency_keys
  WHERE actor_scope = 'rpc:accept_assignment'
    AND http_method = 'POST'
    AND route_path = 'rpc/accept_assignment_and_debit_credits'
    AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_idem.request_hash IS DISTINCT FROM (p_assignment_id::text || ':' || p_actor_user_id::text) THEN
      RAISE EXCEPTION 'Idempotency key conflict: key % already bound to %',
        p_idempotency_key, v_idem.request_hash;
    END IF;
    SELECT * INTO v_assignment FROM public.request_assignments WHERE id = p_assignment_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Assignment % not found during idempotent replay', p_assignment_id;
    END IF;
    SELECT p.is_blocked INTO v_is_blocked
    FROM public.profiles p
    WHERE p.id = p_actor_user_id;
    IF NOT FOUND OR v_is_blocked = true THEN
      RAISE EXCEPTION 'Actor % is blocked or missing profile', p_actor_user_id USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (
      SELECT 1
      FROM public.organization_members om
      WHERE om.organization_id = v_assignment.organization_id
        AND om.user_id = p_actor_user_id
        AND om.status = 'active'
        AND om.member_role IN ('owner', 'manager', 'responder')
    ) THEN
      RAISE EXCEPTION 'Actor % is not an active responder/manager/owner of organization %',
        p_actor_user_id, v_assignment.organization_id
        USING ERRCODE = '42501';
    END IF;
    RETURN v_assignment;
  END IF;

  SELECT * INTO v_existing_ledger
  FROM public.credit_ledger
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing_ledger.entry_reason IS DISTINCT FROM 'lead_acceptance_debit'
       OR v_existing_ledger.request_assignment_id IS DISTINCT FROM p_assignment_id THEN
      RAISE EXCEPTION 'Idempotency key conflict on credit_ledger for assignment %', p_assignment_id;
    END IF;
    SELECT * INTO v_assignment FROM public.request_assignments WHERE id = p_assignment_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Assignment % not found', p_assignment_id;
    END IF;
    SELECT p.is_blocked INTO v_is_blocked
    FROM public.profiles p
    WHERE p.id = p_actor_user_id;
    IF NOT FOUND OR v_is_blocked = true THEN
      RAISE EXCEPTION 'Actor % is blocked or missing profile', p_actor_user_id USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (
      SELECT 1
      FROM public.organization_members om
      WHERE om.organization_id = v_assignment.organization_id
        AND om.user_id = p_actor_user_id
        AND om.status = 'active'
        AND om.member_role IN ('owner', 'manager', 'responder')
    ) THEN
      RAISE EXCEPTION 'Actor % is not an active responder/manager/owner of organization %',
        p_actor_user_id, v_assignment.organization_id
        USING ERRCODE = '42501';
    END IF;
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

  SELECT o.status INTO v_org_status
  FROM public.organizations o
  WHERE o.id = v_assignment.organization_id;

  IF v_org_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'Organization % is not active', v_assignment.organization_id;
  END IF;

  SELECT p.is_blocked INTO v_is_blocked
  FROM public.profiles p
  WHERE p.id = p_actor_user_id;

  IF NOT FOUND OR v_is_blocked = true THEN
    RAISE EXCEPTION 'Actor % is blocked or missing profile', p_actor_user_id USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = v_assignment.organization_id
      AND om.user_id = p_actor_user_id
      AND om.status = 'active'
      AND om.member_role IN ('owner', 'manager', 'responder')
  ) THEN
    RAISE EXCEPTION 'Actor % is not an active responder/manager/owner of organization %',
      p_actor_user_id, v_assignment.organization_id
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req
  FROM public.service_requests
  WHERE id = v_assignment.request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parent service request % not found', v_assignment.request_id;
  END IF;

  IF v_req.status NOT IN ('matched', 'accepted', 'contacted', 'quoted') THEN
    RAISE EXCEPTION 'Request % is in status % and cannot be accepted', v_req.id, v_req.status;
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

  IF v_req.status = 'matched' THEN
    v_next_req_status := 'accepted'::public.request_status;
    UPDATE public.service_requests
    SET status = v_next_req_status,
        updated_at = now()
    WHERE id = v_req.id;

    INSERT INTO public.request_events (request_id, actor_id, from_status, to_status, note)
    VALUES (v_req.id, p_actor_user_id, v_req.status, v_next_req_status, 'Partner accepted assignment');
  ELSE
    INSERT INTO public.request_events (request_id, actor_id, from_status, to_status, note)
    VALUES (v_req.id, p_actor_user_id, v_req.status, v_req.status, 'Additional partner accepted assignment');
  END IF;

  INSERT INTO public.idempotency_keys (
    actor_scope,
    http_method,
    route_path,
    idempotency_key,
    request_hash,
    response_status,
    response_body
  ) VALUES (
    'rpc:accept_assignment',
    'POST',
    'rpc/accept_assignment_and_debit_credits',
    p_idempotency_key,
    p_assignment_id::text || ':' || p_actor_user_id::text,
    200,
    to_jsonb(v_assignment)
  );

  RETURN v_assignment;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_assignment_and_debit_credits(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_assignment_and_debit_credits(uuid, uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.refund_assignment_credits(
  p_assignment_id uuid,
  p_reason text,
  p_actor_user_id uuid,
  p_idempotency_key text
)
RETURNS public.request_assignments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_assignment public.request_assignments;
  v_req public.service_requests;
  v_is_blocked boolean;
  v_idem public.idempotency_keys;
  v_existing_ledger public.credit_ledger;
  v_prior_refund uuid;
BEGIN
  IF p_assignment_id IS NULL THEN
    RAISE EXCEPTION 'Assignment id is required';
  END IF;

  IF p_reason IS NULL OR p_reason NOT IN (
    'unreachable_verified_contact',
    'duplicate_request',
    'spam_or_fraudulent_lead',
    'out_of_declared_scope'
  ) THEN
    RAISE EXCEPTION 'Invalid refund reason: %', p_reason;
  END IF;

  IF p_idempotency_key IS NULL OR char_length(btrim(p_idempotency_key)) NOT BETWEEN 12 AND 128 THEN
    RAISE EXCEPTION 'Invalid idempotency key length (expected 12..128 chars)';
  END IF;

  IF p_actor_user_id IS NOT NULL THEN
    SELECT p.is_blocked INTO v_is_blocked
    FROM public.profiles p
    WHERE p.id = p_actor_user_id;

    IF NOT FOUND OR v_is_blocked = true THEN
      RAISE EXCEPTION 'Actor % is blocked or missing profile', p_actor_user_id
        USING ERRCODE = '42501';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = p_actor_user_id
        AND ur.role_key IN ('sales'::public.staff_role_key, 'admin'::public.staff_role_key)
        AND (ur.expires_at IS NULL OR ur.expires_at > now())
    ) THEN
      RAISE EXCEPTION 'Actor % lacks sales/admin permission for refund', p_actor_user_id
        USING ERRCODE = '42501';
    END IF;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('refund_assignment:' || p_idempotency_key));

  IF EXISTS (
    SELECT 1
    FROM public.idempotency_keys ik
    WHERE ik.idempotency_key = p_idempotency_key
      AND ik.actor_scope <> 'rpc:refund_assignment'
  ) THEN
    RAISE EXCEPTION 'Idempotency key conflict on refund_assignment_credits';
  END IF;

  SELECT * INTO v_idem
  FROM public.idempotency_keys
  WHERE actor_scope = 'rpc:refund_assignment'
    AND http_method = 'POST'
    AND route_path = 'rpc/refund_assignment_credits'
    AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_idem.request_hash IS DISTINCT FROM (p_assignment_id::text || ':' || p_reason) THEN
      RAISE EXCEPTION 'Idempotency key conflict on refund_assignment_credits';
    END IF;
    SELECT * INTO v_assignment FROM public.request_assignments WHERE id = p_assignment_id;
    RETURN v_assignment;
  END IF;

  SELECT * INTO v_existing_ledger
  FROM public.credit_ledger
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing_ledger.entry_reason IS DISTINCT FROM 'invalid_lead_refund'
       OR v_existing_ledger.request_assignment_id IS DISTINCT FROM p_assignment_id THEN
      RAISE EXCEPTION 'Idempotency key conflict on credit_ledger refund';
    END IF;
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

  IF v_assignment.status NOT IN ('accepted', 'contacted', 'quoted') THEN
    RAISE EXCEPTION 'Assignment % cannot be refunded from status %', p_assignment_id, v_assignment.status;
  END IF;

  SELECT id INTO v_prior_refund
  FROM public.credit_ledger
  WHERE request_assignment_id = p_assignment_id
    AND entry_reason = 'invalid_lead_refund'
  LIMIT 1;

  IF v_prior_refund IS NOT NULL THEN
    RAISE EXCEPTION 'Assignment % has already been refunded', p_assignment_id;
  END IF;

  IF v_assignment.credit_cost > 0 THEN
    INSERT INTO public.credit_wallets (organization_id, balance)
    VALUES (v_assignment.organization_id, 0)
    ON CONFLICT (organization_id) DO NOTHING;

    UPDATE public.credit_wallets
    SET balance = balance + v_assignment.credit_cost,
        updated_at = now()
    WHERE organization_id = v_assignment.organization_id;

    INSERT INTO public.credit_ledger (
      organization_id,
      delta,
      entry_reason,
      request_assignment_id,
      idempotency_key,
      external_ref,
      created_by
    ) VALUES (
      v_assignment.organization_id,
      v_assignment.credit_cost,
      'invalid_lead_refund',
      v_assignment.id,
      p_idempotency_key,
      p_reason,
      p_actor_user_id
    );
  END IF;

  UPDATE public.request_assignments
  SET status = 'refunded',
      updated_at = now()
  WHERE id = p_assignment_id
  RETURNING * INTO v_assignment;

  SELECT * INTO v_req
  FROM public.service_requests
  WHERE id = v_assignment.request_id
  FOR UPDATE;

  IF FOUND AND v_req.status NOT IN ('won', 'lost', 'cancelled', 'invalid') THEN
    UPDATE public.service_requests
    SET status = 'invalid'::public.request_status,
        updated_at = now()
    WHERE id = v_req.id;

    INSERT INTO public.request_events (request_id, actor_id, from_status, to_status, note)
    VALUES (v_req.id, p_actor_user_id, v_req.status, 'invalid'::public.request_status, 'Lead invalidated & credits refunded: ' || p_reason);
  END IF;

  INSERT INTO public.audit_logs (
    actor_id,
    actor_role,
    action,
    resource_type,
    resource_id,
    request_id,
    before_redacted,
    after_redacted
  ) VALUES (
    p_actor_user_id,
    CASE WHEN p_actor_user_id IS NULL THEN 'service_role' ELSE 'staff' END,
    'assignment_credits_refunded',
    'request_assignment',
    p_assignment_id::text,
    p_idempotency_key,
    jsonb_build_object('credit_cost', v_assignment.credit_cost),
    jsonb_build_object('status', 'refunded', 'reason', p_reason)
  );

  INSERT INTO public.idempotency_keys (
    actor_scope,
    http_method,
    route_path,
    idempotency_key,
    request_hash,
    response_status,
    response_body
  ) VALUES (
    'rpc:refund_assignment',
    'POST',
    'rpc/refund_assignment_credits',
    p_idempotency_key,
    p_assignment_id::text || ':' || p_reason,
    200,
    to_jsonb(v_assignment)
  );

  RETURN v_assignment;
END;
$$;

REVOKE ALL ON FUNCTION public.refund_assignment_credits(uuid, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_assignment_credits(uuid, text, uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.credit_organization_wallet(
  p_org_id uuid,
  p_delta integer,
  p_reason text,
  p_external_ref text,
  p_actor_id uuid,
  p_idempotency_key text
)
RETURNS public.credit_wallets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_wallet public.credit_wallets;
  v_is_blocked boolean;
  v_idem public.idempotency_keys;
  v_existing_ledger public.credit_ledger;
  v_request_hash text;
BEGIN
  IF p_reason NOT IN ('initial_grant', 'b2b_invoice_topup', 'promo_credit', 'manual_adjustment') THEN
    RAISE EXCEPTION 'Invalid wallet credit reason: %', p_reason;
  END IF;

  IF p_reason = 'manual_adjustment' THEN
    IF p_delta IS NULL OR p_delta = 0 THEN
      RAISE EXCEPTION 'Manual adjustment delta must be non-zero';
    END IF;
  ELSE
    IF p_delta IS NULL OR p_delta <= 0 THEN
      RAISE EXCEPTION 'Credit delta must be positive for reason %', p_reason;
    END IF;
  END IF;

  IF p_idempotency_key IS NULL OR char_length(btrim(p_idempotency_key)) NOT BETWEEN 12 AND 128 THEN
    RAISE EXCEPTION 'Invalid idempotency key length (expected 12..128 chars)';
  END IF;

  IF p_actor_id IS NOT NULL THEN
    SELECT p.is_blocked INTO v_is_blocked
    FROM public.profiles p
    WHERE p.id = p_actor_id;

    IF NOT FOUND OR v_is_blocked = true THEN
      RAISE EXCEPTION 'Actor % is blocked or missing profile', p_actor_id
        USING ERRCODE = '42501';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = p_actor_id
        AND ur.role_key IN ('sales'::public.staff_role_key, 'admin'::public.staff_role_key)
        AND (ur.expires_at IS NULL OR ur.expires_at > now())
    ) THEN
      RAISE EXCEPTION 'Actor % lacks sales/admin permission for wallet credit', p_actor_id
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.organizations WHERE id = p_org_id) THEN
    RAISE EXCEPTION 'Organization % not found', p_org_id;
  END IF;

  v_request_hash := p_org_id::text || ':' || p_delta::text || ':' || p_reason;

  PERFORM pg_advisory_xact_lock(hashtext('credit_wallet:' || p_idempotency_key));

  IF EXISTS (
    SELECT 1
    FROM public.idempotency_keys ik
    WHERE ik.idempotency_key = p_idempotency_key
      AND ik.actor_scope <> 'rpc:credit_wallet'
  ) THEN
    RAISE EXCEPTION 'Idempotency key conflict on credit_organization_wallet';
  END IF;

  SELECT * INTO v_idem
  FROM public.idempotency_keys
  WHERE actor_scope = 'rpc:credit_wallet'
    AND http_method = 'POST'
    AND route_path = 'rpc/credit_organization_wallet'
    AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_idem.request_hash <> v_request_hash THEN
      RAISE EXCEPTION 'Idempotency key conflict on credit_organization_wallet';
    END IF;
    SELECT * INTO v_wallet FROM public.credit_wallets WHERE organization_id = p_org_id;
    RETURN v_wallet;
  END IF;

  SELECT * INTO v_existing_ledger
  FROM public.credit_ledger
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing_ledger.organization_id IS DISTINCT FROM p_org_id
       OR v_existing_ledger.delta IS DISTINCT FROM p_delta
       OR v_existing_ledger.entry_reason IS DISTINCT FROM p_reason THEN
      RAISE EXCEPTION 'Idempotency key conflict on credit_ledger wallet topup';
    END IF;
    SELECT * INTO v_wallet FROM public.credit_wallets WHERE organization_id = p_org_id;
    RETURN v_wallet;
  END IF;

  INSERT INTO public.credit_wallets (organization_id, balance)
  VALUES (p_org_id, 0)
  ON CONFLICT (organization_id) DO NOTHING;

  SELECT * INTO v_wallet
  FROM public.credit_wallets
  WHERE organization_id = p_org_id
  FOR UPDATE;

  IF v_wallet.balance + p_delta < 0 THEN
    RAISE EXCEPTION 'Resulting wallet balance cannot be negative (% + % < 0)', v_wallet.balance, p_delta;
  END IF;

  UPDATE public.credit_wallets
  SET balance = balance + p_delta,
      updated_at = now()
  WHERE organization_id = p_org_id
  RETURNING * INTO v_wallet;

  INSERT INTO public.credit_ledger (
    organization_id,
    delta,
    entry_reason,
    idempotency_key,
    external_ref,
    created_by
  ) VALUES (
    p_org_id,
    p_delta,
    p_reason,
    p_idempotency_key,
    p_external_ref,
    p_actor_id
  );

  INSERT INTO public.audit_logs (
    actor_id,
    actor_role,
    action,
    resource_type,
    resource_id,
    request_id,
    before_redacted,
    after_redacted
  ) VALUES (
    p_actor_id,
    CASE WHEN p_actor_id IS NULL THEN 'service_role' ELSE 'staff' END,
    'organization_wallet_credited',
    'credit_wallet',
    p_org_id::text,
    p_idempotency_key,
    jsonb_build_object('balance', v_wallet.balance - p_delta),
    jsonb_build_object('balance', v_wallet.balance, 'delta', p_delta, 'reason', p_reason)
  );

  INSERT INTO public.idempotency_keys (
    actor_scope,
    http_method,
    route_path,
    idempotency_key,
    request_hash,
    response_status,
    response_body
  ) VALUES (
    'rpc:credit_wallet',
    'POST',
    'rpc/credit_organization_wallet',
    p_idempotency_key,
    v_request_hash,
    200,
    to_jsonb(v_wallet)
  );

  RETURN v_wallet;
END;
$$;

REVOKE ALL ON FUNCTION public.credit_organization_wallet(uuid, integer, text, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_organization_wallet(uuid, integer, text, text, uuid, text) TO service_role;

-- DB-level enforcement on request_assignments:
-- verified contact + versioned consent + max 2 active recipients + active target organization
CREATE OR REPLACE FUNCTION public.enforce_request_assignment_guardrails()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_req public.service_requests;
  v_consent public.request_consents;
  v_org_status text;
  v_active_count integer;
  v_cap integer;
BEGIN
  IF NEW.status IN ('offered', 'accepted', 'contacted', 'quoted', 'won', 'lost')
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status OR OLD.request_id IS DISTINCT FROM NEW.request_id) THEN

    SELECT * INTO v_req
    FROM public.service_requests
    WHERE id = NEW.request_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Service request % not found', NEW.request_id;
    END IF;

    IF v_req.contact_verified_at IS NULL THEN
      RAISE EXCEPTION 'Service request % cannot be distributed before contact verification', NEW.request_id;
    END IF;

    SELECT * INTO v_consent
    FROM public.request_consents
    WHERE request_id = NEW.request_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Service request % cannot be distributed without recorded request_consents', NEW.request_id;
    END IF;

    SELECT status INTO v_org_status
    FROM public.organizations
    WHERE id = NEW.organization_id;

    IF v_org_status IS DISTINCT FROM 'active' THEN
      RAISE EXCEPTION 'Target organization % must be active to receive assignments', NEW.organization_id;
    END IF;

    v_cap := LEAST(COALESCE(v_consent.max_recipients, 2), 2);

    SELECT count(*)::int INTO v_active_count
    FROM public.request_assignments ra
    WHERE ra.request_id = NEW.request_id
      AND ra.id IS DISTINCT FROM NEW.id
      AND ra.status IN ('offered', 'accepted', 'contacted', 'quoted', 'won', 'lost');

    IF v_active_count >= v_cap THEN
      RAISE EXCEPTION 'Service request % has reached the maximum of % active partner recipients', NEW.request_id, v_cap;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_request_assignment_guardrails() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_request_assignments_guardrails ON public.request_assignments;
CREATE TRIGGER trg_request_assignments_guardrails
  BEFORE INSERT OR UPDATE OF status, request_id
  ON public.request_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_request_assignment_guardrails();

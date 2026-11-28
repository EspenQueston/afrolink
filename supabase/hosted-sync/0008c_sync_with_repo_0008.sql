-- Sync hosted project with repo migration 0008 (sections F2, account deletion RPC, F4 part B).
-- Source: supabase/migrations/0008_phase2_security_search_and_rpcs.sql lines 225-329, 526-651, 1049-1767.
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

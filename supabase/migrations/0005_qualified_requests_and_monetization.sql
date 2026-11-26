-- =============================================================================
-- Migration 0005: Demandes Qualifiées, Consentements & Monétisation B2B Immuable
-- =============================================================================

CREATE TABLE public.service_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code text NOT NULL UNIQUE,
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  request_type public.request_type NOT NULL,
  city_code text NOT NULL REFERENCES public.cities(code),
  target_date_start date NOT NULL,
  target_date_end date,
  budget_min_usd numeric(12, 2),
  budget_max_usd numeric(12, 2),
  preferred_language public.app_locale NOT NULL DEFAULT 'fr',
  preferred_channel public.contact_channel NOT NULL DEFAULT 'whatsapp',
  urgency_days smallint NOT NULL DEFAULT 7,
  summary_need text NOT NULL,
  business_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  verified_contact_value_encrypted text,
  contact_verified_at timestamptz,
  status public.request_status NOT NULL DEFAULT 'draft',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_requests FORCE ROW LEVEL SECURITY;

CREATE TRIGGER trg_service_requests_updated_at
  BEFORE UPDATE ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.request_consents (
  request_id uuid PRIMARY KEY REFERENCES public.service_requests(id) ON DELETE CASCADE,
  purpose text NOT NULL DEFAULT 'partner_lead_matching',
  max_recipients smallint NOT NULL CHECK (max_recipients BETWEEN 1 AND 2),
  policy_version text NOT NULL,
  consent_text_hash text NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.request_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_consents FORCE ROW LEVEL SECURITY;

CREATE TABLE public.request_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.service_requests(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  credit_cost integer NOT NULL CHECK (credit_cost >= 0),
  status text NOT NULL DEFAULT 'offered' CHECK (
    status IN ('offered', 'accepted', 'declined', 'expired', 'contacted', 'quoted', 'won', 'lost', 'refunded')
  ),
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (request_id, organization_id)
);
ALTER TABLE public.request_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_assignments FORCE ROW LEVEL SECURITY;

CREATE TABLE public.request_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.service_requests(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id),
  from_status public.request_status,
  to_status public.request_status NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.request_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_events FORCE ROW LEVEL SECURITY;

CREATE TABLE public.plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tier public.partner_tier NOT NULL UNIQUE,
  name text NOT NULL,
  included_monthly_credits integer NOT NULL DEFAULT 0,
  features jsonb NOT NULL DEFAULT '{}'::jsonb,
  catalog_price_usd numeric(10, 2) NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plans FORCE ROW LEVEL SECURITY;

CREATE TABLE public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.plans(id),
  period_start date NOT NULL,
  period_end date NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('trialing', 'active', 'past_due', 'cancelled', 'expired')),
  external_invoice_ref text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions FORCE ROW LEVEL SECURITY;

CREATE TABLE public.credit_wallets (
  organization_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  balance integer NOT NULL DEFAULT 0 CHECK (balance >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.credit_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_wallets FORCE ROW LEVEL SECURITY;

CREATE TABLE public.credit_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  delta integer NOT NULL CHECK (delta <> 0),
  entry_reason text NOT NULL CHECK (
    entry_reason IN ('initial_grant', 'b2b_invoice_topup', 'lead_acceptance_debit', 'invalid_lead_refund', 'promo_credit', 'manual_adjustment')
  ),
  request_assignment_id uuid REFERENCES public.request_assignments(id),
  idempotency_key text NOT NULL UNIQUE,
  external_ref text,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.credit_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_ledger FORCE ROW LEVEL SECURITY;

CREATE TABLE public.campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  budget_usd numeric(10, 2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'active', 'paused', 'completed'))
);
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns FORCE ROW LEVEL SECURITY;

CREATE TABLE public.placements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  listing_id uuid REFERENCES public.listings(id) ON DELETE CASCADE,
  slot_key text NOT NULL CHECK (slot_key IN ('city_spotlight', 'category_top_sponsored', 'guide_partner_banner')),
  target_city_code text REFERENCES public.cities(code),
  max_impressions integer,
  impressions_count integer NOT NULL DEFAULT 0
);
ALTER TABLE public.placements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.placements FORCE ROW LEVEL SECURITY;

-- Transaction atomique : acceptation d'une demande + débit du portefeuille via registre immuable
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

REVOKE ALL ON FUNCTION public.accept_assignment_and_debit_credits(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_assignment_and_debit_credits(uuid, uuid, text) TO service_role;

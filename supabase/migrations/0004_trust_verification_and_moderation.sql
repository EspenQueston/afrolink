-- =============================================================================
-- Migration 0004: Revendications, Vérification Graduée, Signaux & Modération
-- =============================================================================

CREATE TABLE public.claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  claimant_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  representative_role text NOT NULL,
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'in_review', 'approved', 'rejected')),
  evidence_summary text,
  reviewed_by uuid REFERENCES public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claims FORCE ROW LEVEL SECURITY;

CREATE TABLE public.verification_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  listing_id uuid REFERENCES public.listings(id) ON DELETE SET NULL,
  target_trust_level public.trust_level NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'pending_supplement', 'approved', 'rejected', 'expired')),
  risk_tier text NOT NULL DEFAULT 'standard' CHECK (risk_tier IN ('low', 'standard', 'elevated')),
  assigned_verifier_id uuid REFERENCES public.profiles(id),
  expires_at timestamptz,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.verification_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_cases FORCE ROW LEVEL SECURITY;

CREATE TABLE public.verification_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.verification_cases(id) ON DELETE CASCADE,
  verifier_id uuid NOT NULL REFERENCES public.profiles(id),
  check_type text NOT NULL,
  verification_method text NOT NULL,
  result text NOT NULL CHECK (result IN ('passed', 'failed', 'needs_clarification')),
  internal_comment text NOT NULL,
  consulted_document_ids uuid[] NOT NULL DEFAULT ARRAY[]::uuid[],
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.verification_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_checks FORCE ROW LEVEL SECURITY;

CREATE TABLE public.verification_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.verification_cases(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES public.profiles(id),
  private_storage_path text NOT NULL UNIQUE,
  document_type text NOT NULL CHECK (document_type IN ('business_license', 'lease_or_premise_proof', 'corporate_authorization', 'other')),
  mime_type text NOT NULL,
  byte_size integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 15728640),
  antivirus_scan_status text NOT NULL DEFAULT 'pending' CHECK (antivirus_scan_status IN ('pending', 'clean', 'quarantined')),
  retention_until timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.verification_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_documents FORCE ROW LEVEL SECURITY;

CREATE TABLE public.trust_signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  signal_key text NOT NULL CHECK (signal_key IN ('median_first_reply_hours', 'verified_interactions_90d', 'on_site_check_year')),
  source text NOT NULL,
  observation_window text NOT NULL,
  published_value text NOT NULL,
  computed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, signal_key)
);
ALTER TABLE public.trust_signals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trust_signals FORCE ROW LEVEL SECURITY;

CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (entity_type IN ('listing', 'review', 'guide', 'partner')),
  entity_id uuid NOT NULL,
  reporter_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  category text NOT NULL,
  description text NOT NULL,
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports FORCE ROW LEVEL SECURITY;

CREATE TABLE public.moderation_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid REFERENCES public.reports(id) ON DELETE SET NULL,
  moderator_id uuid NOT NULL REFERENCES public.profiles(id),
  target_entity_type text NOT NULL,
  target_entity_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('hide_temporarily', 'restore', 'suspend_listing', 'reject_review', 'dismiss_report')),
  reason text NOT NULL,
  effective_until timestamptz,
  appeal_status text NOT NULL DEFAULT 'none' CHECK (appeal_status IN ('none', 'appealed', 'upheld', 'overturned')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.moderation_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderation_actions FORCE ROW LEVEL SECURITY;

-- =============================================================================
-- Migration 0001: Extensions PostgreSQL/PostGIS & Types Énumérés Métier
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TYPE public.app_locale AS ENUM ('fr', 'en', 'pt', 'zh-CN');
CREATE TYPE public.contact_channel AS ENUM ('whatsapp', 'wechat', 'phone', 'email');

CREATE TYPE public.trust_level AS ENUM (
  'unclaimed',
  'claimed',
  'identity_checked',
  'location_checked',
  'performance_observed',
  'suspended',
  'expired'
);

CREATE TYPE public.listing_status AS ENUM (
  'draft',
  'in_review',
  'published',
  'suspended',
  'archived'
);

CREATE TYPE public.translation_status AS ENUM (
  'draft',
  'in_review',
  'published',
  'outdated'
);

CREATE TYPE public.request_type AS ENUM (
  'sourcing',
  'freight',
  'interpretation',
  'office',
  'accommodation',
  'business_support'
);

CREATE TYPE public.request_status AS ENUM (
  'draft',
  'contact_verified',
  'consented',
  'qualified',
  'matched',
  'accepted',
  'expired',
  'contacted',
  'quoted',
  'won',
  'lost',
  'cancelled',
  'invalid'
);

CREATE TYPE public.staff_role_key AS ENUM (
  'verifier',
  'moderator',
  'sales',
  'editor',
  'admin'
);

CREATE TYPE public.partner_tier AS ENUM (
  'starter',
  'verified',
  'growth',
  'business'
);

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

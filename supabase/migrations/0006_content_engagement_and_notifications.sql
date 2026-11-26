-- =============================================================================
-- Migration 0006: Guides Éditoriaux, Favoris, Sourcing Trips, Avis & Notifications
-- =============================================================================

CREATE TABLE public.guides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  city_code text REFERENCES public.cities(code),
  author_id uuid REFERENCES public.profiles(id),
  reviewer_id uuid REFERENCES public.profiles(id),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'scheduled', 'published', 'archived')),
  is_sponsored boolean NOT NULL DEFAULT false,
  version integer NOT NULL DEFAULT 1,
  last_checked_at timestamptz,
  expires_at timestamptz,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.guides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guides FORCE ROW LEVEL SECURITY;

CREATE TABLE public.guide_translations (
  guide_id uuid NOT NULL REFERENCES public.guides(id) ON DELETE CASCADE,
  locale public.app_locale NOT NULL,
  title text NOT NULL,
  excerpt text NOT NULL,
  body_mdx text NOT NULL,
  seo_title text,
  seo_description text,
  related_listing_ids uuid[] NOT NULL DEFAULT ARRAY[]::uuid[],
  translation_status public.translation_status NOT NULL DEFAULT 'draft',
  PRIMARY KEY (guide_id, locale)
);
ALTER TABLE public.guide_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guide_translations FORCE ROW LEVEL SECURITY;

CREATE TABLE public.favorites (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  collection_name text NOT NULL DEFAULT 'default',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, listing_id)
);
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites FORCE ROW LEVEL SECURITY;

CREATE TABLE public.trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  start_date date,
  end_date date,
  share_token text UNIQUE,
  is_public_readonly boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips FORCE ROW LEVEL SECURITY;

CREATE TABLE public.trip_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  private_note text
);
ALTER TABLE public.trip_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_items FORCE ROW LEVEL SECURITY;

CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  traceable_interaction_type text NOT NULL CHECK (
    traceable_interaction_type IN ('accepted_request_assignment', 'logged_contact_event', 'partner_qr_scan')
  ),
  traceable_interaction_id uuid NOT NULL,
  overall_rating smallint CHECK (overall_rating BETWEEN 1 AND 5),
  criteria_ratings jsonb NOT NULL DEFAULT '{}'::jsonb,
  comment text NOT NULL,
  partner_reply text,
  partner_replied_at timestamptz,
  status text NOT NULL DEFAULT 'pending_moderation' CHECK (
    status IN ('pending_moderation', 'published', 'hidden_moderation', 'rejected')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (author_user_id, traceable_interaction_type, traceable_interaction_id)
);
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews FORCE ROW LEVEL SECURITY;

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  notification_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications FORCE ROW LEVEL SECURITY;

CREATE TABLE public.device_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
  push_token text NOT NULL UNIQUE,
  last_active_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_tokens FORCE ROW LEVEL SECURITY;

-- =============================================================================
-- Migration 0003: Catalogue Multilingue, Villes/Districts, PostGIS & Recherche
-- =============================================================================

CREATE TABLE public.cities (
  code text PRIMARY KEY CHECK (code IN ('guangzhou', 'foshan')),
  name_fr text NOT NULL,
  name_en text NOT NULL,
  name_zh text NOT NULL,
  center_location extensions.geography(Point, 4326) NOT NULL,
  is_active boolean NOT NULL DEFAULT true
);
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cities FORCE ROW LEVEL SECURITY;

CREATE TABLE public.districts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_code text NOT NULL REFERENCES public.cities(code) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  name_fr text NOT NULL,
  name_en text NOT NULL,
  name_zh text NOT NULL,
  center_location extensions.geography(Point, 4326)
);
ALTER TABLE public.districts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.districts FORCE ROW LEVEL SECURITY;

CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  slug text NOT NULL UNIQUE,
  icon_key text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  attribute_schema jsonb NOT NULL DEFAULT '{}'::jsonb
);
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories FORCE ROW LEVEL SECURITY;

CREATE TABLE public.category_translations (
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  locale public.app_locale NOT NULL,
  name text NOT NULL,
  description text,
  PRIMARY KEY (category_id, locale)
);
ALTER TABLE public.category_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.category_translations FORCE ROW LEVEL SECURITY;

CREATE TABLE public.listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  primary_category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  slug text NOT NULL UNIQUE,
  official_name text NOT NULL,
  common_name text,
  status public.listing_status NOT NULL DEFAULT 'draft',
  trust_status public.trust_level NOT NULL DEFAULT 'unclaimed',
  city_code text NOT NULL REFERENCES public.cities(code) ON DELETE RESTRICT,
  district_id uuid NOT NULL REFERENCES public.districts(id) ON DELETE RESTRICT,
  address_zh text NOT NULL,
  nearest_metro_or_landmark text,
  location extensions.geography(Point, 4326) NOT NULL,
  gcj02_lat numeric(9, 6),
  gcj02_lng numeric(9, 6),
  spoken_languages public.app_locale[] NOT NULL DEFAULT ARRAY['en']::public.app_locale[],
  price_band smallint CHECK (price_band BETWEEN 1 AND 4),
  last_checked_at timestamptz,
  verification_expires_at timestamptz,
  search_vector tsvector,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings FORCE ROW LEVEL SECURITY;

CREATE INDEX idx_listings_location_gist ON public.listings USING GIST (location);
CREATE INDEX idx_listings_search_gin ON public.listings USING GIN (search_vector);
CREATE INDEX idx_listings_languages_gin ON public.listings USING GIN (spoken_languages);
CREATE INDEX idx_listings_published_catalog
  ON public.listings (city_code, primary_category_id, district_id)
  WHERE status = 'published';

CREATE TRIGGER trg_listings_updated_at
  BEFORE UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.listing_translations (
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  locale public.app_locale NOT NULL,
  title text NOT NULL,
  summary text NOT NULL,
  description text NOT NULL,
  address_translated text NOT NULL,
  services_tags text[] NOT NULL DEFAULT ARRAY[]::text[],
  seo_title text,
  seo_description text,
  translation_status public.translation_status NOT NULL DEFAULT 'draft',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (listing_id, locale)
);
ALTER TABLE public.listing_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_translations FORCE ROW LEVEL SECURITY;

CREATE TABLE public.listing_aliases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  alias text NOT NULL,
  transliteration text,
  locale public.app_locale
);
ALTER TABLE public.listing_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_aliases FORCE ROW LEVEL SECURITY;
CREATE INDEX idx_listing_aliases_trgm ON public.listing_aliases USING GIN (alias extensions.gin_trgm_ops);

CREATE TABLE public.listing_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  channel public.contact_channel NOT NULL,
  contact_value text NOT NULL,
  is_public boolean NOT NULL DEFAULT true,
  is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.listing_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_contacts FORCE ROW LEVEL SECURITY;

CREATE TABLE public.listing_hours (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  opens_at time,
  closes_at time,
  is_closed boolean NOT NULL DEFAULT false,
  exception_note text
);
ALTER TABLE public.listing_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_hours FORCE ROW LEVEL SECURITY;

CREATE TABLE public.listing_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  media_type text NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'floorplan')),
  sort_order integer NOT NULL DEFAULT 0,
  license_type text NOT NULL,
  credit_text text,
  moderation_status text NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.listing_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_media FORCE ROW LEVEL SECURITY;

CREATE TABLE public.listing_attributes (
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  attribute_key text NOT NULL,
  attribute_value jsonb NOT NULL,
  PRIMARY KEY (listing_id, attribute_key)
);
ALTER TABLE public.listing_attributes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_attributes FORCE ROW LEVEL SECURITY;

CREATE TABLE public.listing_relations (
  source_listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  target_listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  relation_type text NOT NULL CHECK (relation_type IN ('parent_market', 'nearby_hub', 'branch', 'associated_service')),
  PRIMARY KEY (source_listing_id, target_listing_id, relation_type)
);
ALTER TABLE public.listing_relations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_relations FORCE ROW LEVEL SECURITY;

CREATE TABLE public.listing_metrics_daily (
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  metric_date date NOT NULL,
  views_count integer NOT NULL DEFAULT 0,
  contact_clicks_count integer NOT NULL DEFAULT 0,
  favorites_count integer NOT NULL DEFAULT 0,
  requests_matched_count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (listing_id, metric_date)
);
ALTER TABLE public.listing_metrics_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_metrics_daily FORCE ROW LEVEL SECURITY;

-- =============================================================================
-- AfroLink: AdRank B2B Sponsored Campaigns & Telemetry
-- =============================================================================
-- Adds eCPM bid, spend pacing, click telemetry, category targeting, and
-- 24h viewer frequency capping while preserving strict KYB trust isolation.
-- =============================================================================

ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS bid_cpc_usd NUMERIC(8,2) NOT NULL DEFAULT 0.35 CHECK (bid_cpc_usd >= 0.05),
  ADD COLUMN IF NOT EXISTS spent_usd NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (spent_usd >= 0),
  ADD COLUMN IF NOT EXISTS clicks_count INT NOT NULL DEFAULT 0 CHECK (clicks_count >= 0),
  ADD COLUMN IF NOT EXISTS daily_frequency_cap INT NOT NULL DEFAULT 3 CHECK (daily_frequency_cap BETWEEN 1 AND 20),
  ADD COLUMN IF NOT EXISTS target_category_key TEXT;

CREATE TABLE IF NOT EXISTS public.ad_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('impression', 'click')),
  viewer_key TEXT NOT NULL,
  clearing_cpc_usd NUMERIC(8,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ad_events_campaign_viewer
  ON public.ad_events (campaign_id, viewer_key, created_at DESC);

ALTER TABLE public.ad_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_events FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ad_events_staff_select ON public.ad_events;
CREATE POLICY ad_events_staff_select
  ON public.ad_events
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.role_key IN ('admin', 'sales')
        AND (ur.expires_at IS NULL OR ur.expires_at > now())
    )
  );

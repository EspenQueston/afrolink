-- =============================================================================
-- Migration 0010: Make sponsored placements of active campaigns visible to visitors
-- =============================================================================
-- Problem (introduced in 0007):
--   placements_public_active_read checks `EXISTS (SELECT 1 FROM public.campaigns ...)`,
--   but campaigns are readable only by members of the sponsoring organization
--   (campaigns_org_read). For `anon` and ordinary `authenticated` users the subquery
--   always returns nothing, so no placement is ever visible and the mandatory
--   "Sponsorisé" label (cahier des charges §5.10) can never be shown from the database.
--   Found by the postgres/memory contract tests (packages/database/src/postgres).
--
-- Fix:
--   The policy asks a SECURITY DEFINER helper whether the campaign is active, the same
--   pattern as has_staff_role / is_org_member / is_request_requester. The helper only
--   answers true/false for one campaign id; budgets and other campaign data stay private.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.is_campaign_active(p_campaign_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.campaigns c
    WHERE c.id = p_campaign_id
      AND c.status = 'active'
  );
$$;

REVOKE ALL ON FUNCTION public.is_campaign_active(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_campaign_active(uuid) TO anon, authenticated, service_role;

DROP POLICY IF EXISTS placements_public_active_read ON public.placements;
CREATE POLICY placements_public_active_read ON public.placements
  FOR SELECT TO anon, authenticated
  USING (public.is_campaign_active(campaign_id));

-- =============================================================================
-- Migration 0009: Fix infinite RLS recursion between service_requests and
--                 request_assignments
-- =============================================================================
-- Problem (introduced in 0007):
--   * service_requests_requester_or_accepted_partner_read reads request_assignments
--   * request_assignments_partner_or_requester_read reads service_requests
--   PostgreSQL expands both policies into each other and aborts with
--   "infinite recursion detected in policy for relation service_requests",
--   so every authenticated SELECT on service_requests fails (requester,
--   partner and staff alike). Found by running supabase/tests/rls_authorization.test.sql
--   against a live Postgres.
--
-- Fix:
--   The requester check on request_assignments goes through a SECURITY DEFINER
--   helper (same pattern as has_staff_role / is_org_member). The helper reads
--   service_requests without re-applying its RLS policy, which breaks the cycle.
--   The access semantics are unchanged.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.is_request_requester(target_request_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.service_requests sr
    WHERE sr.id = target_request_id
      AND sr.requester_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_request_requester(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_request_requester(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS request_assignments_partner_or_requester_read ON public.request_assignments;
CREATE POLICY request_assignments_partner_or_requester_read ON public.request_assignments
  FOR SELECT TO authenticated
  USING (
    public.is_org_member(organization_id)
    OR public.is_request_requester(request_id)
    OR public.has_staff_role(ARRAY['sales', 'admin']::public.staff_role_key[])
  );

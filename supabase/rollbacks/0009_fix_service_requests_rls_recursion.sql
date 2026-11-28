-- Down script for migration 0009.
-- Restores the exact 0007/0008 policy on request_assignments and removes the helper.
-- WARNING: this brings back the RLS recursion bug on service_requests that 0009 fixes.
-- Use only to return to the 0008 schema state (for example a release rollback).

DROP POLICY IF EXISTS request_assignments_partner_or_requester_read ON public.request_assignments;
CREATE POLICY request_assignments_partner_or_requester_read ON public.request_assignments
  FOR SELECT TO authenticated
  USING (
    public.is_org_member(organization_id)
    OR EXISTS (
      SELECT 1 FROM public.service_requests sr
      WHERE sr.id = request_assignments.request_id AND sr.requester_id = auth.uid()
    )
    OR public.has_staff_role(ARRAY['sales', 'admin']::public.staff_role_key[])
  );

DROP FUNCTION IF EXISTS public.is_request_requester(uuid);

-- Down script for migration 0010.
-- Restores the 0007 placements policy and removes the helper.
-- WARNING: visitors then no longer see sponsored placements (the bug 0010 fixes).

DROP POLICY IF EXISTS placements_public_active_read ON public.placements;
CREATE POLICY placements_public_active_read ON public.placements
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = placements.campaign_id AND c.status = 'active'
    )
  );

DROP FUNCTION IF EXISTS public.is_campaign_active(uuid);

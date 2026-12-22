-- =============================================================================
-- AfroLink: Tracked Device Sessions & Instant Revocation Registry
-- =============================================================================
-- Enables:
-- 1. Connected devices list in /account (Web/PWA & Mobile)
-- 2. Per-device session revocation (DELETE /api/v1/auth/sessions/[sid])
-- 3. Immediate ban / global sign-out enforcement across all servers
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_type TEXT NOT NULL CHECK (client_type IN ('web', 'pwa', 'mobile', 'admin')),
  device_label TEXT NOT NULL,
  ip_hint TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_active
  ON public.user_sessions (user_id, last_seen_at DESC)
  WHERE revoked_at IS NULL;

ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_sessions FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_sessions_owner_select ON public.user_sessions;
CREATE POLICY user_sessions_owner_select
  ON public.user_sessions
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS user_sessions_owner_update ON public.user_sessions;
CREATE POLICY user_sessions_owner_update
  ON public.user_sessions
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS user_sessions_owner_delete ON public.user_sessions;
CREATE POLICY user_sessions_owner_delete
  ON public.user_sessions
  FOR DELETE
  USING (auth.uid() = user_id);

-- =============================================================================
-- Migration 0011: Supabase Auth hardening + mandatory phone number
-- -----------------------------------------------------------------------------
-- 1. Staff privileges require a second factor at the database level:
--    has_staff_role() is true only when the JWT carries aal = 'aal2'.
--    (Before, only the application checked MFA.)
-- 2. profiles.phone_e164: phone in E.164, restricted to China (+86) and the
--    54 African countries. Copied from auth sign-up metadata by handle_new_user().
-- =============================================================================

-- Allowed dialling codes: China + the 54 African UN member states.
CREATE OR REPLACE FUNCTION public.is_allowed_phone_e164(p_phone text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT p_phone ~ ('^\+(86|20|27|211|212|213|216|218|22[0-9]|23[0-9]|24[0-5]|24[89]|25[0-8]|26[0-9]|291)[0-9]{6,12}$')
     AND p_phone !~ '^\+262';  -- +262 is Réunion/Mayotte (French territories), not a sovereign African state
$$;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone_e164 text,
  ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_phone_e164_allowed;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_phone_e164_allowed
  CHECK (phone_e164 IS NULL OR public.is_allowed_phone_e164(phone_e164));

-- Staff role check now also requires MFA (aal2) in the caller's JWT.
CREATE OR REPLACE FUNCTION public.has_staff_role(allowed_roles public.staff_role_key[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal', 'aal1') = 'aal2'
     AND EXISTS (
       SELECT 1
       FROM public.user_roles ur
       WHERE ur.user_id = auth.uid()
         AND ur.role_key = ANY(allowed_roles)
         AND (ur.expires_at IS NULL OR ur.expires_at > now())
     );
$$;

-- New auth user -> profile, now with the phone number from sign-up metadata.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_display_name text;
  v_raw_locale text;
  v_locale public.app_locale;
  v_phone text;
BEGIN
  v_display_name := NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'display_name', '')), '');
  IF v_display_name IS NULL THEN
    v_display_name := COALESCE(NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''), '');
  END IF;

  v_raw_locale := COALESCE(NEW.raw_user_meta_data->>'preferred_locale', 'fr');
  IF v_raw_locale IN ('fr', 'en', 'pt', 'zh-CN') THEN
    v_locale := v_raw_locale::public.app_locale;
  ELSE
    v_locale := 'fr'::public.app_locale;
  END IF;

  v_phone := NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'phone_e164', '')), '');
  IF v_phone IS NOT NULL AND NOT public.is_allowed_phone_e164(v_phone) THEN
    v_phone := NULL;  -- never block account creation; the API validates before sign-up
  END IF;

  INSERT INTO public.profiles (id, display_name, preferred_locale, phone_e164)
  VALUES (NEW.id, v_display_name, v_locale, v_phone)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

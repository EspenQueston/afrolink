-- Down script for migration 0011.
-- Restores has_staff_role() / handle_new_user() as in 0007 / 0008 and drops the phone columns.
-- WARNING: staff privileges no longer require aal2 at the database level, and stored phone numbers are lost.

CREATE OR REPLACE FUNCTION public.has_staff_role(allowed_roles public.staff_role_key[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND ur.role_key = ANY(allowed_roles)
      AND (ur.expires_at IS NULL OR ur.expires_at > now())
  );
$$;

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

  INSERT INTO public.profiles (id, display_name, preferred_locale)
  VALUES (NEW.id, v_display_name, v_locale)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_phone_e164_allowed;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS phone_verified_at;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS phone_e164;
DROP FUNCTION IF EXISTS public.is_allowed_phone_e164(text);

-- =============================================================================
-- Migration 0011: Last-Admin Protection Guardrail (Back-Office Security)
-- =============================================================================
-- Prevents revoking, expiring, or blocking the last active administrator so the
-- back-office can never accidentally lock itself out (OWASP / NIST break-glass).

CREATE OR REPLACE FUNCTION public.prevent_last_admin_role_removal()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_is_removing_admin boolean := false;
  v_remaining_admins integer := 0;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_is_removing_admin := (OLD.role_key = 'admin'::public.staff_role_key);
  ELSIF TG_OP = 'UPDATE' THEN
    v_is_removing_admin := (
      OLD.role_key = 'admin'::public.staff_role_key
      AND (
        NEW.role_key <> 'admin'::public.staff_role_key
        OR (NEW.expires_at IS NOT NULL AND NEW.expires_at <= now())
      )
    );
  END IF;

  IF NOT v_is_removing_admin THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT count(*) INTO v_remaining_admins
  FROM public.user_roles ur
  JOIN public.profiles p ON p.id = ur.user_id
  WHERE ur.role_key = 'admin'::public.staff_role_key
    AND ur.user_id <> OLD.user_id
    AND (ur.expires_at IS NULL OR ur.expires_at > now())
    AND p.is_blocked = false
    AND p.deletion_requested_at IS NULL;

  IF v_remaining_admins = 0 THEN
    RAISE EXCEPTION 'LAST_ADMIN_PROTECTED: Cannot revoke or expire the last active administrator.'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_last_admin_profile_block()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_is_target_admin boolean := false;
  v_remaining_admins integer := 0;
BEGIN
  IF NOT (
    (NEW.is_blocked = true AND OLD.is_blocked = false)
    OR (NEW.deletion_requested_at IS NOT NULL AND OLD.deletion_requested_at IS NULL)
  ) THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = NEW.id
      AND ur.role_key = 'admin'::public.staff_role_key
      AND (ur.expires_at IS NULL OR ur.expires_at > now())
  ) INTO v_is_target_admin;

  IF NOT v_is_target_admin THEN
    RETURN NEW;
  END IF;

  SELECT count(*) INTO v_remaining_admins
  FROM public.user_roles ur
  JOIN public.profiles p ON p.id = ur.user_id
  WHERE ur.role_key = 'admin'::public.staff_role_key
    AND ur.user_id <> NEW.id
    AND (ur.expires_at IS NULL OR ur.expires_at > now())
    AND p.is_blocked = false
    AND p.deletion_requested_at IS NULL;

  IF v_remaining_admins = 0 THEN
    RAISE EXCEPTION 'LAST_ADMIN_PROTECTED: Cannot block or delete the last active administrator.'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_prevent_last_admin_role_removal'
      AND tgrelid = 'public.user_roles'::regclass
  ) THEN
    CREATE TRIGGER trg_prevent_last_admin_role_removal
      BEFORE DELETE OR UPDATE ON public.user_roles
      FOR EACH ROW
      EXECUTE FUNCTION public.prevent_last_admin_role_removal();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_prevent_last_admin_profile_block'
      AND tgrelid = 'public.profiles'::regclass
  ) THEN
    CREATE TRIGGER trg_prevent_last_admin_profile_block
      BEFORE UPDATE OF is_blocked, deletion_requested_at ON public.profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.prevent_last_admin_profile_block();
  END IF;
END
$$;

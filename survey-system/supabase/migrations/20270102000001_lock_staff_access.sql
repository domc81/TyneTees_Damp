-- Security fixes, owner's written go 2 January 2027 (blueprint D64).
--
-- Fault 2: any member of staff could change their own role to admin, because
--          the rule on user_profiles let a person change every column of
--          their own row.
-- Fault 3: switching a person off only signed them out of the screens. Their
--          sign-in still worked on the data, and is_admin(),
--          is_office_or_admin() and get_user_role() ignored is_active.
-- Fault 1 (in part): an account with no staff profile counted as "signed in"
--          and could read and change most tables. Sign-up itself is closed in
--          the sign-in service's settings (docs/DEPLOYMENT.md), not here.
--
-- What this does:
--   1. is_active_staff(): true only for a signed-in person with an active
--      staff profile.
--   2. The three role helpers now require an active profile.
--   3. A restrictive rule on every public table and on the file stores: the
--      signed-in role gets nothing unless is_active_staff(). Existing rules
--      still decide what an active member of staff may do; this only removes
--      everyone else. The service role is not affected.
--   4. A trigger on user_profiles: a person who is not an active admin can
--      change only their own display name, phone and must_change_password.
--
-- A NEW TABLE NEEDS THE SAME RESTRICTIVE RULE. Copy the statement in step 3.

-- 1 ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE user_id = auth.uid() AND is_active = true
  );
$$;

-- 2 ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE user_id = auth.uid() AND role = 'admin' AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_office_or_admin()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE user_id = auth.uid() AND role IN ('admin', 'office') AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS user_role
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT role FROM public.user_profiles
  WHERE user_id = auth.uid() AND is_active = true
  LIMIT 1;
$$;

-- The three admin rules on user_profiles tested the role inline and ignored
-- is_active; "Admins can update any profile" was also granted to every role.
DROP POLICY IF EXISTS "Admins can update any profile" ON public.user_profiles;
CREATE POLICY "Admins can update any profile" ON public.user_profiles
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can insert profiles" ON public.user_profiles;
CREATE POLICY "Admins can insert profiles" ON public.user_profiles
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete profiles" ON public.user_profiles;
CREATE POLICY "Admins can delete profiles" ON public.user_profiles
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- 3 ---------------------------------------------------------------------------
DO $$
DECLARE t record;
BEGIN
  FOR t IN
    SELECT c.relname
    FROM pg_class c
    WHERE c.relnamespace = 'public'::regnamespace
      AND c.relkind = 'r'
      AND c.relname <> 'user_profiles'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Active staff only" ON public.%I', t.relname);
    EXECUTE format(
      'CREATE POLICY "Active staff only" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated '
      'USING ((SELECT public.is_active_staff())) WITH CHECK ((SELECT public.is_active_staff()))',
      t.relname);
  END LOOP;
END $$;

-- user_profiles: a person may always read their own row (the sign-in screen
-- uses it to say "your account has been deactivated"); everything else needs
-- an active profile.
DROP POLICY IF EXISTS "Active staff only: read" ON public.user_profiles;
CREATE POLICY "Active staff only: read" ON public.user_profiles
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT public.is_active_staff()) OR user_id = auth.uid());

DROP POLICY IF EXISTS "Active staff only: add" ON public.user_profiles;
CREATE POLICY "Active staff only: add" ON public.user_profiles
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_active_staff()));

DROP POLICY IF EXISTS "Active staff only: change" ON public.user_profiles;
CREATE POLICY "Active staff only: change" ON public.user_profiles
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT public.is_active_staff())) WITH CHECK ((SELECT public.is_active_staff()));

DROP POLICY IF EXISTS "Active staff only: delete" ON public.user_profiles;
CREATE POLICY "Active staff only: delete" ON public.user_profiles
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING ((SELECT public.is_active_staff()));

-- File stores (survey-photos, company-assets): same rule for the signed-in role.
DROP POLICY IF EXISTS "Active staff only" ON storage.objects;
CREATE POLICY "Active staff only" ON storage.objects
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.is_active_staff())) WITH CHECK ((SELECT public.is_active_staff()));

-- 4 ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_user_profile_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  -- The service role, migrations and the database owner are not limited.
  IF coalesce(auth.role(), '') NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;
  IF public.is_admin() THEN
    RETURN NEW;
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.role IS DISTINCT FROM OLD.role
     OR NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.is_surveyor IS DISTINCT FROM OLD.is_surveyor
     OR NEW.email IS DISTINCT FROM OLD.email
     OR NEW.qualifications IS DISTINCT FROM OLD.qualifications
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Only an admin can change this part of a staff profile'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_user_profile_columns ON public.user_profiles;
CREATE TRIGGER protect_user_profile_columns
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_user_profile_columns();

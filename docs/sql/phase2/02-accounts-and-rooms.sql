-- Phase 2, package 2: staff accounts, roles, rooms, sending lessons to tutors.
-- Safe to run more than once. Run it BEFORE package 2's code is pushed, then
-- run 02b-first-admins.sql to create the three admins.
--
-- Nothing here locks the existing tables yet (that is package 4), so the room,
-- the touch screens and the remote keep working exactly as now.
--
-- What it adds:
--   profiles            one row per staff account (name, active, must change password)
--   user_roles          'admin' or 'staff'. No role means no access, so an account
--                       made any other way (self sign-up) can do nothing.
--   rooms               the rooms lessons run in
--   lesson_assignments  which lessons have been sent to which tutor
--   sessions.owner_id   who ran a session
--   sessions.room_id    where it ran
--   create_session()    the one way the app now starts a session
--
-- To undo: 02-accounts-and-rooms-rollback.sql

-- ── Helpers ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('admin', 'staff')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

-- Staff means "may run lessons": staff and admins both.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT public.has_role(auth.uid(), 'admin'); $$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'); $$;

REVOKE ALL ON FUNCTION public.has_role(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_staff() TO anon, authenticated;

-- ── Profiles ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  display_name text,
  active boolean NOT NULL DEFAULT true,
  must_change_password boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX IF NOT EXISTS profiles_email_key ON public.profiles (lower(email));

DROP POLICY IF EXISTS "read own profile or admin" ON public.profiles;
CREATE POLICY "read own profile or admin" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_admin());
-- Admins may rename people. Nobody can change their own active or
-- must_change_password flags directly; those go through functions below.
DROP POLICY IF EXISTS "admins update profiles" ON public.profiles;
CREATE POLICY "admins update profiles" ON public.profiles FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "read own roles or admin" ON public.user_roles;
CREATE POLICY "read own roles or admin" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "admins manage roles" ON public.user_roles;
CREATE POLICY "admins manage roles" ON public.user_roles FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- The signed-in person's account. Makes their profile row if it is missing
-- (for example an account made outside the app), so later Microsoft sign-in
-- needs no trigger on auth.users.
CREATE OR REPLACE FUNCTION public.my_account()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_id uuid := auth.uid();
  v_email text;
  v_profile public.profiles;
BEGIN
  IF v_id IS NULL THEN RETURN NULL; END IF;
  SELECT email INTO v_email FROM auth.users WHERE id = v_id;
  INSERT INTO public.profiles (id, email) VALUES (v_id, lower(coalesce(v_email, '')))
  ON CONFLICT (id) DO NOTHING;
  SELECT * INTO v_profile FROM public.profiles WHERE id = v_id;
  RETURN jsonb_build_object(
    'id', v_id,
    'email', v_profile.email,
    'display_name', v_profile.display_name,
    'active', v_profile.active,
    'must_change_password', v_profile.must_change_password,
    'roles', coalesce((SELECT jsonb_agg(role ORDER BY role) FROM public.user_roles WHERE user_id = v_id), '[]'::jsonb)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_account() TO authenticated;

-- Called by the app straight after the person has set their own password.
CREATE OR REPLACE FUNCTION public.password_changed()
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$ UPDATE public.profiles SET must_change_password = false WHERE id = auth.uid(); $$;
REVOKE ALL ON FUNCTION public.password_changed() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.password_changed() TO authenticated;

-- ── Rooms ──────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'immersive' CHECK (kind IN ('immersive', 'tablet')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX IF NOT EXISTS rooms_name_key ON public.rooms (lower(name));

DROP POLICY IF EXISTS "staff read rooms" ON public.rooms;
CREATE POLICY "staff read rooms" ON public.rooms FOR SELECT TO authenticated USING (public.is_staff());
DROP POLICY IF EXISTS "admins manage rooms" ON public.rooms;
CREATE POLICY "admins manage rooms" ON public.rooms FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ── Sending lessons to tutors ──────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.lesson_assignments (
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (lesson_id, user_id)
);
ALTER TABLE public.lesson_assignments ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS lesson_assignments_user ON public.lesson_assignments (user_id);

DROP POLICY IF EXISTS "read own assignments or admin" ON public.lesson_assignments;
CREATE POLICY "read own assignments or admin" ON public.lesson_assignments FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "admins manage assignments" ON public.lesson_assignments;
CREATE POLICY "admins manage assignments" ON public.lesson_assignments FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ── Who ran a session, and where ───────────────────────────────────────────

ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS room_id uuid REFERENCES public.rooms(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_sessions_owner ON public.sessions (owner_id, created_at DESC);
-- Package 1 adds kind; repeated here so this script works even if 01 was skipped.
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'live';

-- May the signed-in person run this lesson? Admins any; staff only lessons sent to them.
CREATE OR REPLACE FUNCTION public.can_run_lesson(p_lesson_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_admin()
      OR (public.is_staff() AND EXISTS (
            SELECT 1 FROM public.lesson_assignments a
             WHERE a.lesson_id = p_lesson_id AND a.user_id = auth.uid()));
$$;
REVOKE ALL ON FUNCTION public.can_run_lesson(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_run_lesson(uuid) TO authenticated;

-- A 6-character screen code, same letters as src/lib/codes.ts (no 0/O, 1/I).
CREATE OR REPLACE FUNCTION public.new_screen_code()
RETURNS text
LANGUAGE plpgsql VOLATILE SET search_path = public
AS $$
DECLARE
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := extensions.gen_random_bytes(6);
  v_code text := '';
BEGIN
  FOR i IN 0..5 LOOP
    v_code := v_code || substr(alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
  END LOOP;
  RETURN v_code;
END;
$$;

-- The one way the app starts a session. Checks the caller may run the lesson,
-- records who and where, and makes unique screen codes.
CREATE OR REPLACE FUNCTION public.create_session(
  p_lesson_id uuid,
  p_kind text DEFAULT 'live',
  p_room_id uuid DEFAULT NULL
)
RETURNS TABLE (id uuid, screen1_code text, screen2_code text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_s1 text;
  v_s2 text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to start a lesson.' USING ERRCODE = '42501';
  END IF;
  IF p_kind NOT IN ('live', 'preview', 'test') THEN
    RAISE EXCEPTION 'Unknown session kind %', p_kind;
  END IF;
  IF p_kind = 'test' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can use Test Mode.' USING ERRCODE = '42501';
  END IF;
  IF NOT public.can_run_lesson(p_lesson_id) THEN
    RAISE EXCEPTION 'This lesson has not been sent to you.' USING ERRCODE = '42501';
  END IF;

  FOR attempt IN 1..10 LOOP
    BEGIN
      v_s1 := public.new_screen_code();
      v_s2 := public.new_screen_code();
      INSERT INTO public.sessions (lesson_id, host_code, screen1_code, screen2_code, status, state, owner_id, room_id, kind)
      VALUES (p_lesson_id, public.new_screen_code(), v_s1, v_s2, 'waiting', '{}'::jsonb, auth.uid(), p_room_id, p_kind)
      RETURNING sessions.id INTO v_id;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF attempt = 10 THEN RAISE; END IF;
    END;
  END LOOP;

  RETURN QUERY SELECT v_id, v_s1, v_s2;
END;
$$;
REVOKE ALL ON FUNCTION public.create_session(uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_session(uuid, text, uuid) TO authenticated;

-- Check after running:
--   select public.is_staff();            -- false in the SQL editor, that is fine
--   select count(*) from public.rooms;   -- 0 until rooms are added on the admin page

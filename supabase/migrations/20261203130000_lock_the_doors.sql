-- Phase 2, package 4, part A: new pieces the locked app needs. Additive only.
-- Run it BEFORE package 4's code is pushed. Nothing is locked yet.
--
--   screen_connect()     touch screens say "connected" through this, so they no
--                        longer need to be allowed to change session rows.
--   can_drive_session()  true for the tutor who started a session, or an admin.
--   session-uploads      new bucket for whiteboard drawings: 1 MB JPEGs, only
--                        into the folder of a running session; deleted by
--                        housekeeping with the session's other answers.
--
-- Then push, check a lesson runs, and run 04b-lock-the-doors.sql.

-- ── Touch screens: connect without being able to change anything else ──────

CREATE OR REPLACE FUNCTION public.screen_connect(p_code text, p_role text)
RETURNS TABLE (id uuid, status text, one_screen_mode boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF p_role NOT IN ('screen1', 'screen2') THEN
    RAISE EXCEPTION 'Unknown screen';
  END IF;
  SELECT s.id INTO v_id FROM public.sessions s
   WHERE (CASE WHEN p_role = 'screen1' THEN s.screen1_code ELSE s.screen2_code END) = upper(trim(p_code))
     AND s.status <> 'ended'
   ORDER BY s.created_at DESC LIMIT 1;
  IF v_id IS NULL THEN RETURN; END IF;
  -- Touch Screen 2 may not join a lesson already running in one-screen mode.
  IF NOT (p_role = 'screen2' AND EXISTS (
            SELECT 1 FROM public.sessions s WHERE s.id = v_id AND s.one_screen_mode AND s.status = 'active')) THEN
    IF p_role = 'screen1' THEN
      UPDATE public.sessions s SET screen1_connected = true WHERE s.id = v_id AND NOT s.screen1_connected;
    ELSE
      UPDATE public.sessions s SET screen2_connected = true WHERE s.id = v_id AND NOT s.screen2_connected;
    END IF;
  END IF;
  RETURN QUERY SELECT s.id, s.status, s.one_screen_mode FROM public.sessions s WHERE s.id = v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.screen_connect(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.screen_connect(text, text) TO anon, authenticated;

-- Who may change a session: the tutor who started it, or an admin.
CREATE OR REPLACE FUNCTION public.can_drive_session(p_session_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_admin() OR EXISTS (
    SELECT 1 FROM public.sessions s
     WHERE s.id = p_session_id AND s.owner_id = auth.uid() AND public.is_staff());
$$;
REVOKE ALL ON FUNCTION public.can_drive_session(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_drive_session(uuid) TO authenticated;

-- ── storage: session-uploads (whiteboard drawings) ─────────────────────────

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('session-uploads', 'session-uploads', true, 1048576, ARRAY['image/jpeg'])
ON CONFLICT (id) DO UPDATE
  SET public = true, file_size_limit = 1048576, allowed_mime_types = ARRAY['image/jpeg'];

DROP POLICY IF EXISTS "read session uploads" ON storage.objects;
CREATE POLICY "read session uploads" ON storage.objects FOR SELECT
  USING (bucket_id = 'session-uploads');
DROP POLICY IF EXISTS "add drawings to a running session" ON storage.objects;
CREATE POLICY "add drawings to a running session" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'session-uploads'
    AND EXISTS (SELECT 1 FROM public.sessions s
                 WHERE s.id::text = (storage.foldername(name))[1] AND s.status = 'active')
  );
-- No update or delete policy: only housekeeping (service key) removes them.
-- Phase 2, package 4, part B: lock the doors. Run 04a first, then push the
-- package 4 code, check a lesson runs end to end, then run this.
--
-- Until now anyone holding the app's public key (it is in every page) could
-- create, change or delete lessons, sessions and files. After this script:
--
--   lessons, slots      everyone can read (screens need slide content);
--                       only admins can add, change or delete.
--   sessions            everyone can read (screens follow them); new ones only
--                       through create_session; changes only by the tutor who
--                       started it or an admin; deletes by admins only. Touch
--                       screens say "connected" through screen_connect().
--   responses           anyone can add an answer to a running lesson (the
--                       package 3 guard still applies); only the tutor who
--                       started that session, or an admin, can read them.
--   lesson-media        everyone can read. Admins can do anything. Anyone else
--                       can only ADD a picture or sound file under lessons/
--                       (Clark's decision, 3 December 2026, so lesson building
--                       from Claude Code keeps working); nobody else can
--                       replace or delete, and web pages are refused.
--
-- The package 4 code works both before and after this; older code does not
-- work after it. Do the checks at the bottom afterwards.
-- To undo: 04b-lock-the-doors-rollback.sql

-- ── lessons and slots ──────────────────────────────────────────────────────

DROP POLICY IF EXISTS "anyone write lessons" ON public.lessons;
DROP POLICY IF EXISTS "anyone update lessons" ON public.lessons;
DROP POLICY IF EXISTS "anyone delete lessons" ON public.lessons;
DROP POLICY IF EXISTS "admins write lessons" ON public.lessons;
CREATE POLICY "admins write lessons" ON public.lessons FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "anyone write slots" ON public.slots;
DROP POLICY IF EXISTS "anyone update slots" ON public.slots;
DROP POLICY IF EXISTS "anyone delete slots" ON public.slots;
DROP POLICY IF EXISTS "admins write slots" ON public.slots;
CREATE POLICY "admins write slots" ON public.slots FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ── sessions ───────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "anyone write sessions" ON public.sessions;
DROP POLICY IF EXISTS "anyone update sessions" ON public.sessions;
DROP POLICY IF EXISTS "anyone delete sessions" ON public.sessions;
DROP POLICY IF EXISTS "drivers update sessions" ON public.sessions;
CREATE POLICY "drivers update sessions" ON public.sessions FOR UPDATE TO authenticated
  USING (public.is_admin() OR (owner_id = auth.uid() AND public.is_staff()))
  WITH CHECK (public.is_admin() OR (owner_id = auth.uid() AND public.is_staff()));
DROP POLICY IF EXISTS "admins delete sessions" ON public.sessions;
CREATE POLICY "admins delete sessions" ON public.sessions FOR DELETE TO authenticated
  USING (public.is_admin());
-- No INSERT policy: create_session (SECURITY DEFINER) is the only way in.

-- ── responses ──────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "anyone read responses" ON public.responses;
DROP POLICY IF EXISTS "drivers read responses" ON public.responses;
CREATE POLICY "drivers read responses" ON public.responses FOR SELECT TO authenticated
  USING (public.can_drive_session(session_id));
-- "anyone write responses" (INSERT) stays; responses_guard limits it.

-- ── storage: lesson-media ──────────────────────────────────────────────────

UPDATE storage.buckets
   SET allowed_mime_types = array_remove(allowed_mime_types, 'text/html')
 WHERE id = 'lesson-media' AND allowed_mime_types IS NOT NULL;

DROP POLICY IF EXISTS "public upload lesson-media" ON storage.objects;
DROP POLICY IF EXISTS "public update lesson-media" ON storage.objects;
DROP POLICY IF EXISTS "public delete lesson-media" ON storage.objects;
DROP POLICY IF EXISTS "admins manage lesson-media" ON storage.objects;
CREATE POLICY "admins manage lesson-media" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'lesson-media' AND public.is_admin())
  WITH CHECK (bucket_id = 'lesson-media' AND public.is_admin());
DROP POLICY IF EXISTS "add lesson pictures and sound" ON storage.objects;
CREATE POLICY "add lesson pictures and sound" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'lesson-media'
    AND name LIKE 'lessons/%'
    AND lower(storage.extension(name)) IN ('png', 'jpg', 'jpeg', 'webp', 'gif', 'mp3', 'wav', 'm4a', 'ogg')
  );

-- ── Checks (run each; the comment says what you should see) ────────────────
--   select policyname, cmd from pg_policies where tablename in ('lessons','slots','sessions','responses') order by 1;
--     -> no policy names starting "anyone" except "anyone read ..." and "anyone write responses"
--   select id, public, file_size_limit from storage.buckets where id in ('lesson-media','session-uploads');
--     -> both listed, session-uploads 1048576

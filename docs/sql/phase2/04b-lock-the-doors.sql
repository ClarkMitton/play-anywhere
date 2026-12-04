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
-- can_drive_session (04a, widened in 08 for lesson files): an admin, or the
-- session's own tutor.
CREATE POLICY "drivers update sessions" ON public.sessions FOR UPDATE TO authenticated
  USING (public.can_drive_session(id))
  WITH CHECK (public.can_drive_session(id));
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

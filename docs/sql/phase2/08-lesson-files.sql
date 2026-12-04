-- Phase 2: lesson files (.dlp). Additive. Safe to run more than once.
--
-- An admin downloads a lesson as a small .dlp file and emails it. A tutor
-- opens "Load your session" on the front page, drops the file in, sees what
-- the lesson is, and runs it. The lesson itself stays in the database (with
-- its pictures in storage); the file only says which lesson, with a secret
-- ticket so a file cannot be made up by hand for a lesson nobody sent.
--
-- What it adds:
--   lesson_files       one row per file made: its secret ticket, the lesson,
--                      who made it, whether it still works, how often opened.
--   lesson_file_make() an admin makes a ticket for a lesson.
--   file_runners       Clark (4 Dec 2026): tutors do NOT sign in to use a file.
--                      The page signs the browser in as an anonymous user
--                      (Supabase "anonymous sign-ins" must be switched on) and
--                      the tutor types their name. That anonymous user may run
--                      the file's lesson and drive only the sessions it
--                      started. Nothing else: no staff pages, no other lessons.
--   lesson_file_open() opens a file: if the ticket is good and the lesson is
--                      not archived, a signed-in tutor gets the lesson sent to
--                      them; an anonymous tutor becomes a file runner for it.
--                      Either way it runs through create_session as usual, so
--                      sessions, reports and the control room are unchanged
--                      (the control room shows the typed name).
--   can_run_lesson(), can_drive_session() and the sessions update rule now
--                      also allow file runners as above.
--   lesson_file_stop() an admin stops every file made for a lesson (an
--                      emailed file then says it no longer works).
--
-- To undo: 08-lesson-files-rollback.sql

CREATE TABLE IF NOT EXISTS public.lesson_files (
  ticket uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  stopped boolean NOT NULL DEFAULT false,
  opened_count integer NOT NULL DEFAULT 0,
  last_opened_at timestamptz
);
CREATE INDEX IF NOT EXISTS lesson_files_lesson ON public.lesson_files (lesson_id);
ALTER TABLE public.lesson_files ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins read lesson files" ON public.lesson_files;
CREATE POLICY "admins read lesson files" ON public.lesson_files FOR SELECT TO authenticated
  USING (public.is_admin());
-- No write policies: only the functions below change this table.

CREATE OR REPLACE FUNCTION public.lesson_file_make(p_lesson uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_ticket uuid;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.lessons WHERE id = p_lesson) THEN
    RAISE EXCEPTION 'That lesson does not exist.' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.lesson_files (lesson_id, created_by) VALUES (p_lesson, auth.uid())
  RETURNING ticket INTO v_ticket;
  RETURN v_ticket;
END;
$$;
REVOKE ALL ON FUNCTION public.lesson_file_make(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lesson_file_make(uuid) TO authenticated;

-- Tutors who opened a file without an account: who, for which lesson, their name.
CREATE TABLE IF NOT EXISTS public.file_runners (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  ticket uuid NOT NULL REFERENCES public.lesson_files(ticket) ON DELETE CASCADE,
  runner_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);
ALTER TABLE public.file_runners ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins read file runners" ON public.file_runners;
CREATE POLICY "admins read file runners" ON public.file_runners FOR SELECT TO authenticated
  USING (public.is_admin());

-- True when the caller opened a still-working file for this lesson without an account.
CREATE OR REPLACE FUNCTION public.is_file_runner(p_lesson_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.file_runners fr
      JOIN public.lesson_files lf ON lf.ticket = fr.ticket
      JOIN public.lessons l ON l.id = fr.lesson_id
     WHERE fr.user_id = auth.uid() AND fr.lesson_id = p_lesson_id
       AND NOT lf.stopped AND NOT coalesce(l.archived, false));
$$;
REVOKE ALL ON FUNCTION public.is_file_runner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_file_runner(uuid) TO authenticated;

-- Returns {lesson_id, runner} or {error: 'unknown' | 'stopped' | 'archived'}.
CREATE OR REPLACE FUNCTION public.lesson_file_open(p_ticket uuid, p_name text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_file public.lesson_files;
  v_archived boolean;
  v_name text := left(nullif(trim(coalesce(p_name, '')), ''), 60);
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Open the file from the Load your session page.' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_file FROM public.lesson_files WHERE ticket = p_ticket;
  IF v_file.ticket IS NULL THEN RETURN jsonb_build_object('error', 'unknown'); END IF;
  IF v_file.stopped THEN RETURN jsonb_build_object('error', 'stopped'); END IF;
  SELECT coalesce(archived, false) INTO v_archived FROM public.lessons WHERE id = v_file.lesson_id;
  IF v_archived THEN RETURN jsonb_build_object('error', 'archived'); END IF;

  IF public.is_staff() THEN
    -- A tutor with an account: the file sends them the lesson.
    INSERT INTO public.lesson_assignments (lesson_id, user_id, assigned_by)
    VALUES (v_file.lesson_id, auth.uid(), v_file.created_by)
    ON CONFLICT (lesson_id, user_id) DO NOTHING;
  ELSE
    -- No account: may run this lesson, under the name they typed.
    INSERT INTO public.file_runners (user_id, lesson_id, ticket, runner_name)
    VALUES (auth.uid(), v_file.lesson_id, v_file.ticket, v_name)
    ON CONFLICT (user_id, lesson_id) DO UPDATE
      SET ticket = EXCLUDED.ticket, runner_name = coalesce(EXCLUDED.runner_name, public.file_runners.runner_name),
          created_at = now();  -- the latest name typed on this PC is the one shown
  END IF;

  UPDATE public.lesson_files SET opened_count = opened_count + 1, last_opened_at = now()
   WHERE ticket = p_ticket;
  RETURN jsonb_build_object('lesson_id', v_file.lesson_id, 'runner', NOT public.is_staff());
END;
$$;
DROP FUNCTION IF EXISTS public.lesson_file_open(uuid);
REVOKE ALL ON FUNCTION public.lesson_file_open(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lesson_file_open(uuid, text) TO authenticated;

-- The name a file runner typed shows wherever a session's tutor is named.
CREATE OR REPLACE FUNCTION public.runner_name_for(p_user uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT fr.runner_name FROM public.file_runners fr
   WHERE fr.user_id = p_user AND fr.runner_name IS NOT NULL
   ORDER BY fr.created_at DESC LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.runner_name_for(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.lesson_file_stop(p_lesson uuid)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_n integer;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501'; END IF;
  UPDATE public.lesson_files SET stopped = true WHERE lesson_id = p_lesson AND NOT stopped;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END;
$$;
REVOKE ALL ON FUNCTION public.lesson_file_stop(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lesson_file_stop(uuid) TO authenticated;


-- ── File runners may run their lesson and drive their own sessions ──────────

CREATE OR REPLACE FUNCTION public.can_run_lesson(p_lesson_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_admin()
      OR (public.is_staff()
          AND NOT coalesce((SELECT archived FROM public.lessons WHERE id = p_lesson_id), false)
          AND EXISTS (SELECT 1 FROM public.lesson_assignments a
                       WHERE a.lesson_id = p_lesson_id AND a.user_id = auth.uid()))
      OR public.is_file_runner(p_lesson_id);
$$;

CREATE OR REPLACE FUNCTION public.can_drive_session(p_session_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_admin() OR EXISTS (
    SELECT 1 FROM public.sessions s
     WHERE s.id = p_session_id AND s.owner_id = auth.uid()
       AND (public.is_staff()
            -- a file runner drives the sessions it started (a day plan may
            -- move the session onto another lesson, so any file counts)
            OR EXISTS (SELECT 1 FROM public.file_runners fr WHERE fr.user_id = auth.uid())));
$$;
REVOKE ALL ON FUNCTION public.can_drive_session(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_drive_session(uuid) TO authenticated;

-- The session update rule uses the same test (it matches 04b, which also uses it).
DROP POLICY IF EXISTS "drivers update sessions" ON public.sessions;
CREATE POLICY "drivers update sessions" ON public.sessions FOR UPDATE TO authenticated
  USING (public.can_drive_session(id)) WITH CHECK (public.can_drive_session(id));

-- File runners may see the room list (to say which room they are in).
DROP POLICY IF EXISTS "file runners read rooms" ON public.rooms;
CREATE POLICY "file runners read rooms" ON public.rooms FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.file_runners fr WHERE fr.user_id = auth.uid()));

-- The control room names file runners by the name they typed (otherwise as in 07).
CREATE OR REPLACE FUNCTION public.control_room()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501';
  END IF;

  WITH live AS (
    SELECT s.id, s.room_id, s.lesson_id, s.owner_id, s.status, s.mode, s.created_at,
           s.current_slot_index
      FROM public.sessions s
     WHERE s.status IN ('waiting', 'active')
       AND s.kind = 'live'
       -- A session left open for days is not "running now".
       AND s.created_at > now() - interval '18 hours'
  ),
  rows AS (
    SELECT l.room_id,
           jsonb_build_object(
             'id', l.id,
             'status', l.status,
             'mode', l.mode,
             'started_at', l.created_at,
             'slide', coalesce(l.current_slot_index, 0) + 1,
             'slides', (SELECT count(*) FROM public.slots sl WHERE sl.lesson_id = l.lesson_id),
             'lesson_id', l.lesson_id,
             'lesson', (SELECT le.title FROM public.lessons le WHERE le.id = l.lesson_id),
             'tutor', coalesce(
                        (SELECT coalesce(nullif(trim(p.display_name), ''), nullif(split_part(p.email, '@', 1), ''))
                           FROM public.profiles p WHERE p.id = l.owner_id),
                        public.runner_name_for(l.owner_id)),
             'learners', (SELECT count(*) FROM public.participants pa WHERE pa.session_id = l.id AND NOT pa.removed),
             'class_code', (SELECT j.class_code FROM public.session_join j WHERE j.session_id = l.id),
             'locked', (SELECT j.locked FROM public.session_join j WHERE j.session_id = l.id),
             'blocked', (SELECT count(*) FROM public.moderation_events m
                          WHERE m.session_id = l.id AND m.kind IN ('blocked_word', 'link', 'too_long', 'rate_limited')),
             'host_seen_at', (SELECT h.host_seen_at FROM public.session_heartbeats h WHERE h.session_id = l.id),
             'plan', (SELECT sp.plan FROM public.session_plans sp WHERE sp.session_id = l.id)
           ) AS session,
           l.created_at
      FROM live l
  )
  SELECT jsonb_build_object(
    'now', now(),
    'rooms', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'id', r.id, 'name', r.name, 'kind', r.kind,
               'sessions', coalesce((SELECT jsonb_agg(x.session ORDER BY x.created_at DESC)
                                       FROM rows x WHERE x.room_id = r.id), '[]'::jsonb))
             ORDER BY r.name)
        FROM public.rooms r WHERE r.active), '[]'::jsonb),
    'no_room', coalesce((
      SELECT jsonb_agg(x.session ORDER BY x.created_at DESC)
        FROM rows x
       WHERE x.room_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = x.room_id AND r.active)
    ), '[]'::jsonb)
  ) INTO v;
  RETURN v;
END;
$$;
REVOKE ALL ON FUNCTION public.control_room() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.control_room() TO authenticated;

-- Check: select count(*) from public.lesson_files;   -- 0 until an admin downloads a file

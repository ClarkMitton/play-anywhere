-- Phase 2: department and course code on each session. Additive. Safe to run
-- more than once.
--
-- Clark, 4 Dec 2026: a tutor starting from a lesson file (Load your session)
-- is asked for their department and course code instead of their name. The
-- course code may be left blank ("if they don't know it, will get an email
-- later asking for it"): the Admin page lists file sessions with no course
-- code so the team can chase it and fill it in.
--
-- What it adds:
--   sessions.department, sessions.course_code
--   set_session_course()  the session's tutor (or an admin) sets them.
--   control_room()        shows them (and names a file runner by department).
--
-- To undo: 10-session-course-rollback.sql

ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS department text;
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS course_code text;

CREATE OR REPLACE FUNCTION public.set_session_course(p_session uuid, p_department text, p_course_code text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.can_drive_session(p_session) THEN RAISE EXCEPTION 'Not your session.' USING ERRCODE = '42501'; END IF;
  UPDATE public.sessions
     SET department = left(nullif(trim(coalesce(p_department, '')), ''), 80),
         course_code = upper(left(nullif(trim(coalesce(p_course_code, '')), ''), 30))
   WHERE id = p_session;
END;
$$;
REVOKE ALL ON FUNCTION public.set_session_course(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_session_course(uuid, text, text) TO authenticated;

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
                        public.runner_name_for(l.owner_id),
                        (SELECT s2.department FROM public.sessions s2 WHERE s2.id = l.id)),
             'learners', (SELECT count(*) FROM public.participants pa WHERE pa.session_id = l.id AND NOT pa.removed),
             'class_code', (SELECT j.class_code FROM public.session_join j WHERE j.session_id = l.id),
             'locked', (SELECT j.locked FROM public.session_join j WHERE j.session_id = l.id),
             'blocked', (SELECT count(*) FROM public.moderation_events m
                          WHERE m.session_id = l.id AND m.kind IN ('blocked_word', 'link', 'too_long', 'rate_limited')),
             'department', (SELECT s2.department FROM public.sessions s2 WHERE s2.id = l.id),
             'course_code', (SELECT s2.course_code FROM public.sessions s2 WHERE s2.id = l.id),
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

-- Check: select department, course_code from public.sessions order by created_at desc limit 5;

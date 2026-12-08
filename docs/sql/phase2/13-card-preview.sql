-- Phase 2: open a lesson card's preview with no sign-in. Additive.
-- Safe to run more than once. Needs 08-lesson-files.sql and 11-one-join-code.sql first.
--
-- Clark (8 Dec 2026): "i just sent someone the card and they said its asking
-- them to sign in to see it". The card (/card/<lesson>) is public, but its
-- "Open the preview" button led to /preview, which needs an account since the
-- doors were locked (04b).
--
-- How: pressing the card's button signs the browser in anonymously (as Load
-- your session does) and calls card_open(), which records it as a card viewer
-- of that lesson. A card viewer may start a PREVIEW of that lesson and drive
-- the previews it started. Nothing else: it cannot start a live class, see
-- other lessons' sessions, or use staff pages. Archived lessons cannot be
-- opened.
--
-- To undo: 13-card-preview-rollback.sql

CREATE TABLE IF NOT EXISTS public.card_viewers (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);
ALTER TABLE public.card_viewers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins read card viewers" ON public.card_viewers;
CREATE POLICY "admins read card viewers" ON public.card_viewers FOR SELECT TO authenticated
  USING (public.is_admin());
-- No write policies: only card_open() adds rows.

CREATE OR REPLACE FUNCTION public.is_card_viewer(p_lesson_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.card_viewers cv JOIN public.lessons l ON l.id = cv.lesson_id
     WHERE cv.user_id = auth.uid() AND cv.lesson_id = p_lesson_id AND NOT coalesce(l.archived, false));
$$;
REVOKE ALL ON FUNCTION public.is_card_viewer(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_card_viewer(uuid) TO authenticated;

-- Returns {lesson_id} or {error: 'unknown' | 'archived'}.
CREATE OR REPLACE FUNCTION public.card_open(p_lesson uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_archived boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Open the preview from the lesson card.' USING ERRCODE = '42501'; END IF;
  SELECT coalesce(archived, false) INTO v_archived FROM public.lessons WHERE id = p_lesson;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'unknown'); END IF;
  IF v_archived THEN RETURN jsonb_build_object('error', 'archived'); END IF;
  INSERT INTO public.card_viewers (user_id, lesson_id) VALUES (auth.uid(), p_lesson)
  ON CONFLICT (user_id, lesson_id) DO UPDATE SET created_at = now();
  RETURN jsonb_build_object('lesson_id', p_lesson);
END;
$$;
REVOKE ALL ON FUNCTION public.card_open(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.card_open(uuid) TO authenticated;

-- create_session as in 11-one-join-code.sql, plus the card-viewer preview rule.
CREATE OR REPLACE FUNCTION public.create_session(
  p_lesson_id uuid,
  p_kind text DEFAULT 'live',
  p_room_id uuid DEFAULT NULL,
  p_mode text DEFAULT 'room'
)
RETURNS TABLE (id uuid, screen1_code text, screen2_code text, class_code text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_s1 text;
  v_s2 text;
  v_class text;
  v_max integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to start a lesson.' USING ERRCODE = '42501';
  END IF;
  IF p_kind NOT IN ('live', 'preview', 'test') THEN
    RAISE EXCEPTION 'Unknown session kind %', p_kind;
  END IF;
  IF p_mode NOT IN ('room', 'tablet') THEN
    RAISE EXCEPTION 'Unknown session mode %', p_mode;
  END IF;
  IF p_kind = 'test' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can use Test Mode.' USING ERRCODE = '42501';
  END IF;
  -- A card viewer (13-card-preview.sql) may start a PREVIEW of that lesson only.
  IF NOT (public.can_run_lesson(p_lesson_id)
          OR (p_kind = 'preview' AND public.is_card_viewer(p_lesson_id))) THEN
    RAISE EXCEPTION 'This lesson has not been sent to you.' USING ERRCODE = '42501';
  END IF;
  IF p_kind = 'live' THEN
    SELECT max_live_sessions INTO v_max FROM public.app_settings LIMIT 1;
    IF v_max IS NOT NULL AND (
      SELECT count(*) FROM public.sessions s
       WHERE s.kind = 'live' AND s.status IN ('waiting', 'active')
         AND s.created_at > now() - interval '14 hours'
    ) >= v_max THEN
      RAISE EXCEPTION 'Too many lessons are running at once (the limit is %). Ask the admin team.', v_max
        USING ERRCODE = '53400';
    END IF;
  END IF;

  FOR attempt IN 1..10 LOOP
    BEGIN
      v_s1 := public.new_screen_code();
      v_s2 := public.new_screen_code();
      INSERT INTO public.sessions (lesson_id, host_code, screen1_code, screen2_code, status, state, owner_id, room_id, kind, mode)
      VALUES (p_lesson_id, public.new_screen_code(), v_s1, v_s2, 'waiting', '{}'::jsonb, auth.uid(), p_room_id, p_kind, p_mode)
      RETURNING sessions.id INTO v_id;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF attempt = 10 THEN RAISE; END IF;
    END;
  END LOOP;

  IF p_mode = 'tablet' THEN
    FOR attempt IN 1..20 LOOP
      BEGIN
        v_class := public.new_join_code();
        INSERT INTO public.session_join (session_id, class_code) VALUES (v_id, v_class);
        EXIT;
      EXCEPTION WHEN unique_violation THEN
        IF attempt = 20 THEN RAISE; END IF;
      END;
    END LOOP;
  END IF;

  RETURN QUERY SELECT v_id, v_s1, v_s2, v_class;
END;
$$;
REVOKE ALL ON FUNCTION public.create_session(uuid, text, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_session(uuid, text, uuid, text) TO authenticated;

-- can_drive_session as in 08-lesson-files.sql, plus card viewers' own previews.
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
            OR EXISTS (SELECT 1 FROM public.file_runners fr WHERE fr.user_id = auth.uid())
            -- a card viewer drives only the previews it started of its card's lesson
            OR (s.kind = 'preview' AND public.is_card_viewer(s.lesson_id))));
$$;
REVOKE ALL ON FUNCTION public.can_drive_session(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_drive_session(uuid) TO authenticated;

-- ── Checks (run each; the comment says what you should see) ────────────────
--   select proname from pg_proc where proname in ('card_open', 'is_card_viewer');
--     -> two rows

-- Phase 2: Begin a featured lesson from the front page, no sign-in. Additive.
-- Safe to run more than once. Needs 08-lesson-files.sql first.
--
-- Clark (8 Dec 2026): "featured lessons shouldn't require staff sign in - just
-- need to click begin and it loads like it used to".
--
-- How: a featured lesson works like a lesson file that everyone has. Pressing
-- Begin on the front page signs the browser in anonymously (as Load your
-- session does) and calls featured_open(), which makes that browser a file
-- runner for the lesson through a ticket marked for_featured. The session then
-- starts through create_session as usual, so limits, reports and the control
-- room are unchanged.
--
-- Unstarring the lesson in Admin closes it again: a for_featured ticket only
-- counts while the lesson is still featured (is_file_runner below), so nobody
-- can start or drive a session of a lesson that is no longer featured.
--
-- To undo: 12-featured-begin-rollback.sql

ALTER TABLE public.lesson_files ADD COLUMN IF NOT EXISTS for_featured boolean NOT NULL DEFAULT false;

-- True when the caller opened a still-working file (or a still-featured lesson)
-- for this lesson without an account.
CREATE OR REPLACE FUNCTION public.is_file_runner(p_lesson_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.file_runners fr
      JOIN public.lesson_files lf ON lf.ticket = fr.ticket
      JOIN public.lessons l ON l.id = fr.lesson_id
     WHERE fr.user_id = auth.uid() AND fr.lesson_id = p_lesson_id
       AND NOT lf.stopped AND NOT coalesce(l.archived, false)
       AND (NOT lf.for_featured OR coalesce(l.featured, false)));
$$;
REVOKE ALL ON FUNCTION public.is_file_runner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_file_runner(uuid) TO authenticated;

-- Returns {lesson_id, runner} or {error: 'not_featured'}.
CREATE OR REPLACE FUNCTION public.featured_open(p_lesson uuid, p_name text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_ticket uuid;
  v_name text := left(nullif(trim(coalesce(p_name, '')), ''), 60);
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Press Begin on the front page.' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.lessons
                  WHERE id = p_lesson AND coalesce(featured, false) AND NOT coalesce(archived, false)) THEN
    RETURN jsonb_build_object('error', 'not_featured');
  END IF;

  -- One featured ticket per lesson, made the first time anyone presses Begin.
  SELECT ticket INTO v_ticket FROM public.lesson_files
   WHERE lesson_id = p_lesson AND for_featured AND NOT stopped
   ORDER BY created_at LIMIT 1;
  IF v_ticket IS NULL THEN
    INSERT INTO public.lesson_files (lesson_id, created_by, for_featured)
    VALUES (p_lesson, NULL, true) RETURNING ticket INTO v_ticket;
  END IF;

  IF public.is_staff() THEN
    -- A tutor with an account: the featured lesson is sent to them.
    INSERT INTO public.lesson_assignments (lesson_id, user_id, assigned_by)
    VALUES (p_lesson, auth.uid(), NULL)
    ON CONFLICT (lesson_id, user_id) DO NOTHING;
  ELSE
    -- No account: may run this lesson while it stays featured.
    INSERT INTO public.file_runners (user_id, lesson_id, ticket, runner_name)
    VALUES (auth.uid(), p_lesson, v_ticket, v_name)
    ON CONFLICT (user_id, lesson_id) DO UPDATE
      SET ticket = EXCLUDED.ticket, runner_name = coalesce(EXCLUDED.runner_name, public.file_runners.runner_name),
          created_at = now();
  END IF;

  UPDATE public.lesson_files SET opened_count = opened_count + 1, last_opened_at = now()
   WHERE ticket = v_ticket;
  RETURN jsonb_build_object('lesson_id', p_lesson, 'runner', NOT public.is_staff());
END;
$$;
REVOKE ALL ON FUNCTION public.featured_open(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.featured_open(uuid, text) TO authenticated;

-- ── Checks (run each; the comment says what you should see) ────────────────
--   select column_name from information_schema.columns where table_name = 'lesson_files' and column_name = 'for_featured';
--     -> one row
--   select proname from pg_proc where proname in ('featured_open', 'is_file_runner');
--     -> two rows

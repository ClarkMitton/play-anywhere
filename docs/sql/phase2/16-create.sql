-- Phase 2: staff make their own sessions with Create (/create). Additive.
-- Safe to run more than once. Needs 02-accounts-and-rooms.sql, 03 (app_settings)
-- and 04b-lock-the-doors.sql first.
--
-- Until now only admins could write lessons and their slots. Create lets any
-- staff member make a session with the AI and save it. Clark's decision
-- (8 Dec 2026): a session a staff member makes is seen by its maker and by
-- admins; it joins everyone's library when an admin publishes it.
--
--   lessons.created_by   who made it (Create sets it; older lessons are null)
--   lessons.published    in everyone's library. Every existing lesson is
--                        published; a staff member's new session is not.
--   app_settings.creates_per_day   sessions each staff member may make a day
--                        (the lesson-agent function counts them; admins have no limit)
--
-- What staff may do: add a lesson of their own, unpublished; change or delete
-- it while it is unpublished; and write its design slots. They cannot publish
-- (an admin does that) or touch anyone else's lesson. Admins keep full access
-- through "admins write lessons" / "admins write slots" (04b).
--
-- To undo: 16-create-rollback.sql

ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS published boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS lessons_created_by_idx ON public.lessons (created_by);

ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS creates_per_day integer NOT NULL DEFAULT 5;
DO $$ BEGIN
  ALTER TABLE public.app_settings ADD CONSTRAINT app_settings_creates_per_day_range CHECK (creates_per_day BETWEEN 1 AND 100);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── lessons: staff write their own, unpublished ───────────────────────────

DROP POLICY IF EXISTS "staff add own lessons" ON public.lessons;
CREATE POLICY "staff add own lessons" ON public.lessons FOR INSERT TO authenticated
  WITH CHECK (public.is_staff() AND created_by = auth.uid() AND published = false);

DROP POLICY IF EXISTS "staff change own lessons" ON public.lessons;
CREATE POLICY "staff change own lessons" ON public.lessons FOR UPDATE TO authenticated
  USING (public.is_staff() AND created_by = auth.uid() AND published = false)
  WITH CHECK (public.is_staff() AND created_by = auth.uid() AND published = false);

DROP POLICY IF EXISTS "staff delete own lessons" ON public.lessons;
CREATE POLICY "staff delete own lessons" ON public.lessons FOR DELETE TO authenticated
  USING (public.is_staff() AND created_by = auth.uid() AND published = false);

-- ── slots: the design slots of those lessons ──────────────────────────────
-- Only design slots (session_id is null): a running session's copies are made
-- by create_session, which is SECURITY DEFINER.

CREATE OR REPLACE FUNCTION public.owns_draft_lesson(p_lesson_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.lessons l
     WHERE l.id = p_lesson_id AND l.created_by = auth.uid() AND l.published = false
  ) AND public.is_staff();
$$;
REVOKE ALL ON FUNCTION public.owns_draft_lesson(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owns_draft_lesson(uuid) TO authenticated;

DROP POLICY IF EXISTS "staff write own lesson slots" ON public.slots;
CREATE POLICY "staff write own lesson slots" ON public.slots FOR ALL TO authenticated
  USING (session_id IS NULL AND public.owns_draft_lesson(lesson_id))
  WITH CHECK (session_id IS NULL AND public.owns_draft_lesson(lesson_id));

-- Check:
--   select column_name from information_schema.columns where table_name = 'lessons' and column_name in ('created_by','published');  -- 2 rows
--   select count(*) from lessons where published = false;  -- 0 until staff save a session
--   select creates_per_day from app_settings;               -- 5

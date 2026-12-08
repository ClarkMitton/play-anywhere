-- Phase 2: the session library (/staff). Additive. Safe to run more than once.
-- Needs 02-accounts-and-rooms.sql first.
--
-- Clark (8 Dec 2026) asked for a calm library of first-slide thumbnails that
-- open a details sheet. Two things need the database:
--
-- 1. Printed resources, stored properly. Each lesson gets a list,
--    printed_resources, of {title, url, pages}: url is the file's address in
--    lesson-media, pages its page count. Until now a lesson only had
--    ai_notes.printables, one path inside the app (/lessons/...), which the
--    library cannot rely on. This copies those paths across (The Jigsaw,
--    Duty Day, Camera On and any other lesson that has one). The library's
--    Manage tab then shows "Move it into storage" beside any address that is
--    still inside the app; one press copies the file into lesson-media.
--    ai_notes.printables is left as it is.
--
-- 2. "Most run this term". Tutors cannot read other tutors' sessions, so the
--    shelf asks library_run_counts() for the number of real classes of each
--    lesson since a date. It returns counts only, never who ran what.
--
-- To undo: 14-library-rollback.sql

ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS printed_resources jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Copy the old single path across, once: only lessons whose list is still empty.
UPDATE public.lessons
   SET printed_resources = jsonb_build_array(jsonb_build_object(
         'title', 'Printed pack',
         'url', ai_notes->>'printables',
         'pages', NULL))
 WHERE jsonb_typeof(ai_notes->'printables') = 'string'
   AND coalesce(ai_notes->>'printables', '') <> ''
   AND printed_resources = '[]'::jsonb;

-- Real classes (kind 'live') of each lesson since p_since. Counts only.
CREATE OR REPLACE FUNCTION public.library_run_counts(p_since timestamptz)
RETURNS TABLE (lesson_id uuid, runs integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT s.lesson_id, count(*)::integer
    FROM public.sessions s
   WHERE s.kind = 'live' AND s.lesson_id IS NOT NULL AND s.created_at >= p_since
     AND (public.is_staff() OR public.is_admin())
   GROUP BY s.lesson_id;
$$;
REVOKE ALL ON FUNCTION public.library_run_counts(timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.library_run_counts(timestamptz) TO authenticated;

-- Check:
--   select title, printed_resources from lessons where printed_resources <> '[]'::jsonb;
--   select * from library_run_counts(now() - interval '90 days');

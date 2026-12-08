-- Phase 2: every staff member may run every session in the library. Safe to
-- run more than once. Needs 08-lesson-files.sql and 14-library.sql first.
--
-- Clark (8 Dec 2026): "anyone should be able to use what is already there on
-- the site. its for the college". Until now a tutor could only run a lesson
-- an admin had sent them (lesson_assignments). Now any signed-in staff member
-- may run any lesson that is not archived. Admins and lesson-file runners are
-- unchanged. The Send tab still works; it just no longer limits who can run.
--
-- Also (same day: "dont worry about old printed packs - just keep the new
-- ones"): takes the old in-app printed pack addresses (/lessons/...), copied
-- across by 14-library.sql, back off every lesson's printed resources. Files
-- uploaded to lesson-media are kept. ai_notes.printables is not changed.
--
-- To undo: 15-everyone-runs-rollback.sql

CREATE OR REPLACE FUNCTION public.can_run_lesson(p_lesson_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_admin()
      OR (public.is_staff()
          AND NOT coalesce((SELECT archived FROM public.lessons WHERE id = p_lesson_id), false))
      OR public.is_file_runner(p_lesson_id);
$$;
REVOKE ALL ON FUNCTION public.can_run_lesson(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_run_lesson(uuid) TO authenticated;

UPDATE public.lessons l
   SET printed_resources = coalesce((
         SELECT jsonb_agg(r) FROM jsonb_array_elements(l.printed_resources) r
          WHERE left(coalesce(r->>'url', ''), 1) <> '/'), '[]'::jsonb)
 WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(l.printed_resources) r
                WHERE left(coalesce(r->>'url', ''), 1) = '/');

-- Check:
--   select count(*) from lessons, jsonb_array_elements(printed_resources) r where r->>'url' like '/%';  -- 0

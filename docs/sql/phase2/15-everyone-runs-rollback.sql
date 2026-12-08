-- Undo 15-everyone-runs.sql: tutors may run only the lessons sent to them
-- again (can_run_lesson as in 08-lesson-files.sql). The old printed pack
-- addresses are not put back; they are still in ai_notes.printables.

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
REVOKE ALL ON FUNCTION public.can_run_lesson(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_run_lesson(uuid) TO authenticated;

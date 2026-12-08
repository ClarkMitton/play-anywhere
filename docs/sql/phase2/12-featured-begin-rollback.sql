-- Undo 12-featured-begin.sql. Front-page Begin stops working; lesson files are unchanged.

DROP FUNCTION IF EXISTS public.featured_open(uuid, text);

-- Featured tickets stop working (their runners lose access).
UPDATE public.lesson_files SET stopped = true WHERE for_featured AND NOT stopped;

-- is_file_runner as in 08-lesson-files.sql.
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

-- The for_featured column is left in place (harmless); drop it by hand if wanted:
--   ALTER TABLE public.lesson_files DROP COLUMN IF EXISTS for_featured;

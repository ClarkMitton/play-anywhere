-- Undoes 03-cleanup-summaries-usage.sql. Answers already cleared by
-- housekeeping cannot be brought back; their summaries are dropped with the
-- column, so push the previous app version first and keep a copy of the
-- report (Data tab, Download CSV) before running this.

DROP FUNCTION IF EXISTS public.admin_usage();
DROP FUNCTION IF EXISTS public.housekeeping_finish(uuid[], uuid[], jsonb);
DROP FUNCTION IF EXISTS public.housekeeping_prepare(integer);
DROP FUNCTION IF EXISTS public.session_summary(uuid);
DROP FUNCTION IF EXISTS public.confidence_scale_max(jsonb);
DROP TRIGGER IF EXISTS responses_guard ON public.responses;
DROP FUNCTION IF EXISTS public.responses_guard();
ALTER TABLE public.responses DROP CONSTRAINT IF EXISTS responses_data_size;
DROP TRIGGER IF EXISTS sessions_reopen_clears_summary ON public.sessions;
DROP FUNCTION IF EXISTS public.sessions_reopen_clears_summary();
DROP INDEX IF EXISTS public.idx_sessions_status_created;
ALTER TABLE public.lessons DROP COLUMN IF EXISTS archived;
ALTER TABLE public.sessions DROP COLUMN IF EXISTS cleared_at;
ALTER TABLE public.sessions DROP COLUMN IF EXISTS summary;
DROP TABLE IF EXISTS public.app_settings;

-- Put back package 2's versions of these two functions.
CREATE OR REPLACE FUNCTION public.can_run_lesson(p_lesson_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_admin()
      OR (public.is_staff() AND EXISTS (
            SELECT 1 FROM public.lesson_assignments a
             WHERE a.lesson_id = p_lesson_id AND a.user_id = auth.uid()));
$$;
-- create_session: re-run the create_session block from 02-accounts-and-rooms.sql.

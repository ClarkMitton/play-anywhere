-- Undo 16-create.sql. Staff can no longer save sessions from Create (admins
-- still can). Sessions staff already made stay in the database; dropping the
-- published column puts them in everyone's library, so delete or archive
-- them first if that is not wanted:
--   select id, title from lessons where published = false;

DROP POLICY IF EXISTS "staff write own lesson slots" ON public.slots;
DROP FUNCTION IF EXISTS public.owns_draft_lesson(uuid);
DROP POLICY IF EXISTS "staff delete own lessons" ON public.lessons;
DROP POLICY IF EXISTS "staff change own lessons" ON public.lessons;
DROP POLICY IF EXISTS "staff add own lessons" ON public.lessons;
ALTER TABLE public.app_settings DROP CONSTRAINT IF EXISTS app_settings_creates_per_day_range;
ALTER TABLE public.app_settings DROP COLUMN IF EXISTS creates_per_day;
DROP INDEX IF EXISTS public.lessons_created_by_idx;
ALTER TABLE public.lessons DROP COLUMN IF EXISTS published;
ALTER TABLE public.lessons DROP COLUMN IF EXISTS created_by;

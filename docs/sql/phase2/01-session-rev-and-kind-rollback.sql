-- Undoes 01-session-rev-and-kind.sql. Only needed if something goes wrong.
-- The app keeps working without these: it falls back to reading the whole row.

DROP TRIGGER IF EXISTS sessions_bump_rev ON public.sessions;
DROP FUNCTION IF EXISTS public.sessions_bump_rev();
DROP FUNCTION IF EXISTS public.play_rev(uuid);
ALTER TABLE public.sessions DROP CONSTRAINT IF EXISTS sessions_kind_check;
ALTER TABLE public.sessions DROP COLUMN IF EXISTS kind;
ALTER TABLE public.sessions DROP COLUMN IF EXISTS rev;
DROP INDEX IF EXISTS public.idx_sessions_created_at;
DROP INDEX IF EXISTS public.idx_responses_created_at;

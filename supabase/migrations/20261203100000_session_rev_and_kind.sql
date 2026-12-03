-- Phase 2, package 1: lighter polling and keeping practice runs out of reports.
-- Safe to run more than once. Nothing is removed or locked.
--
-- What it adds:
--   sessions.rev   goes up by one whenever anything on the session row changes.
--                  Screens poll this tiny number instead of the whole row.
--   sessions.kind  'live' for real classes, 'preview' and 'test' for practice
--                  runs from the designer, so reports can leave them out.
--   play_rev()     returns just rev and status for one session.
--
-- After running it, check with:
--   select id, rev, kind from public.sessions order by created_at desc limit 5;
-- Every row should show a number in rev and 'live' in kind.
--
-- To undo: run 01-session-rev-and-kind-rollback.sql

ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS rev bigint NOT NULL DEFAULT 0;
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'live';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'sessions_kind_check'
  ) THEN
    ALTER TABLE public.sessions
      ADD CONSTRAINT sessions_kind_check CHECK (kind IN ('live', 'preview', 'test'));
  END IF;
END $$;

-- Bump rev on any real change to the row. A write that changes nothing (a
-- screen saying "connected" again) does not bump it.
CREATE OR REPLACE FUNCTION public.sessions_bump_rev()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF (to_jsonb(NEW) - 'rev') IS DISTINCT FROM (to_jsonb(OLD) - 'rev') THEN
    NEW.rev := OLD.rev + 1;
  ELSE
    NEW.rev := OLD.rev;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sessions_bump_rev ON public.sessions;
CREATE TRIGGER sessions_bump_rev
  BEFORE UPDATE ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION public.sessions_bump_rev();

-- The poll. Returns no row if the session does not exist.
CREATE OR REPLACE FUNCTION public.play_rev(p_session_id uuid)
RETURNS TABLE (rev bigint, status text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.rev, s.status FROM public.sessions s WHERE s.id = p_session_id;
$$;

REVOKE ALL ON FUNCTION public.play_rev(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.play_rev(uuid) TO anon, authenticated;

-- Reports read sessions newest first and answers by date; these keep that fast
-- as the tables grow, and the clean-up in package 3 will use the second.
CREATE INDEX IF NOT EXISTS idx_sessions_created_at ON public.sessions (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_responses_created_at ON public.responses (created_at);

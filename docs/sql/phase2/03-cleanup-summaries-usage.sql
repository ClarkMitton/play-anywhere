-- Phase 2, package 3: clean-up, session summaries, limits and the usage page.
-- Safe to run more than once. Run it BEFORE package 3's code is pushed.
--
-- What it adds:
--   app_settings        one row of switches and limits an admin can change
--                       on the admin page (Usage tab): AI on/off, keep answers
--                       for N days, most lessons running at once, and more.
--   sessions.summary    a small record of each finished class (lesson, times,
--                       slides reached, answer counts, confidence before and
--                       after) that is kept for good. Reports read this.
--   sessions.cleared_at when its answers and drawings were deleted.
--   lessons.archived    hides a lesson from tutors without deleting it.
--   limits on answers   only while a session is running, at most 4,000 bytes
--                       each, and at most max_responses_per_session per class.
--   housekeeping_*      used by the housekeeping edge function: end lessons
--                       left running, write summaries, and after keep_days
--                       delete answers (drawings are deleted by the function).
--   admin_usage()       the numbers on the Usage tab.
--
-- Nothing is deleted when this script runs. Deleting happens only when the
-- housekeeping function runs (an admin opening the admin page, at most hourly),
-- and only for classes that already have a summary.
--
-- To undo: 03-cleanup-summaries-usage-rollback.sql

-- ── Settings ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.app_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  ai_enabled boolean NOT NULL DEFAULT true,
  tablet_join_enabled boolean NOT NULL DEFAULT true,
  tablet_realtime_enabled boolean NOT NULL DEFAULT true,
  max_live_sessions integer NOT NULL DEFAULT 12 CHECK (max_live_sessions BETWEEN 1 AND 200),
  max_participants integer NOT NULL DEFAULT 45 CHECK (max_participants BETWEEN 1 AND 200),
  max_responses_per_session integer NOT NULL DEFAULT 5000 CHECK (max_responses_per_session BETWEEN 100 AND 100000),
  keep_days integer NOT NULL DEFAULT 7 CHECK (keep_days BETWEEN 1 AND 365),
  last_housekeeping_at timestamptz,
  last_housekeeping jsonb
);
INSERT INTO public.app_settings (id) VALUES (true) ON CONFLICT DO NOTHING;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anyone reads settings" ON public.app_settings;
CREATE POLICY "anyone reads settings" ON public.app_settings FOR SELECT USING (true);
DROP POLICY IF EXISTS "admins change settings" ON public.app_settings;
CREATE POLICY "admins change settings" ON public.app_settings FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ── New columns ────────────────────────────────────────────────────────────

ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS summary jsonb;
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS cleared_at timestamptz;
ALTER TABLE public.lessons ADD COLUMN IF NOT EXISTS archived boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS idx_sessions_status_created ON public.sessions (status, created_at);

-- A day plan can restart an ended session on its next lesson. Its old summary
-- would then be out of date, so it is dropped and written again at the end.
CREATE OR REPLACE FUNCTION public.sessions_reopen_clears_summary()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
  IF OLD.status = 'ended' AND NEW.status <> 'ended' THEN
    NEW.summary := NULL;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS sessions_reopen_clears_summary ON public.sessions;
CREATE TRIGGER sessions_reopen_clears_summary
  BEFORE UPDATE OF status ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION public.sessions_reopen_clears_summary();

-- ── Limits on answers ──────────────────────────────────────────────────────

-- NOT VALID: applies to new answers only, so older large rows do not block it.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'responses_data_size') THEN
    ALTER TABLE public.responses
      ADD CONSTRAINT responses_data_size CHECK (octet_length(response_data::text) <= 4000) NOT VALID;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.responses_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_status text;
  v_cap integer;
BEGIN
  IF NEW.session_id IS NULL THEN
    RAISE EXCEPTION 'Answers need a session.' USING ERRCODE = '22023';
  END IF;
  SELECT status INTO v_status FROM public.sessions WHERE id = NEW.session_id;
  IF v_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'This lesson is not running.' USING ERRCODE = '22023';
  END IF;
  SELECT max_responses_per_session INTO v_cap FROM public.app_settings LIMIT 1;
  IF v_cap IS NOT NULL
     AND (SELECT count(*) FROM public.responses WHERE session_id = NEW.session_id) >= v_cap THEN
    RAISE EXCEPTION 'This class has sent the most answers allowed.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS responses_guard ON public.responses;
CREATE TRIGGER responses_guard BEFORE INSERT ON public.responses
  FOR EACH ROW EXECUTE FUNCTION public.responses_guard();

-- ── Most lessons running at once (create_session again, with the limit) ────

CREATE OR REPLACE FUNCTION public.create_session(
  p_lesson_id uuid,
  p_kind text DEFAULT 'live',
  p_room_id uuid DEFAULT NULL
)
RETURNS TABLE (id uuid, screen1_code text, screen2_code text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_s1 text;
  v_s2 text;
  v_max integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to start a lesson.' USING ERRCODE = '42501';
  END IF;
  IF p_kind NOT IN ('live', 'preview', 'test') THEN
    RAISE EXCEPTION 'Unknown session kind %', p_kind;
  END IF;
  IF p_kind = 'test' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can use Test Mode.' USING ERRCODE = '42501';
  END IF;
  IF NOT public.can_run_lesson(p_lesson_id) THEN
    RAISE EXCEPTION 'This lesson has not been sent to you.' USING ERRCODE = '42501';
  END IF;
  IF p_kind = 'live' THEN
    SELECT max_live_sessions INTO v_max FROM public.app_settings LIMIT 1;
    IF v_max IS NOT NULL AND (
      SELECT count(*) FROM public.sessions s
       WHERE s.kind = 'live' AND s.status IN ('waiting', 'active')
         AND s.created_at > now() - interval '14 hours'
    ) >= v_max THEN
      RAISE EXCEPTION 'Too many lessons are running at once (the limit is %). Ask the admin team.', v_max
        USING ERRCODE = '53400';
    END IF;
  END IF;

  FOR attempt IN 1..10 LOOP
    BEGIN
      v_s1 := public.new_screen_code();
      v_s2 := public.new_screen_code();
      INSERT INTO public.sessions (lesson_id, host_code, screen1_code, screen2_code, status, state, owner_id, room_id, kind)
      VALUES (p_lesson_id, public.new_screen_code(), v_s1, v_s2, 'waiting', '{}'::jsonb, auth.uid(), p_room_id, p_kind)
      RETURNING sessions.id INTO v_id;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF attempt = 10 THEN RAISE; END IF;
    END;
  END LOOP;

  RETURN QUERY SELECT v_id, v_s1, v_s2;
END;
$$;
REVOKE ALL ON FUNCTION public.create_session(uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_session(uuid, text, uuid) TO authenticated;

-- Tutors no longer see archived lessons as runnable.
CREATE OR REPLACE FUNCTION public.can_run_lesson(p_lesson_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_admin()
      OR (public.is_staff()
          AND NOT coalesce((SELECT archived FROM public.lessons WHERE id = p_lesson_id), false)
          AND EXISTS (SELECT 1 FROM public.lesson_assignments a
                       WHERE a.lesson_id = p_lesson_id AND a.user_id = auth.uid()));
$$;

-- ── Summaries ──────────────────────────────────────────────────────────────

-- Scale size of a confidence slot. Matches scaleMaxFromContent in
-- src/lib/confidenceReport.ts: numbers mode uses max (2 to 10, default 5),
-- emoji and likert are always 5.
CREATE OR REPLACE FUNCTION public.confidence_scale_max(c jsonb)
RETURNS numeric LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    WHEN c IS NULL OR c->>'type' IS DISTINCT FROM 'confidence_checker' THEN NULL
    WHEN coalesce(c->>'scale_mode', 'numbers') = 'numbers' THEN
      least(10, greatest(2, round(CASE WHEN jsonb_typeof(c->'max') = 'number' THEN (c->>'max')::numeric ELSE 5 END)))
    ELSE 5
  END;
$$;

-- The kept record of one class. The confidence figures use the same rules as
-- buildConfidenceReport in src/lib/confidenceReport.ts (percent of the scale;
-- "final" checkpoint is after, anything else is before).
CREATE OR REPLACE FUNCTION public.session_summary(p_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH s AS (SELECT * FROM public.sessions WHERE id = p_id),
  r AS (SELECT response_type, response_data, slot_id FROM public.responses WHERE session_id = p_id),
  cc AS (
    SELECT coalesce(r.response_data->>'checkpoint' = 'final', false) AS is_final,
           (r.response_data->>'score')::numeric AS score,
           greatest(1, coalesce(
             CASE WHEN jsonb_typeof(r.response_data->'max') = 'number' THEN (r.response_data->>'max')::numeric END,
             (SELECT coalesce(public.confidence_scale_max(sl.screen1_content), public.confidence_scale_max(sl.screen2_content))
                FROM public.slots sl WHERE sl.id = r.slot_id),
             5)) AS max0
      FROM r
     WHERE r.response_type = 'confidence_checker' AND jsonb_typeof(r.response_data->'score') = 'number'
  ),
  ccp AS (
    SELECT is_final, least(100, greatest(0, score / (CASE WHEN score > max0 THEN 10 ELSE max0 END) * 100)) AS pct
      FROM cc
  )
  SELECT jsonb_build_object(
    'version', 1,
    'lesson_title', coalesce((SELECT title FROM public.lessons WHERE id = s.lesson_id), s.state->>'lesson_title'),
    'started_at', s.created_at,
    'ended_at', s.ended_at,
    'slides_reached', s.current_slot_index + 1,
    'slide_count', (SELECT count(*) FROM public.slots WHERE lesson_id = s.lesson_id AND session_id IS NULL),
    'answers_total', (SELECT count(*) FROM r),
    'answers_by_type', coalesce((SELECT jsonb_object_agg(response_type, n)
                                   FROM (SELECT response_type, count(*) AS n FROM r GROUP BY 1) t), '{}'::jsonb),
    'confidence', CASE WHEN EXISTS (SELECT 1 FROM ccp) THEN jsonb_build_object(
        'start_avg', (SELECT avg(pct) FROM ccp WHERE NOT is_final),
        'final_avg', (SELECT avg(pct) FROM ccp WHERE is_final),
        'start_count', (SELECT count(*) FROM ccp WHERE NOT is_final),
        'final_count', (SELECT count(*) FROM ccp WHERE is_final)
      ) END,
    'owner_id', s.owner_id,
    'room_id', s.room_id
  )
  FROM s;
$$;
REVOKE ALL ON FUNCTION public.session_summary(uuid) FROM PUBLIC, anon, authenticated;

-- ── Housekeeping (called only by the housekeeping edge function) ──────────

-- Ends lessons left running, writes missing summaries, and lists what is due
-- for clearing. Deletes nothing itself.
CREATE OR REPLACE FUNCTION public.housekeeping_prepare(p_limit integer DEFAULT 200)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_keep integer;
  v_ended integer;
  v_summarised integer;
BEGIN
  SELECT keep_days INTO v_keep FROM public.app_settings LIMIT 1;
  v_keep := coalesce(v_keep, 7);

  -- A Host page left open overnight, or closed without ending.
  UPDATE public.sessions SET status = 'ended', ended_at = coalesce(ended_at, now())
   WHERE status IN ('waiting', 'active') AND created_at < now() - interval '14 hours';
  GET DIAGNOSTICS v_ended = ROW_COUNT;

  UPDATE public.sessions SET summary = public.session_summary(id)
   WHERE id IN (SELECT id FROM public.sessions
                 WHERE status = 'ended' AND summary IS NULL AND kind = 'live'
                 ORDER BY created_at LIMIT p_limit);
  GET DIAGNOSTICS v_summarised = ROW_COUNT;

  RETURN jsonb_build_object(
    'ended', v_ended,
    'summarised', v_summarised,
    'keep_days', v_keep,
    -- Real classes past keep_days that have a summary and still hold answers.
    'clear', coalesce((SELECT jsonb_agg(id) FROM (
        SELECT id FROM public.sessions
         WHERE kind = 'live' AND status = 'ended' AND summary IS NOT NULL AND cleared_at IS NULL
           AND coalesce(ended_at, created_at) < now() - make_interval(days => v_keep)
         ORDER BY created_at LIMIT p_limit) t), '[]'::jsonb),
    -- Practice runs older than a day: removed completely.
    'remove', coalesce((SELECT jsonb_agg(id) FROM (
        SELECT id FROM public.sessions
         WHERE kind IN ('preview', 'test') AND created_at < now() - interval '1 day'
         ORDER BY created_at LIMIT p_limit) t), '[]'::jsonb)
  );
END;
$$;

-- Called after the function has deleted those sessions' drawings from storage.
CREATE OR REPLACE FUNCTION public.housekeeping_finish(p_clear uuid[], p_remove uuid[], p_report jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  DELETE FROM public.responses
   WHERE session_id = ANY (p_clear)
     AND session_id IN (SELECT id FROM public.sessions WHERE summary IS NOT NULL AND kind = 'live');
  UPDATE public.sessions SET state = '{}'::jsonb, cleared_at = now()
   WHERE id = ANY (p_clear) AND summary IS NOT NULL AND kind = 'live';
  DELETE FROM public.sessions WHERE id = ANY (p_remove) AND kind IN ('preview', 'test');
  UPDATE public.app_settings SET last_housekeeping_at = now(), last_housekeeping = p_report;
END;
$$;

REVOKE ALL ON FUNCTION public.housekeeping_prepare(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.housekeeping_finish(uuid[], uuid[], jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.housekeeping_prepare(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.housekeeping_finish(uuid[], uuid[], jsonb) TO service_role;

-- ── Usage figures for the admin page ───────────────────────────────────────

CREATE OR REPLACE FUNCTION public.admin_usage()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, storage
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'database_bytes', pg_database_size(current_database()),
    'tables', (SELECT jsonb_object_agg(t, pg_total_relation_size(('public.' || t)::regclass))
                 FROM unnest(ARRAY['sessions', 'responses', 'slots', 'lessons', 'usage_events']) AS t),
    'storage', coalesce((SELECT jsonb_object_agg(bucket_id, jsonb_build_object('files', n, 'bytes', b))
                 FROM (SELECT bucket_id, count(*) AS n, coalesce(sum((metadata->>'size')::bigint), 0) AS b
                         FROM storage.objects GROUP BY bucket_id) x), '{}'::jsonb),
    'whiteboard_bytes', coalesce((SELECT sum((metadata->>'size')::bigint) FROM storage.objects
                                   WHERE bucket_id = 'lesson-media' AND name LIKE 'whiteboards/%'), 0),
    'responses', (SELECT count(*) FROM public.responses),
    'lessons', (SELECT count(*) FROM public.lessons WHERE NOT archived),
    'lessons_archived', (SELECT count(*) FROM public.lessons WHERE archived),
    'staff', (SELECT count(DISTINCT user_id) FROM public.user_roles),
    'running_now', (SELECT count(*) FROM public.sessions
                     WHERE kind = 'live' AND status IN ('waiting', 'active') AND created_at > now() - interval '14 hours'),
    'sessions_by_day', coalesce((SELECT jsonb_agg(jsonb_build_object('day', d, 'sessions', n, 'answers', a) ORDER BY d)
        FROM (SELECT date_trunc('day', created_at)::date AS d, count(*) AS n,
                     sum(coalesce((summary->>'answers_total')::int, 0)) AS a
                FROM public.sessions
               WHERE kind = 'live' AND created_at > now() - interval '14 days'
               GROUP BY 1) x), '[]'::jsonb),
    'ai_calls_today', (SELECT count(*) FROM public.usage_events WHERE created_at >= date_trunc('day', now())),
    'ai_calls_7_days', (SELECT count(*) FROM public.usage_events WHERE created_at >= now() - interval '7 days')
  );
END;
$$;
REVOKE ALL ON FUNCTION public.admin_usage() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_usage() TO authenticated;

-- Check after running:
--   select * from public.app_settings;        -- one row, keep_days 7
--   select public.session_summary(id) from public.sessions
--    where status = 'ended' order by created_at desc limit 1;

-- Phase 2: One Run. Safe to run more than once.
--
-- Note (11 Dec 2026, after it was run): the front end was then changed to one
-- button with a tickbox "Using the room's 2 touch screens": unticked starts a
-- tablet class, ticked a room session, as create_session's p_mode always
-- allowed. A room session's Host never shows its class code, so the mode flip
-- below is not relied on. Nothing here needs undoing.
-- Needs 11-one-join-code.sql and 13-card-preview.sql first.
--
-- Clark, 11 Dec 2026: staff chose "Run in the room" or "Run with tablets" at
-- the start, and tablet lessons kept being started as room sessions. Now there
-- is one Run. Every live session gets two touch-screen codes AND a class code,
-- and it becomes a tablet class by itself when the first tablet or phone joins.
-- Until then it is a room session exactly as before.
--
-- What it changes:
--   create_session()  every live session gets a class code (session_join row).
--                     p_mode is kept so the old front end still works; mode is
--                     'room' unless p_mode = 'tablet'.
--   resolve_code()    a class code of any session not ended is a class.
--   join_session()    takes the class code of any session not ended; adding a
--                     learner to a room session turns it into a tablet class
--                     (sessions.mode = 'tablet'). That update bumps sessions.rev
--                     (01-session-rev-and-kind.sql), so the Host sees it on its
--                     next poll or realtime message and shows the tablet
--                     waiting room and roster without a reload.
--   Live sessions not ended that have no class code are given one now.
--
--   responses_guard() a tablet class still takes answers from Screen 1 and
--                     Screen 2 when that screen is connected, so side screens
--                     keep counting after the first tablet joins. Any other
--                     answer with no learner is refused as before.
--
-- Not changed: screen_connect, play_state, submit_response and the other
-- guards.
--
-- To undo: 19-one-run-rollback.sql

-- ── create_session: a class code for every live session ────────────────────
-- As in 13-card-preview.sql, except the class code.
CREATE OR REPLACE FUNCTION public.create_session(
  p_lesson_id uuid,
  p_kind text DEFAULT 'live',
  p_room_id uuid DEFAULT NULL,
  p_mode text DEFAULT 'room'
)
RETURNS TABLE (id uuid, screen1_code text, screen2_code text, class_code text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_s1 text;
  v_s2 text;
  v_class text;
  v_max integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to start a lesson.' USING ERRCODE = '42501';
  END IF;
  IF p_kind NOT IN ('live', 'preview', 'test') THEN
    RAISE EXCEPTION 'Unknown session kind %', p_kind;
  END IF;
  IF p_mode NOT IN ('room', 'tablet') THEN
    RAISE EXCEPTION 'Unknown session mode %', p_mode;
  END IF;
  IF p_kind = 'test' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can use Test Mode.' USING ERRCODE = '42501';
  END IF;
  -- A card viewer (13-card-preview.sql) may start a PREVIEW of that lesson only.
  IF NOT (public.can_run_lesson(p_lesson_id)
          OR (p_kind = 'preview' AND public.is_card_viewer(p_lesson_id))) THEN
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
      INSERT INTO public.sessions (lesson_id, host_code, screen1_code, screen2_code, status, state, owner_id, room_id, kind, mode)
      VALUES (p_lesson_id, public.new_screen_code(), v_s1, v_s2, 'waiting', '{}'::jsonb, auth.uid(), p_room_id, p_kind, p_mode)
      RETURNING sessions.id INTO v_id;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF attempt = 10 THEN RAISE; END IF;
    END;
  END LOOP;

  -- One Run: every live session takes tablets as well as touch screens.
  IF p_kind = 'live' OR p_mode = 'tablet' THEN
    FOR attempt IN 1..20 LOOP
      BEGIN
        v_class := public.new_join_code();
        INSERT INTO public.session_join (session_id, class_code) VALUES (v_id, v_class);
        EXIT;
      EXCEPTION WHEN unique_violation THEN
        IF attempt = 20 THEN RAISE; END IF;
      END;
    END LOOP;
  END IF;

  RETURN QUERY SELECT v_id, v_s1, v_s2, v_class;
END;
$$;
REVOKE ALL ON FUNCTION public.create_session(uuid, text, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_session(uuid, text, uuid, text) TO authenticated;

-- ── resolve_code: a class code of any running session ──────────────────────
-- As in 11-one-join-code.sql, without "s.mode = 'tablet'".
CREATE OR REPLACE FUNCTION public.resolve_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_code text := upper(trim(coalesce(p_code, '')));
BEGIN
  IF public.too_many_guesses() THEN RETURN jsonb_build_object('error', 'slow'); END IF;
  IF EXISTS (SELECT 1 FROM public.session_join j JOIN public.sessions s ON s.id = j.session_id
              WHERE j.class_code = v_code AND s.status <> 'ended') THEN
    RETURN jsonb_build_object('kind', 'class');
  END IF;
  IF EXISTS (SELECT 1 FROM public.sessions s WHERE s.status <> 'ended' AND v_code IN (s.screen1_code, s.screen1_code_was)) THEN
    RETURN jsonb_build_object('kind', 'screen1');
  END IF;
  IF EXISTS (SELECT 1 FROM public.sessions s WHERE s.status <> 'ended' AND v_code IN (s.screen2_code, s.screen2_code_was)) THEN
    RETURN jsonb_build_object('kind', 'screen2');
  END IF;
  PERFORM public.note_wrong_guess();
  RETURN jsonb_build_object('error', 'not_found');
END;
$$;
REVOKE ALL ON FUNCTION public.resolve_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_code(text) TO anon, authenticated;

-- ── join_session: any running session; the first learner makes it a class ──
-- As in 11-one-join-code.sql, without "s.mode = 'tablet'", plus the mode flip.
CREATE OR REPLACE FUNCTION public.join_session(p_code text, p_device uuid, p_label text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_join public.session_join;
  v_p public.participants;
  v_max integer;
  v_no integer;
  v_name text;
  v_icon text;
BEGIN
  IF NOT coalesce((SELECT tablet_join_enabled FROM public.app_settings LIMIT 1), true) THEN
    RETURN jsonb_build_object('error', 'off');
  END IF;
  IF public.too_many_guesses() THEN RETURN jsonb_build_object('error', 'slow'); END IF;
  SELECT j.* INTO v_join FROM public.session_join j
    JOIN public.sessions s ON s.id = j.session_id
   WHERE j.class_code = trim(p_code) AND s.status <> 'ended';
  IF v_join.session_id IS NULL THEN
    PERFORM public.note_wrong_guess();
    RETURN jsonb_build_object('error', 'not_found');
  END IF;

  SELECT * INTO v_p FROM public.participants WHERE session_id = v_join.session_id AND device_id = p_device;
  IF v_p.id IS NOT NULL THEN
    IF v_p.removed THEN RETURN jsonb_build_object('error', 'removed'); END IF;
    UPDATE public.participants SET last_seen_at = now() WHERE id = v_p.id;
  ELSE
    IF v_join.locked THEN RETURN jsonb_build_object('error', 'locked'); END IF;
    SELECT max_participants INTO v_max FROM public.app_settings LIMIT 1;
    IF (SELECT count(*) FROM public.participants WHERE session_id = v_join.session_id) >= coalesce(v_max, 45) THEN
      RETURN jsonb_build_object('error', 'full');
    END IF;
    FOR attempt IN 1..10 LOOP
      BEGIN
        v_no := coalesce((SELECT max(join_no) FROM public.participants WHERE session_id = v_join.session_id), 0) + 1;
        SELECT n.name, n.icon INTO v_name, v_icon FROM public.pick_name(v_join.session_id) n;
        INSERT INTO public.participants (session_id, device_id, name, icon, join_no, team, pair_no, pair_role, device_label)
        VALUES (v_join.session_id, p_device, v_name, v_icon, v_no,
                CASE WHEN v_no % 2 = 1 THEN 'blue' ELSE 'red' END,
                (v_no + 1) / 2, CASE WHEN v_no % 2 = 1 THEN 'a' ELSE 'b' END,
                left(nullif(trim(coalesce(p_label, '')), ''), 30))
        RETURNING * INTO v_p;
        EXIT;
      EXCEPTION WHEN unique_violation THEN
        -- Two tablets took the same number at once, or this device already joined.
        SELECT * INTO v_p FROM public.participants WHERE session_id = v_join.session_id AND device_id = p_device;
        EXIT WHEN v_p.id IS NOT NULL;
        IF attempt = 10 THEN RAISE; END IF;
      END;
    END LOOP;
  END IF;

  -- One Run: a learner is in, so this is a tablet class now. Changing the row
  -- bumps its rev, so the Host and the touch screens see it.
  UPDATE public.sessions s SET mode = 'tablet' WHERE s.id = v_join.session_id AND s.mode <> 'tablet';

  RETURN jsonb_build_object(
    'participant_id', v_p.id, 'secret', v_p.secret, 'session_id', v_p.session_id,
    'name', v_p.name, 'icon', v_p.icon, 'team', v_p.team,
    'pair_no', v_p.pair_no, 'pair_role', v_p.pair_role, 'names_mode', v_join.names_mode
  );
END;
$$;
REVOKE ALL ON FUNCTION public.join_session(text, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_session(text, uuid, text) TO anon, authenticated;

-- ── responses_guard: side screens still answer in a tablet class ──────────
-- As in 05-tablet-mode.sql, except one case. A session that became a tablet
-- class may still have its two room touch screens connected, and they answer
-- by a direct insert with no learner. Those are kept when they come from
-- Screen 1 or Screen 2 AND that screen is connected (screen_connect set it).
-- Every other answer with no learner is still refused, so a tablet cannot
-- skip submit_response's checks by writing to the table itself.
CREATE OR REPLACE FUNCTION public.responses_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_status text;
  v_mode text;
  v_s1 boolean;
  v_s2 boolean;
  v_cap integer;
BEGIN
  IF NEW.session_id IS NULL THEN
    RAISE EXCEPTION 'Answers need a session.' USING ERRCODE = '22023';
  END IF;
  SELECT status, mode, screen1_connected, screen2_connected
    INTO v_status, v_mode, v_s1, v_s2
    FROM public.sessions WHERE id = NEW.session_id;
  IF v_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'This lesson is not running.' USING ERRCODE = '22023';
  END IF;
  IF v_mode = 'tablet' AND NEW.participant_id IS NULL
     AND NOT ((NEW.screen_role = 'screen1' AND coalesce(v_s1, false))
           OR (NEW.screen_role = 'screen2' AND coalesce(v_s2, false))) THEN
    RAISE EXCEPTION 'Tablets answer through the app.' USING ERRCODE = '22023';
  END IF;
  SELECT max_responses_per_session INTO v_cap FROM public.app_settings LIMIT 1;
  IF v_cap IS NOT NULL
     AND (SELECT count(*) FROM public.responses WHERE session_id = NEW.session_id) >= v_cap THEN
    RAISE EXCEPTION 'This class has sent the most answers allowed.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;

-- ── Sessions running now: give each live one a class code ──────────────────
-- One at a time, so each new number sees the ones already given.
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT s.id FROM public.sessions s
            WHERE s.status <> 'ended' AND s.kind = 'live'
              AND NOT EXISTS (SELECT 1 FROM public.session_join j WHERE j.session_id = s.id)
  LOOP
    FOR attempt IN 1..20 LOOP
      BEGIN
        INSERT INTO public.session_join (session_id, class_code) VALUES (r.id, public.new_join_code());
        EXIT;
      EXCEPTION WHEN unique_violation THEN
        IF attempt = 20 THEN RAISE; END IF;
      END;
    END LOOP;
  END LOOP;
END;
$$;

-- Check: live sessions still running without a class code (should be 0).
SELECT count(*) AS live_sessions_without_class_code
  FROM public.sessions s
 WHERE s.status <> 'ended' AND s.kind = 'live'
   AND NOT EXISTS (SELECT 1 FROM public.session_join j WHERE j.session_id = s.id);

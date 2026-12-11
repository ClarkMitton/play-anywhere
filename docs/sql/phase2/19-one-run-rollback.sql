-- Undo 19-one-run.sql. Safe to run more than once.
--
-- Puts back create_session as in 13-card-preview.sql (a class code only when
-- p_mode = 'tablet') and resolve_code and join_session as in
-- 11-one-join-code.sql (class codes only for sessions in mode 'tablet'), and
-- responses_guard as in 05-tablet-mode.sql (a tablet class refuses every
-- answer with no learner, side screens included).
-- Sessions that became tablet classes stay tablet classes. Class codes given
-- to room sessions that have not ended are taken away, so they look as before.
--
-- The One Run front end does not break after this, but its single Run then
-- starts room sessions with no class code, so tablets cannot join: publish a
-- front end from before One Run as well.

-- ── responses_guard as in 05-tablet-mode.sql ───────────────────────────────
-- A tablet class refuses every answer with no learner again.
CREATE OR REPLACE FUNCTION public.responses_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_status text;
  v_mode text;
  v_cap integer;
BEGIN
  IF NEW.session_id IS NULL THEN
    RAISE EXCEPTION 'Answers need a session.' USING ERRCODE = '22023';
  END IF;
  SELECT status, mode INTO v_status, v_mode FROM public.sessions WHERE id = NEW.session_id;
  IF v_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'This lesson is not running.' USING ERRCODE = '22023';
  END IF;
  IF v_mode = 'tablet' AND NEW.participant_id IS NULL THEN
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

  IF p_mode = 'tablet' THEN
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

CREATE OR REPLACE FUNCTION public.resolve_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_code text := upper(trim(coalesce(p_code, '')));
BEGIN
  IF public.too_many_guesses() THEN RETURN jsonb_build_object('error', 'slow'); END IF;
  IF EXISTS (SELECT 1 FROM public.session_join j JOIN public.sessions s ON s.id = j.session_id
              WHERE j.class_code = v_code AND s.status <> 'ended' AND s.mode = 'tablet') THEN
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

-- join_session: as in 05-tablet-mode.sql, counting wrong codes.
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
   WHERE j.class_code = trim(p_code) AND s.status <> 'ended' AND s.mode = 'tablet';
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

  RETURN jsonb_build_object(
    'participant_id', v_p.id, 'secret', v_p.secret, 'session_id', v_p.session_id,
    'name', v_p.name, 'icon', v_p.icon, 'team', v_p.team,
    'pair_no', v_p.pair_no, 'pair_role', v_p.pair_role, 'names_mode', v_join.names_mode
  );
END;
$$;
REVOKE ALL ON FUNCTION public.join_session(text, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_session(text, uuid, text) TO anon, authenticated;

-- Class codes given to room sessions by script 19 (no learner ever joined).
DELETE FROM public.session_join j
 USING public.sessions s
 WHERE s.id = j.session_id AND s.mode = 'room' AND s.status <> 'ended';

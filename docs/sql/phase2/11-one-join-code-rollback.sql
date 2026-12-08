-- Undoes 11-one-join-code.sql. Sessions keep the number codes they were given;
-- new sessions get letter codes again.

CREATE OR REPLACE FUNCTION public.new_screen_code()
RETURNS text
LANGUAGE plpgsql VOLATILE SET search_path = public
AS $$
DECLARE
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := extensions.gen_random_bytes(6);
  v_code text := '';
BEGIN
  FOR i IN 0..5 LOOP
    v_code := v_code || substr(alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
  END LOOP;
  RETURN v_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.screen_connect(p_code text, p_role text)
RETURNS TABLE (id uuid, status text, one_screen_mode boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF p_role NOT IN ('screen1', 'screen2') THEN
    RAISE EXCEPTION 'Unknown screen';
  END IF;
  SELECT s.id INTO v_id FROM public.sessions s
   WHERE (CASE WHEN p_role = 'screen1' THEN s.screen1_code ELSE s.screen2_code END) = upper(trim(p_code))
     AND s.status <> 'ended'
   ORDER BY s.created_at DESC LIMIT 1;
  IF v_id IS NULL THEN RETURN; END IF;
  -- Touch Screen 2 may not join a lesson already running in one-screen mode.
  IF NOT (p_role = 'screen2' AND EXISTS (
            SELECT 1 FROM public.sessions s WHERE s.id = v_id AND s.one_screen_mode AND s.status = 'active')) THEN
    IF p_role = 'screen1' THEN
      UPDATE public.sessions s SET screen1_connected = true WHERE s.id = v_id AND NOT s.screen1_connected;
    ELSE
      UPDATE public.sessions s SET screen2_connected = true WHERE s.id = v_id AND NOT s.screen2_connected;
    END IF;
  END IF;
  RETURN QUERY SELECT s.id, s.status, s.one_screen_mode FROM public.sessions s WHERE s.id = v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.screen_connect(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.screen_connect(text, text) TO anon, authenticated;

DROP FUNCTION IF EXISTS public.create_session(uuid, text, uuid);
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
        v_class := lpad((floor(random() * 900000) + 100000)::int::text, 6, '0');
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
  SELECT j.* INTO v_join FROM public.session_join j
    JOIN public.sessions s ON s.id = j.session_id
   WHERE j.class_code = trim(p_code) AND s.status <> 'ended' AND s.mode = 'tablet';
  IF v_join.session_id IS NULL THEN RETURN jsonb_build_object('error', 'not_found'); END IF;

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

DROP FUNCTION IF EXISTS public.resolve_code(text);
DROP FUNCTION IF EXISTS public.new_join_code();
DROP FUNCTION IF EXISTS public.code_taken(text);
DROP FUNCTION IF EXISTS public.note_wrong_guess();
DROP FUNCTION IF EXISTS public.too_many_guesses();
DROP FUNCTION IF EXISTS public.guess_source();
DROP TABLE IF EXISTS public.code_guesses;
ALTER TABLE public.sessions DROP COLUMN IF EXISTS screen2_code_was;
ALTER TABLE public.sessions DROP COLUMN IF EXISTS screen1_code_was;

-- Phase 2: one kind of join code. Safe to run more than once.
--
-- Clark, 8 Dec 2026: room touch screens had 6-character letter codes and
-- tablet classes 6-digit numbers. Now every code is a 6-digit number from one
-- pool, so no two live codes are ever the same, and the one box at /join works
-- for both: a class code makes the device a learner, a touch-screen code makes
-- it Touch Screen 1 or 2 (so a phone can stand in for a side screen).
-- Sessions not yet ended get new number codes now; the old letter code keeps
-- working for a screen already connected with it.
--
-- What it does:
--   new_join_code()     a free 6-digit number: not used by any session's screen
--                       or host code, or by a live class code
--   new_screen_code()   now returns new_join_code(), so create_session's
--                       screen codes are numbers
--   create_session()    the class code comes from new_join_code() too
--   sessions.screen1_code_was / screen2_code_was   the old code of a renumbered session
--   resolve_code()      what a code is: a class, Touch Screen 1 or Touch Screen 2
--   code_guesses, too_many_guesses(), note_wrong_guess()
--                       100 wrong codes in 10 minutes from one address and
--                       that address waits (a classroom shares one address,
--                       so the limit is generous)
--   screen_connect(), join_session()   count wrong guesses and accept old codes
--
-- To undo: 11-one-join-code-rollback.sql

-- ── Wrong guesses ──────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.code_guesses (
  id bigserial PRIMARY KEY,
  who text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS code_guesses_who_at ON public.code_guesses (who, at);
ALTER TABLE public.code_guesses ENABLE ROW LEVEL SECURITY;
-- No policies: only the functions below read or write it.

-- Where the request came from (the first address the gateway saw).
CREATE OR REPLACE FUNCTION public.guess_source()
RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_h json;
BEGIN
  BEGIN
    v_h := nullif(current_setting('request.headers', true), '')::json;
  EXCEPTION WHEN others THEN
    v_h := NULL;
  END;
  RETURN coalesce(nullif(trim(split_part(coalesce(v_h ->> 'x-forwarded-for', ''), ',', 1)), ''), 'unknown');
END;
$$;

CREATE OR REPLACE FUNCTION public.too_many_guesses()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT count(*) >= 100 FROM public.code_guesses
   WHERE who = public.guess_source() AND at > now() - interval '10 minutes';
$$;

CREATE OR REPLACE FUNCTION public.note_wrong_guess()
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.code_guesses (who) VALUES (public.guess_source());
  -- Keep the table small: now and then, forget guesses older than a day.
  IF random() < 0.02 THEN
    DELETE FROM public.code_guesses WHERE at < now() - interval '1 day';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.guess_source() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.too_many_guesses() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.note_wrong_guess() FROM PUBLIC, anon, authenticated;

-- ── One pool of codes ──────────────────────────────────────────────────────

ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS screen1_code_was text;
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS screen2_code_was text;

CREATE OR REPLACE FUNCTION public.code_taken(p_code text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.sessions s
                  WHERE s.host_code = p_code OR s.screen1_code = p_code OR s.screen2_code = p_code)
      OR EXISTS (SELECT 1 FROM public.session_join j WHERE j.class_code = p_code)
      -- Codes already picked in this same save (a lesson's host and two screen
      -- codes are picked before the row is written).
      OR position(',' || p_code || ',' IN coalesce(current_setting('screend.picked_codes', true), '')) > 0;
$$;

CREATE OR REPLACE FUNCTION public.new_join_code()
RETURNS text
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_b bytea;
  v_code text;
BEGIN
  -- One at a time, so two lessons starting together never pick the same number.
  PERFORM pg_advisory_xact_lock(hashtext('screend_join_codes'));
  FOR attempt IN 1..200 LOOP
    v_b := extensions.gen_random_bytes(3);
    v_code := (100000 + ((get_byte(v_b, 0) * 65536 + get_byte(v_b, 1) * 256 + get_byte(v_b, 2)) % 900000))::text;
    IF NOT public.code_taken(v_code) THEN
      PERFORM set_config('screend.picked_codes',
        coalesce(nullif(current_setting('screend.picked_codes', true), ''), ',') || v_code || ',', true);
      RETURN v_code;
    END IF;
  END LOOP;
  RAISE EXCEPTION 'No free join code. Try again.';
END;
$$;
REVOKE ALL ON FUNCTION public.code_taken(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.new_join_code() FROM PUBLIC, anon, authenticated;

-- create_session calls this for the host and both touch screens.
CREATE OR REPLACE FUNCTION public.new_screen_code()
RETURNS text
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public
AS $$ SELECT public.new_join_code(); $$;

-- create_session: as in 05-tablet-mode.sql, with the class code from new_join_code().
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


-- ── Joining ────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.screen_connect(p_code text, p_role text)
RETURNS TABLE (id uuid, status text, one_screen_mode boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_code text := upper(trim(coalesce(p_code, '')));
BEGIN
  IF p_role NOT IN ('screen1', 'screen2') THEN
    RAISE EXCEPTION 'Unknown screen';
  END IF;
  IF public.too_many_guesses() THEN
    RAISE EXCEPTION 'Too many tries. Wait a few minutes.' USING ERRCODE = '54000';
  END IF;
  -- The current code, or the letter code a renumbered session had before.
  SELECT s.id INTO v_id FROM public.sessions s
   WHERE (CASE WHEN p_role = 'screen1' THEN v_code IN (s.screen1_code, s.screen1_code_was)
               ELSE v_code IN (s.screen2_code, s.screen2_code_was) END)
     AND s.status <> 'ended'
   ORDER BY s.created_at DESC LIMIT 1;
  IF v_id IS NULL THEN
    PERFORM public.note_wrong_guess();
    RETURN;
  END IF;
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

-- What a code typed at /join is: {kind: 'class' | 'screen1' | 'screen2'},
-- or {error: 'not_found' | 'slow'}. It never says which session.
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


-- ── Renumber sessions that have not ended ──────────────────────────────────
-- One code at a time, so each new number sees the ones already given.

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT s.id FROM public.sessions s
            WHERE s.status <> 'ended' AND (s.screen1_code !~ '^[0-9]{6}$' OR s.screen2_code !~ '^[0-9]{6}$')
  LOOP
    UPDATE public.sessions s SET screen1_code_was = s.screen1_code, screen1_code = public.new_join_code()
     WHERE s.id = r.id AND s.screen1_code !~ '^[0-9]{6}$';
    UPDATE public.sessions s SET screen2_code_was = s.screen2_code, screen2_code = public.new_join_code()
     WHERE s.id = r.id AND s.screen2_code !~ '^[0-9]{6}$';
  END LOOP;
END;
$$;

-- Check: every session still running now has number codes (should be 0).
SELECT count(*) AS sessions_still_on_letter_codes
  FROM public.sessions
 WHERE status <> 'ended' AND (screen1_code !~ '^[0-9]{6}$' OR screen2_code !~ '^[0-9]{6}$');

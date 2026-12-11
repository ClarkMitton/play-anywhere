-- Phase 2: one code for the room's touch screens. Safe to run more than once.
-- Needs 19-one-run.sql first (every live session has a class code).
--
-- Clark, 11 Dec 2026: "it should be the same code as default now". A session
-- run with the room's 2 touch screens shows ONE code on the big screen, like a
-- tablet class. Typed at /join on a touch screen, the first one in becomes
-- Screen 1 (Blue) and the second Screen 2 (Red) (Clark: "First in is Screen 1").
-- The screen is then sent to /screen/N with its own screen code, so a reload
-- still uses screen_connect as before. The old screen codes keep working.
--
-- What it changes:
--   resolve_code()   the class code of a room session is {kind: 'screen'}
--                    (a tablet class's code is still 'class'; screen codes as before)
--   screen_join()    new: the class code of a room session -> {role, code} for the
--                    first free screen, marking it connected in one step so two
--                    screens typing at once never get the same one; p_role picks
--                    one when both are taken (the page's "Replace Screen 1/2").
--                    With no code it answers {error: 'no_code'}, so the Host can
--                    tell this script has been run.
--
-- To undo: 20-one-room-code-rollback.sql

CREATE OR REPLACE FUNCTION public.resolve_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_code text := upper(trim(coalesce(p_code, '')));
BEGIN
  IF public.too_many_guesses() THEN RETURN jsonb_build_object('error', 'slow'); END IF;
  -- One room code (script 20): a room session's class code is for its touch screens.
  IF EXISTS (SELECT 1 FROM public.session_join j JOIN public.sessions s ON s.id = j.session_id
              WHERE j.class_code = v_code AND s.status <> 'ended' AND s.mode = 'room') THEN
    RETURN jsonb_build_object('kind', 'screen');
  END IF;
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

-- Returns {role: 'screen1' | 'screen2', code: that screen's code}
-- or {error: 'no_code' | 'not_found' | 'slow' | 'full' | 'one_screen'}.
CREATE OR REPLACE FUNCTION public.screen_join(p_code text, p_role text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_s public.sessions;
  v_role text;
  v_n integer;
BEGIN
  IF p_code IS NULL OR trim(p_code) = '' THEN RETURN jsonb_build_object('error', 'no_code'); END IF;
  IF p_role IS NOT NULL AND p_role NOT IN ('screen1', 'screen2') THEN RAISE EXCEPTION 'Unknown screen'; END IF;
  IF public.too_many_guesses() THEN RETURN jsonb_build_object('error', 'slow'); END IF;
  SELECT s.* INTO v_s FROM public.session_join j JOIN public.sessions s ON s.id = j.session_id
   WHERE j.class_code = trim(p_code) AND s.status <> 'ended' AND s.mode = 'room';
  IF v_s.id IS NULL THEN
    PERFORM public.note_wrong_guess();
    RETURN jsonb_build_object('error', 'not_found');
  END IF;
  -- Touch Screen 2 may not join a lesson already running in one-screen mode.
  IF v_s.one_screen_mode AND v_s.status = 'active' AND coalesce(p_role, 'screen1') = 'screen2' THEN
    RETURN jsonb_build_object('error', 'one_screen');
  END IF;

  IF p_role IS NOT NULL THEN
    -- Replacing a screen that is already in (a new device, a crashed browser).
    v_role := p_role;
    IF v_role = 'screen1' THEN
      UPDATE public.sessions SET screen1_connected = true WHERE id = v_s.id AND NOT screen1_connected;
    ELSE
      UPDATE public.sessions SET screen2_connected = true WHERE id = v_s.id AND NOT screen2_connected;
    END IF;
  ELSE
    -- First in is Screen 1. Each update takes the screen only if it is still
    -- free, so two screens typing at once get one each.
    UPDATE public.sessions SET screen1_connected = true WHERE id = v_s.id AND NOT screen1_connected;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    IF v_n = 1 THEN
      v_role := 'screen1';
    ELSIF NOT (v_s.one_screen_mode AND v_s.status = 'active') THEN
      UPDATE public.sessions SET screen2_connected = true WHERE id = v_s.id AND NOT screen2_connected;
      GET DIAGNOSTICS v_n = ROW_COUNT;
      IF v_n = 1 THEN v_role := 'screen2'; END IF;
    END IF;
    IF v_role IS NULL THEN RETURN jsonb_build_object('error', 'full'); END IF;
  END IF;

  RETURN jsonb_build_object('role', v_role,
    'code', CASE WHEN v_role = 'screen1' THEN v_s.screen1_code ELSE v_s.screen2_code END);
END;
$$;
REVOKE ALL ON FUNCTION public.screen_join(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.screen_join(text, text) TO anon, authenticated;

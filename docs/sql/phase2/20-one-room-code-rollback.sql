-- Undo 20-one-room-code.sql. Safe to run more than once.
-- Puts back resolve_code as in 19-one-run.sql and removes screen_join.
-- The Host then shows the two screen codes again (it checks for screen_join).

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

DROP FUNCTION IF EXISTS public.screen_join(text, text);

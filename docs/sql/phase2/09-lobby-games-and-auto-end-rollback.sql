-- Undoes 09-lobby-games-and-auto-end.sql: functions go back to scripts 01, 06
-- and 07. The lobby columns are dropped (waiting-room scores and start confidence
-- are lost; kept summaries are not touched).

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

CREATE OR REPLACE FUNCTION public.host_heartbeat(p_session uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.can_drive_session(p_session) THEN RETURN; END IF;
  INSERT INTO public.session_heartbeats (session_id, host_seen_at) VALUES (p_session, now())
  ON CONFLICT (session_id) DO UPDATE SET host_seen_at = now();
END;
$$;
REVOKE ALL ON FUNCTION public.host_heartbeat(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.host_heartbeat(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.play_state(p_secret uuid)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_p public.participants;
  v_s public.sessions;
BEGIN
  SELECT * INTO v_p FROM public.participants WHERE secret = p_secret;
  IF v_p.id IS NULL THEN RETURN jsonb_build_object('error', 'unknown'); END IF;
  SELECT * INTO v_s FROM public.sessions WHERE id = v_p.session_id;
  IF v_p.last_seen_at < now() - interval '60 seconds' THEN
    UPDATE public.participants SET last_seen_at = now() WHERE id = v_p.id;
  END IF;
  RETURN jsonb_build_object(
    'session_id', v_s.id,
    'rev', v_s.rev,
    'status', v_s.status,
    'current_slot_index', v_s.current_slot_index,
    'screen1', v_s.state->'slot'->'screen1',
    'screen2', v_s.state->'slot'->'screen2',
    'host_type', v_s.state->'slot'->'host'->>'type',
    'grouping', coalesce(v_s.state->>'tablet_grouping', 'everyone'),
    'screen_delay_secs', coalesce((v_s.state->>'screen_delay_secs')::int, 0),
    'input_paused', coalesce((v_s.state->>'input_paused')::boolean, false),
    'end_check', coalesce((v_s.state->>'end_check')::boolean, false),
    'lobby_taps', v_p.lobby_taps,
    'lesson_title', (SELECT title FROM public.lessons WHERE id = v_s.lesson_id),
    'names_mode', (SELECT names_mode FROM public.session_join WHERE session_id = v_s.id),
    'me', jsonb_build_object('participant_id', v_p.id, 'name', v_p.name, 'icon', v_p.icon, 'team', v_p.team,
                             'pair_no', v_p.pair_no, 'pair_role', v_p.pair_role, 'removed', v_p.removed)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.play_state(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.play_state(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_response(
  p_secret uuid, p_type text, p_data jsonb, p_slot_id uuid DEFAULT NULL, p_role text DEFAULT 'screen1'
)
RETURNS text
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_p public.participants;
  v_s public.sessions;
  v_text text := concat_ws(' ', p_data->>'word', p_data->>'text', p_data->>'thoughts');
  v_free boolean := p_type IN ('word_cloud', 'padlet');
  v_key text := p_data->>'key';
  v_cap integer;
BEGIN
  SELECT * INTO v_p FROM public.participants WHERE secret = p_secret;
  IF v_p.id IS NULL THEN RETURN 'unknown'; END IF;
  IF v_p.removed THEN RETURN 'removed'; END IF;
  SELECT * INTO v_s FROM public.sessions WHERE id = v_p.session_id;
  IF v_s.status IS DISTINCT FROM 'active' THEN RETURN 'not_running'; END IF;
  -- The two end-of-class questions: only while the tutor has opened them, once
  -- each, and only small whole numbers (no free text to check).
  IF p_type = 'end_check' THEN
    IF NOT coalesce((v_s.state->>'end_check')::boolean, false) THEN RETURN 'not_running'; END IF;
    IF EXISTS (SELECT 1 FROM public.responses r WHERE r.participant_id = v_p.id AND r.response_type = 'end_check') THEN
      RETURN 'limit';
    END IF;
    IF jsonb_typeof(p_data->'learned') IS DISTINCT FROM 'number' OR jsonb_typeof(p_data->'enjoyed') IS DISTINCT FROM 'number'
       OR (p_data->>'learned')::numeric NOT BETWEEN 1 AND 5 OR (p_data->>'enjoyed')::numeric NOT BETWEEN 1 AND 3 THEN
      RETURN 'too_long';
    END IF;
    INSERT INTO public.responses (session_id, slot_id, screen_role, response_type, response_data, participant_id, team)
    VALUES (v_s.id, NULL, 'screen1', 'end_check',
            jsonb_build_object('learned', (p_data->>'learned')::int, 'enjoyed', (p_data->>'enjoyed')::int),
            v_p.id, v_p.team);
    RETURN 'ok';
  END IF;
  IF coalesce((v_s.state->>'input_paused')::boolean, false) THEN RETURN 'paused'; END IF;
  IF octet_length(p_data::text) > 4000 OR length(coalesce(p_data->>'word', '')) > 40
     OR length(coalesce(p_data->>'text', '')) > 200 OR length(coalesce(p_data->>'thoughts', '')) > 200 THEN
    INSERT INTO public.moderation_events (session_id, participant_id, kind, text) VALUES (v_s.id, v_p.id, 'too_long', left(v_text, 200));
    RETURN 'too_long';
  END IF;
  IF v_text <> '' AND public.text_is_blocked(v_text) THEN
    INSERT INTO public.moderation_events (session_id, participant_id, kind, text) VALUES (v_s.id, v_p.id, 'blocked_word', left(v_text, 200));
    RETURN 'blocked';
  END IF;
  IF v_text ~* '(https?://|www\.|[a-z0-9-]+\.(com|co|uk|net|org|io|ly|me|tv|gg|xyz)\M)' THEN
    INSERT INTO public.moderation_events (session_id, participant_id, kind, text) VALUES (v_s.id, v_p.id, 'link', left(v_text, 200));
    RETURN 'link';
  END IF;
  IF v_free THEN
    IF EXISTS (SELECT 1 FROM public.responses r
                WHERE r.participant_id = v_p.id AND r.response_type = p_type
                  AND r.created_at > now() - interval '5 seconds') THEN
      RETURN 'wait';
    END IF;
    -- (The cap is worked out first: a CASE ... THEN inside an IF test ends
    -- the test early in PL/pgSQL.)
    v_cap := 2;
    IF p_type = 'word_cloud' THEN v_cap := 3; END IF;
    IF (SELECT count(*) FROM public.responses r
         WHERE r.participant_id = v_p.id AND r.response_type = p_type
           AND r.response_data->>'key' IS NOT DISTINCT FROM v_key) >= v_cap THEN
      INSERT INTO public.moderation_events (session_id, participant_id, kind, text) VALUES (v_s.id, v_p.id, 'rate_limited', left(v_text, 200));
      RETURN 'limit';
    END IF;
  END IF;

  INSERT INTO public.responses (session_id, slot_id, screen_role, response_type, response_data, participant_id, team)
  VALUES (v_s.id, p_slot_id, CASE WHEN p_role = 'screen2' THEN 'screen2' ELSE 'screen1' END,
          p_type, p_data, v_p.id, v_p.team);
  RETURN 'ok';
END;
$$;

REVOKE ALL ON FUNCTION public.submit_response(uuid, text, jsonb, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_response(uuid, text, jsonb, uuid, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.session_summary_extra(p_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'mode', (SELECT mode FROM public.sessions WHERE id = p_id),
    'learners_joined', (SELECT count(*) FROM public.participants WHERE session_id = p_id),
    'learners_removed', (SELECT count(*) FROM public.participants WHERE session_id = p_id AND removed),
    'blocked_attempts', (SELECT count(*) FROM public.moderation_events WHERE session_id = p_id AND kind IN ('blocked_word', 'link')),
    'items_hidden', (SELECT count(*) FROM public.moderation_events WHERE session_id = p_id AND kind = 'hidden_by_tutor'),
    -- How quickly the class arrived after the code appeared (seconds).
    'median_join_secs', (SELECT round(percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM p.joined_at - s.created_at)))
                           FROM public.participants p JOIN public.sessions s ON s.id = p.session_id WHERE p.session_id = p_id),
    'answers_per_learner', (SELECT round(count(*)::numeric / nullif((SELECT count(*) FROM public.participants WHERE session_id = p_id AND NOT removed), 0), 1)
                              FROM public.responses r WHERE r.session_id = p_id AND r.participant_id IS NOT NULL AND r.response_type <> 'end_check'),
    -- The two end-of-class questions: how much was learned (1-5) and how it was (1-3).
    'end_check', (SELECT CASE WHEN count(*) = 0 THEN NULL ELSE jsonb_build_object(
                    'answered', count(*),
                    'learned_avg', round(avg((response_data->>'learned')::numeric), 2),
                    'enjoyed_avg', round(avg((response_data->>'enjoyed')::numeric), 2),
                    'enjoyed_positive', count(*) FILTER (WHERE (response_data->>'enjoyed')::int = 3),
                    'learned_good', count(*) FILTER (WHERE (response_data->>'learned')::int >= 4)) END
                    FROM public.responses WHERE session_id = p_id AND response_type = 'end_check')
  );
$$;

DROP FUNCTION IF EXISTS public.send_lobby(uuid, jsonb);
DROP FUNCTION IF EXISTS public.reset_lobby_scores(uuid);
DROP FUNCTION IF EXISTS public.end_if_host_gone(uuid);
ALTER TABLE public.participants DROP COLUMN IF EXISTS lobby_at;
ALTER TABLE public.participants DROP COLUMN IF EXISTS lobby;

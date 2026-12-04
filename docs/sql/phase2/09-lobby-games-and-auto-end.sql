-- Phase 2: waiting-room games, confidence before and after (distance
-- travelled), and sessions that end themselves. Additive. Safe to run more
-- than once. Run it BEFORE this code is pushed (the code also works without
-- it: the games just do not reach the big screen, and nothing ends itself).
--
-- What it adds:
--   participants.lobby   what a learner did in the waiting room: conf (their
--                        confidence, 1-5, asked before any game), tot (This or
--                        That picks), and best scores for snake, dino, flappy.
--   send_lobby()         tablets report those. Checked: small whole numbers,
--                        known keys only, scores only go up, at most two a second.
--   play_state()         also returns lobby_game (the tutor's choice, kept in
--                        the session's state; 'none' for no game), lobby_round
--                        (goes up when the tutor resets the scores) and the
--                        learner's own lobby.
--   reset_lobby_scores() the tutor's Reset scores (confidence is kept).
--   submit_response()    the end-of-class questions may include confidence (1-5).
--   session_summary_extra() the kept summary records confidence at the start
--                        and the end and how it changed (key 'distance').
--   end_if_host_gone()   ends a session when its Host page has not been heard
--                        from for 30 minutes (closed, PC off or asleep). Called
--                        by play_rev (every screen's poll), play_state, and now
--                        and then by any open Host's heartbeat for every session.
--
-- To undo: 09-lobby-games-and-auto-end-rollback.sql

ALTER TABLE public.participants ADD COLUMN IF NOT EXISTS lobby jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.participants ADD COLUMN IF NOT EXISTS lobby_at timestamptz;

-- ── Sessions end themselves ────────────────────────────────────────────────

-- Ends one session (or, with NULL, every session) whose Host page has gone
-- quiet for 30 minutes. A session whose Host never reported (an old page)
-- is left to the 14-hour rule in housekeeping.
CREATE OR REPLACE FUNCTION public.end_if_host_gone(p_session_id uuid)
RETURNS integer
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_n integer;
BEGIN
  UPDATE public.sessions s SET status = 'ended', ended_at = now()
   WHERE s.status IN ('waiting', 'active')
     AND (p_session_id IS NULL OR s.id = p_session_id)
     AND EXISTS (SELECT 1 FROM public.session_heartbeats h
                  WHERE h.session_id = s.id AND h.host_seen_at < now() - interval '30 minutes');
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END;
$$;
REVOKE ALL ON FUNCTION public.end_if_host_gone(uuid) FROM PUBLIC, anon, authenticated;

-- The screens' poll also notices a Host that has gone away.
CREATE OR REPLACE FUNCTION public.play_rev(p_session_id uuid)
RETURNS TABLE (rev bigint, status text)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.end_if_host_gone(p_session_id);
  RETURN QUERY SELECT s.rev, s.status FROM public.sessions s WHERE s.id = p_session_id;
END;
$$;
REVOKE ALL ON FUNCTION public.play_rev(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.play_rev(uuid) TO anon, authenticated;

-- Any open Host page sweeps every session now and then (one call in ten).
CREATE OR REPLACE FUNCTION public.host_heartbeat(p_session uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.can_drive_session(p_session) THEN RETURN; END IF;
  INSERT INTO public.session_heartbeats (session_id, host_seen_at) VALUES (p_session, now())
  ON CONFLICT (session_id) DO UPDATE SET host_seen_at = now();
  IF random() < 0.1 THEN PERFORM public.end_if_host_gone(NULL); END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.host_heartbeat(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.host_heartbeat(uuid) TO authenticated;

-- ── The waiting room ───────────────────────────────────────────────────────

-- The tutor's "Reset scores": clears game scores and picks so the class can
-- compete again. Confidence answers are kept.
CREATE OR REPLACE FUNCTION public.reset_lobby_scores(p_session uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.can_drive_session(p_session) THEN RAISE EXCEPTION 'Not your class.' USING ERRCODE = '42501'; END IF;
  UPDATE public.participants
     SET lobby = lobby - 'snake' - 'dino' - 'flappy' - 'tot', lobby_taps = 0
   WHERE session_id = p_session;
END;
$$;
REVOKE ALL ON FUNCTION public.reset_lobby_scores(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reset_lobby_scores(uuid) TO authenticated;

-- Returns 'ok', or 'wait' (too fast), 'closed' (lesson started), 'bad' or 'unknown'.
CREATE OR REPLACE FUNCTION public.send_lobby(p_secret uuid, p_patch jsonb)
RETURNS text
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_p public.participants;
  v_status text;
  v_new jsonb;
  v_key text;
  v_val jsonb;
  v_n numeric;
BEGIN
  SELECT * INTO v_p FROM public.participants WHERE secret = p_secret;
  IF v_p.id IS NULL OR v_p.removed THEN RETURN 'unknown'; END IF;
  IF v_p.lobby_at > now() - interval '500 milliseconds' THEN RETURN 'wait'; END IF;
  SELECT status INTO v_status FROM public.sessions WHERE id = v_p.session_id;
  IF p_patch IS NULL OR jsonb_typeof(p_patch) <> 'object' OR octet_length(p_patch::text) > 600 THEN RETURN 'bad'; END IF;
  v_new := v_p.lobby;
  FOR v_key, v_val IN SELECT * FROM jsonb_each(p_patch) LOOP
    IF v_key = 'conf' THEN
      -- Confidence may still be given just after the lesson starts (late joiners).
      IF v_status = 'ended' THEN RETURN 'closed'; END IF;
      IF jsonb_typeof(v_val) <> 'number' THEN RETURN 'bad'; END IF;
      v_n := (v_val #>> '{}')::numeric;
      IF v_n NOT IN (1, 2, 3, 4, 5) THEN RETURN 'bad'; END IF;
      v_new := v_new || jsonb_build_object('conf', v_n::int);
    ELSIF v_key = 'tot' THEN
      IF v_status IS DISTINCT FROM 'waiting' THEN RETURN 'closed'; END IF;
      IF jsonb_typeof(v_val) <> 'object' THEN RETURN 'bad'; END IF;
      IF EXISTS (SELECT 1 FROM jsonb_each(v_val) e
                  WHERE e.key !~ '^[0-9]{1,2}$' OR e.value NOT IN ('"a"'::jsonb, '"b"'::jsonb)) THEN RETURN 'bad'; END IF;
      v_new := v_new || jsonb_build_object('tot', coalesce(v_new->'tot', '{}'::jsonb) || v_val);
    ELSIF v_key IN ('snake', 'dino', 'flappy') THEN
      IF v_status IS DISTINCT FROM 'waiting' THEN RETURN 'closed'; END IF;
      IF jsonb_typeof(v_val) <> 'number' THEN RETURN 'bad'; END IF;
      v_n := floor((v_val #>> '{}')::numeric);
      IF v_n < 0 OR v_n > 99999 THEN RETURN 'bad'; END IF;
      -- A best score only goes up.
      v_new := v_new || jsonb_build_object(v_key, greatest(coalesce((v_new->>v_key)::numeric, 0), v_n)::int);
    ELSE
      RETURN 'bad';
    END IF;
  END LOOP;
  UPDATE public.participants SET lobby = v_new, lobby_at = now(), last_seen_at = now() WHERE id = v_p.id;
  RETURN 'ok';
END;
$$;
REVOKE ALL ON FUNCTION public.send_lobby(uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.send_lobby(uuid, jsonb) TO anon, authenticated;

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
  PERFORM public.end_if_host_gone(v_p.session_id);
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
    'lobby_game', coalesce(v_s.state->>'lobby_game', 'star'),
    'lobby_round', coalesce((v_s.state->>'lobby_round')::int, 0),
    'lobby', v_p.lobby,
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
    -- Optional third answer: confidence again (1-5), to compare with the
    -- waiting room's confidence check (distance travelled).
    IF p_data ? 'confidence' AND (jsonb_typeof(p_data->'confidence') IS DISTINCT FROM 'number'
       OR (p_data->>'confidence')::numeric NOT BETWEEN 1 AND 5) THEN
      RETURN 'too_long';
    END IF;
    INSERT INTO public.responses (session_id, slot_id, screen_role, response_type, response_data, participant_id, team)
    VALUES (v_s.id, NULL, 'screen1', 'end_check',
            jsonb_build_object('learned', (p_data->>'learned')::int, 'enjoyed', (p_data->>'enjoyed')::int)
              || CASE WHEN p_data ? 'confidence' THEN jsonb_build_object('confidence', (p_data->>'confidence')::int) ELSE '{}'::jsonb END,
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
                    FROM public.responses WHERE session_id = p_id AND response_type = 'end_check'),
    -- Distance travelled: confidence in the waiting room (participants.lobby
    -- conf, 1-5) against confidence at the end (end_check confidence), for the
    -- learners who answered both.
    -- Named 'distance': session_summary() already has a 'confidence' key (the lesson's own confidence slides).
    'distance', (SELECT CASE WHEN count(*) = 0 THEN NULL ELSE jsonb_build_object(
                     'both', count(*),
                     'start_avg', round(avg(c.start_conf), 2),
                     'end_avg', round(avg(c.end_conf), 2),
                     'change_avg', round(avg(c.end_conf - c.start_conf), 2),
                     'went_up', count(*) FILTER (WHERE c.end_conf > c.start_conf),
                     'same', count(*) FILTER (WHERE c.end_conf = c.start_conf),
                     'went_down', count(*) FILTER (WHERE c.end_conf < c.start_conf)) END
                     FROM (
                       SELECT (p.lobby->>'conf')::numeric AS start_conf,
                              (SELECT (r.response_data->>'confidence')::numeric FROM public.responses r
                                WHERE r.participant_id = p.id AND r.response_type = 'end_check'
                                  AND r.response_data ? 'confidence'
                                ORDER BY r.created_at DESC LIMIT 1) AS end_conf
                         FROM public.participants p
                        WHERE p.session_id = p_id AND p.lobby ? 'conf'
                     ) c WHERE c.end_conf IS NOT NULL),
    'distance_start_only', (SELECT count(*) FROM public.participants WHERE session_id = p_id AND lobby ? 'conf')
  );
$$;

-- Check after running:
--   select public.send_lobby(gen_random_uuid(), '{"conf": 3}');   -- unknown
--   select public.end_if_host_gone(NULL);                         -- how many forgotten sessions it just ended

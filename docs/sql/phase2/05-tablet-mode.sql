-- Phase 2, package 5a: tablet mode (join by class code, follow the lesson,
-- answer, and the misuse controls). Additive. Safe to run more than once.
-- Run it BEFORE package 5's code is pushed.
--
-- What it adds:
--   sessions.mode           'room' (Host + two touch screens) or 'tablet'.
--   lessons.delivery        what a lesson is made for: 'room', 'tablet' or 'both'.
--   slots.tablet_grouping   'everyone' now; 'teams' and 'pairs' come later.
--   session_join            the 6-digit class code of a tablet session, plus
--                           Lock (no new joiners) and the names setting.
--   participants            one row per tablet in a class: name, picture, team,
--                           pair, removed. Each gets a private secret on joining.
--   responses.participant_id / team / hidden
--   blocked_words           the word list, edited by admins; used by tablets
--                           before sending and by the database after.
--   moderation_events       blocked words, links, too fast, hidden and removed,
--                           with who; deleted with the class's answers.
--   join_session(), play_state(), submit_response(), rename_participant(),
--   remove_participant(), lock_session(), set_names_mode(), hide_response(),
--   and create_session() with a mode (it now also returns the class code).
--
-- To undo: 05-tablet-mode-rollback.sql

-- ── Columns ────────────────────────────────────────────────────────────────

ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'room';
ALTER TABLE public.lessons ADD COLUMN IF NOT EXISTS delivery text NOT NULL DEFAULT 'room';
ALTER TABLE public.slots ADD COLUMN IF NOT EXISTS tablet_grouping text NOT NULL DEFAULT 'everyone';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sessions_mode_check') THEN
    ALTER TABLE public.sessions ADD CONSTRAINT sessions_mode_check CHECK (mode IN ('room', 'tablet'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lessons_delivery_check') THEN
    ALTER TABLE public.lessons ADD CONSTRAINT lessons_delivery_check CHECK (delivery IN ('room', 'tablet', 'both'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'slots_tablet_grouping_check') THEN
    ALTER TABLE public.slots ADD CONSTRAINT slots_tablet_grouping_check CHECK (tablet_grouping IN ('everyone', 'teams', 'pairs'));
  END IF;
END $$;

-- ── Class codes ────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.session_join (
  session_id uuid PRIMARY KEY REFERENCES public.sessions(id) ON DELETE CASCADE,
  class_code text NOT NULL,
  locked boolean NOT NULL DEFAULT false,
  -- 'choose': learners get a name and may type their first name instead.
  -- 'auto': given names only (for a class that misuses typed names).
  names_mode text NOT NULL DEFAULT 'choose' CHECK (names_mode IN ('choose', 'auto')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS session_join_code_key ON public.session_join (class_code);
ALTER TABLE public.session_join ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "drivers read join" ON public.session_join;
CREATE POLICY "drivers read join" ON public.session_join FOR SELECT TO authenticated
  USING (public.can_drive_session(session_id));

-- When a class ends its code is freed for reuse.
CREATE OR REPLACE FUNCTION public.sessions_free_class_code()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'ended' AND OLD.status <> 'ended' THEN
    DELETE FROM public.session_join WHERE session_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS sessions_free_class_code ON public.sessions;
CREATE TRIGGER sessions_free_class_code AFTER UPDATE OF status ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION public.sessions_free_class_code();

-- ── Learners in a class ────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  device_id uuid NOT NULL,
  secret uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  icon text NOT NULL,
  join_no integer NOT NULL,
  team text NOT NULL CHECK (team IN ('blue', 'red')),
  pair_no integer NOT NULL,
  pair_role text NOT NULL CHECK (pair_role IN ('a', 'b')),
  device_label text,
  removed boolean NOT NULL DEFAULT false,
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, device_id),
  UNIQUE (session_id, join_no)
);
CREATE UNIQUE INDEX IF NOT EXISTS participants_secret_key ON public.participants (secret);
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "drivers read participants" ON public.participants;
CREATE POLICY "drivers read participants" ON public.participants FOR SELECT TO authenticated
  USING (public.can_drive_session(session_id));
-- No write policies: only the functions below change this table.

ALTER TABLE public.responses ADD COLUMN IF NOT EXISTS participant_id uuid REFERENCES public.participants(id) ON DELETE SET NULL;
ALTER TABLE public.responses ADD COLUMN IF NOT EXISTS team text;
ALTER TABLE public.responses ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS idx_responses_participant ON public.responses (participant_id, created_at DESC);

-- ── Words and misuse ───────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.blocked_words (
  word text PRIMARY KEY,
  -- true: also blocked inside longer words ("iamafucker"). Only for 4+ letters.
  inside boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.blocked_words ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anyone reads blocked words" ON public.blocked_words;
CREATE POLICY "anyone reads blocked words" ON public.blocked_words FOR SELECT USING (true);
DROP POLICY IF EXISTS "admins manage blocked words" ON public.blocked_words;
CREATE POLICY "admins manage blocked words" ON public.blocked_words FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Seeded from src/lib/profanity.ts. ("gay" is in that list and blocks
-- ordinary sentences; Clark to decide. Delete the row to allow it.)
INSERT INTO public.blocked_words (word) VALUES
  ('fuck'), ('fucker'), ('fucking'), ('shit'), ('shite'), ('bitch'), ('bastard'), ('bollocks'),
  ('cunt'), ('twat'), ('wanker'), ('prick'), ('dick'), ('cock'), ('arse'), ('ass'), ('asshole'),
  ('piss'), ('damn'), ('crap'), ('slut'), ('whore'), ('faggot'), ('fag'), ('nigger'), ('nigga'),
  ('retard'), ('retarded'), ('gay')
ON CONFLICT DO NOTHING;

-- Same rules as checkProfanity in src/lib/profanity.ts: common letter swaps
-- (4->a, 1->i, 0->o, 3->e, 5->s, 7->t), whole words, and words of 4+ letters
-- hidden inside longer ones.
CREATE OR REPLACE FUNCTION public.text_is_blocked(p_text text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH n AS (SELECT translate(lower(coalesce(p_text, '')), '@4!1|03' || chr(36) || '57', 'aaiiioesst') AS t)
  SELECT EXISTS (
    SELECT 1 FROM public.blocked_words b, n
     WHERE b.word = ANY (regexp_split_to_array(n.t, '[^a-z]+'))
        OR (b.inside AND length(b.word) >= 4 AND position(b.word IN n.t) > 0)
  );
$$;

CREATE TABLE IF NOT EXISTS public.moderation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  participant_id uuid REFERENCES public.participants(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('blocked_word', 'rate_limited', 'link', 'too_long', 'hidden_by_tutor', 'removed_by_tutor')),
  text text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS moderation_events_session ON public.moderation_events (session_id, created_at DESC);
ALTER TABLE public.moderation_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "drivers read moderation" ON public.moderation_events;
CREATE POLICY "drivers read moderation" ON public.moderation_events FOR SELECT TO authenticated
  USING (public.can_drive_session(session_id));

-- ── Friendly names ─────────────────────────────────────────────────────────

-- A name not yet used in this class, e.g. "Brave Otter". The animal is also
-- the picture (the app maps it to an emoji). 48 x 48 = 2,304 combinations.
CREATE OR REPLACE FUNCTION public.pick_name(p_session uuid)
RETURNS TABLE (name text, icon text)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  adjectives constant text[] := ARRAY['Brave','Bright','Calm','Clever','Cosy','Daring','Eager','Fancy','Gentle','Golden',
    'Happy','Jolly','Kind','Lucky','Lively','Mighty','Neat','Nimble','Patient','Plucky','Proud','Quick','Quiet','Rapid',
    'Shiny','Smart','Snappy','Speedy','Steady','Sunny','Swift','Tidy','Wise','Witty','Zesty','Bold','Cheery','Breezy',
    'Chirpy','Dapper','Frosty','Glowing','Hearty','Merry','Peppy','Spry','Sparky','Super'];
  animals constant text[] := ARRAY['Otter','Fox','Panda','Tiger','Owl','Koala','Penguin','Lion','Dolphin','Rabbit',
    'Turtle','Zebra','Giraffe','Hedgehog','Badger','Squirrel','Llama','Whale','Parrot','Frog','Bee','Butterfly','Octopus',
    'Elephant','Monkey','Camel','Kangaroo','Seal','Bear','Wolf','Deer','Duck','Swan','Crab','Shark','Snail','Hamster',
    'Horse','Cat','Dog','Chick','Unicorn','Dragon','Lobster','Hippo','Rhino','Peacock','Flamingo'];
  v_name text;
  v_icon text;
BEGIN
  FOR i IN 1..60 LOOP
    v_icon := animals[1 + floor(random() * array_length(animals, 1))::int];
    v_name := adjectives[1 + floor(random() * array_length(adjectives, 1))::int] || ' ' || v_icon;
    IF NOT EXISTS (SELECT 1 FROM public.participants p WHERE p.session_id = p_session AND p.name = v_name) THEN
      RETURN QUERY SELECT v_name, v_icon;
      RETURN;
    END IF;
  END LOOP;
  RETURN QUERY SELECT v_name || ' ' || (1 + floor(random() * 90))::int, v_icon;
END;
$$;
REVOKE ALL ON FUNCTION public.pick_name(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.clean_typed_name(p_name text)
RETURNS text LANGUAGE sql IMMUTABLE
AS $$
  SELECT nullif(left(regexp_replace(regexp_replace(trim(coalesce(p_name, '')), '[^A-Za-zÀ-ɏ'' -]', '', 'g'), '\s+', ' ', 'g'), 20), '');
$$;

-- ── Starting a session, now with a mode ────────────────────────────────────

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

-- ── Joining ────────────────────────────────────────────────────────────────

-- Returns the learner's details and private secret, or { error: reason }.
-- Reasons: off, not_found, locked, full, removed.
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

-- Everything a tablet needs to show the current slide. { error: 'unknown' }
-- if the secret is not recognised.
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
    'lesson_title', (SELECT title FROM public.lessons WHERE id = v_s.lesson_id),
    'names_mode', (SELECT names_mode FROM public.session_join WHERE session_id = v_s.id),
    'me', jsonb_build_object('participant_id', v_p.id, 'name', v_p.name, 'icon', v_p.icon, 'team', v_p.team,
                             'pair_no', v_p.pair_no, 'pair_role', v_p.pair_role, 'removed', v_p.removed)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.play_state(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.play_state(uuid) TO anon, authenticated;

-- ── Answers from tablets ───────────────────────────────────────────────────

-- The only way a tablet sends an answer. Returns 'ok' or why not:
-- unknown, removed, not_running, paused, too_long, blocked, link, wait, limit.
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

-- In a tablet session every answer must come through submit_response.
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

CREATE OR REPLACE FUNCTION public.rename_participant(p_secret uuid, p_name text)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_p public.participants;
  v_name text := public.clean_typed_name(p_name);
BEGIN
  SELECT * INTO v_p FROM public.participants WHERE secret = p_secret;
  IF v_p.id IS NULL OR v_p.removed THEN RETURN jsonb_build_object('error', 'unknown'); END IF;
  IF (SELECT names_mode FROM public.session_join WHERE session_id = v_p.session_id) = 'auto' THEN
    RETURN jsonb_build_object('error', 'auto_only');
  END IF;
  IF v_name IS NULL THEN RETURN jsonb_build_object('error', 'empty'); END IF;
  IF public.text_is_blocked(v_name) THEN
    INSERT INTO public.moderation_events (session_id, participant_id, kind, text) VALUES (v_p.session_id, v_p.id, 'blocked_word', v_name);
    RETURN jsonb_build_object('error', 'blocked');
  END IF;
  UPDATE public.participants SET name = v_name WHERE id = v_p.id;
  RETURN jsonb_build_object('name', v_name);
END;
$$;
REVOKE ALL ON FUNCTION public.rename_participant(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rename_participant(uuid, text) TO anon, authenticated;

-- ── Tutor controls ─────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.remove_participant(p_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_session uuid;
BEGIN
  SELECT session_id INTO v_session FROM public.participants WHERE id = p_id;
  IF v_session IS NULL OR NOT public.can_drive_session(v_session) THEN
    RAISE EXCEPTION 'Not your class.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.participants SET removed = true WHERE id = p_id;
  UPDATE public.responses SET hidden = true WHERE participant_id = p_id;
  INSERT INTO public.moderation_events (session_id, participant_id, kind) VALUES (v_session, p_id, 'removed_by_tutor');
END;
$$;

-- Gives a learner a new friendly name (for a typed name that should not stay).
CREATE OR REPLACE FUNCTION public.reset_participant_name(p_id uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_session uuid; v_name text; v_icon text;
BEGIN
  SELECT session_id INTO v_session FROM public.participants WHERE id = p_id;
  IF v_session IS NULL OR NOT public.can_drive_session(v_session) THEN
    RAISE EXCEPTION 'Not your class.' USING ERRCODE = '42501';
  END IF;
  SELECT n.name, n.icon INTO v_name, v_icon FROM public.pick_name(v_session) n;
  UPDATE public.participants SET name = v_name, icon = v_icon WHERE id = p_id;
  RETURN v_name;
END;
$$;

CREATE OR REPLACE FUNCTION public.lock_session(p_session uuid, p_locked boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.can_drive_session(p_session) THEN RAISE EXCEPTION 'Not your class.' USING ERRCODE = '42501'; END IF;
  UPDATE public.session_join SET locked = p_locked WHERE session_id = p_session;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_names_mode(p_session uuid, p_mode text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.can_drive_session(p_session) THEN RAISE EXCEPTION 'Not your class.' USING ERRCODE = '42501'; END IF;
  UPDATE public.session_join SET names_mode = p_mode WHERE session_id = p_session;
END;
$$;

CREATE OR REPLACE FUNCTION public.hide_response(p_id uuid, p_hidden boolean DEFAULT true)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_session uuid; v_participant uuid;
BEGIN
  SELECT session_id, participant_id INTO v_session, v_participant FROM public.responses WHERE id = p_id;
  IF v_session IS NULL OR NOT public.can_drive_session(v_session) THEN
    RAISE EXCEPTION 'Not your class.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.responses SET hidden = p_hidden WHERE id = p_id;
  IF p_hidden THEN
    INSERT INTO public.moderation_events (session_id, participant_id, kind) VALUES (v_session, v_participant, 'hidden_by_tutor');
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.remove_participant(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reset_participant_name(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.lock_session(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_names_mode(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.hide_response(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remove_participant(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_participant_name(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lock_session(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_names_mode(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hide_response(uuid, boolean) TO authenticated;

-- ── Clean-up: learners and misuse records go with the class's answers ──────

CREATE OR REPLACE FUNCTION public.housekeeping_finish(p_clear uuid[], p_remove uuid[], p_report jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  DELETE FROM public.responses
   WHERE session_id = ANY (p_clear)
     AND session_id IN (SELECT id FROM public.sessions WHERE summary IS NOT NULL AND kind = 'live');
  DELETE FROM public.moderation_events
   WHERE session_id = ANY (p_clear)
     AND session_id IN (SELECT id FROM public.sessions WHERE summary IS NOT NULL AND kind = 'live');
  DELETE FROM public.participants
   WHERE session_id = ANY (p_clear)
     AND session_id IN (SELECT id FROM public.sessions WHERE summary IS NOT NULL AND kind = 'live');
  UPDATE public.sessions SET state = '{}'::jsonb, cleared_at = now()
   WHERE id = ANY (p_clear) AND summary IS NOT NULL AND kind = 'live';
  DELETE FROM public.sessions WHERE id = ANY (p_remove) AND kind IN ('preview', 'test');
  UPDATE public.app_settings SET last_housekeeping_at = now(), last_housekeeping = p_report;
END;
$$;
REVOKE ALL ON FUNCTION public.housekeeping_finish(uuid[], uuid[], jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.housekeeping_finish(uuid[], uuid[], jsonb) TO service_role;

-- Summaries also count learners who joined and misuse (counts only).
CREATE OR REPLACE FUNCTION public.session_summary_extra(p_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'mode', (SELECT mode FROM public.sessions WHERE id = p_id),
    'learners_joined', (SELECT count(*) FROM public.participants WHERE session_id = p_id),
    'learners_removed', (SELECT count(*) FROM public.participants WHERE session_id = p_id AND removed),
    'blocked_attempts', (SELECT count(*) FROM public.moderation_events WHERE session_id = p_id AND kind IN ('blocked_word', 'link')),
    'items_hidden', (SELECT count(*) FROM public.moderation_events WHERE session_id = p_id AND kind = 'hidden_by_tutor')
  );
$$;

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

  UPDATE public.sessions SET status = 'ended', ended_at = coalesce(ended_at, now())
   WHERE status IN ('waiting', 'active') AND created_at < now() - interval '14 hours';
  GET DIAGNOSTICS v_ended = ROW_COUNT;

  UPDATE public.sessions SET summary = public.session_summary(id) || public.session_summary_extra(id)
   WHERE id IN (SELECT id FROM public.sessions
                 WHERE status = 'ended' AND summary IS NULL AND kind = 'live'
                 ORDER BY created_at LIMIT p_limit);
  GET DIAGNOSTICS v_summarised = ROW_COUNT;

  RETURN jsonb_build_object(
    'ended', v_ended,
    'summarised', v_summarised,
    'keep_days', v_keep,
    'clear', coalesce((SELECT jsonb_agg(id) FROM (
        SELECT id FROM public.sessions
         WHERE kind = 'live' AND status = 'ended' AND summary IS NOT NULL AND cleared_at IS NULL
           AND coalesce(ended_at, created_at) < now() - make_interval(days => v_keep)
         ORDER BY created_at LIMIT p_limit) t), '[]'::jsonb),
    'remove', coalesce((SELECT jsonb_agg(id) FROM (
        SELECT id FROM public.sessions
         WHERE kind IN ('preview', 'test') AND created_at < now() - interval '1 day'
         ORDER BY created_at LIMIT p_limit) t), '[]'::jsonb)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.housekeeping_prepare(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.housekeeping_prepare(integer) TO service_role;

-- Check after running:
--   select count(*) from public.blocked_words;              -- 29
--   select public.text_is_blocked('sh1t'), public.text_is_blocked('hello');   -- true, false
--   select * from public.pick_name(gen_random_uuid());       -- a name like "Brave Otter"

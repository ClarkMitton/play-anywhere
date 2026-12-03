-- Phase 2, package 8: the control room and day plans in the database.
-- Additive. Safe to run more than once. The code also works without it (the
-- Host keeps its plan in the browser as before and /control says this script
-- is missing).
--
-- What it adds:
--   session_plans          a room's day plan, so the control room can see and
--                          change it. The Host page is still the clock: it
--                          re-reads the plan every 60 seconds. `version` goes
--                          up on every save, so the Host only takes a plan
--                          that is newer than the one it already has.
--   session_heartbeats     the Host page says "still open" every 30 seconds,
--                          so the control room can show "Host page closed".
--                          A table of its own on purpose: it is not in the
--                          realtime publication and never touches the
--                          session row (which would wake every screen).
--   save_session_plan()    saves a plan (the session's tutor or an admin).
--   host_heartbeat()       the Host page's "still open".
--   control_room()         one call for /control: every room, what is running
--                          in it, and the live sessions with no room. Admins only.
--   control_end_session()  ends a session from the control room. Admins only.
--
-- Joining can be locked from the control room with the existing lock_session().
--
-- To undo: 07-control-room-rollback.sql

-- ── Day plans ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.session_plans (
  session_id uuid PRIMARY KEY REFERENCES public.sessions(id) ON DELETE CASCADE,
  plan jsonb NOT NULL DEFAULT '{"steps": []}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
ALTER TABLE public.session_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "drivers read plans" ON public.session_plans;
CREATE POLICY "drivers read plans" ON public.session_plans FOR SELECT TO authenticated
  USING (public.can_drive_session(session_id));
-- No write policies: plans are saved through save_session_plan().

CREATE OR REPLACE FUNCTION public.save_session_plan(p_session uuid, p_plan jsonb)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_version integer;
BEGIN
  IF NOT public.can_drive_session(p_session) THEN
    RAISE EXCEPTION 'Not your session.' USING ERRCODE = '42501';
  END IF;
  IF p_plan IS NULL OR jsonb_typeof(p_plan) <> 'object' OR jsonb_typeof(p_plan -> 'steps') <> 'array' THEN
    RAISE EXCEPTION 'A plan needs a list of steps.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_plan -> 'steps') > 40 OR length(p_plan::text) > 20000 THEN
    RAISE EXCEPTION 'That plan is too long.' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.session_plans (session_id, plan, version, updated_at, updated_by)
  VALUES (p_session, p_plan, 1, now(), auth.uid())
  ON CONFLICT (session_id) DO UPDATE
    SET plan = EXCLUDED.plan,
        version = public.session_plans.version + 1,
        updated_at = now(),
        updated_by = auth.uid()
  RETURNING version INTO v_version;
  RETURN v_version;
END;
$$;
REVOKE ALL ON FUNCTION public.save_session_plan(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_session_plan(uuid, jsonb) TO authenticated;

-- ── Host page heartbeat ────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.session_heartbeats (
  session_id uuid PRIMARY KEY REFERENCES public.sessions(id) ON DELETE CASCADE,
  host_seen_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.session_heartbeats ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "drivers read heartbeats" ON public.session_heartbeats;
CREATE POLICY "drivers read heartbeats" ON public.session_heartbeats FOR SELECT TO authenticated
  USING (public.can_drive_session(session_id));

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

-- ── The control room ───────────────────────────────────────────────────────

-- Every active room with what is running in it now (live sessions only:
-- previews and tests are left out), plus live sessions started with no room.
CREATE OR REPLACE FUNCTION public.control_room()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501';
  END IF;

  WITH live AS (
    SELECT s.id, s.room_id, s.lesson_id, s.owner_id, s.status, s.mode, s.created_at,
           s.current_slot_index
      FROM public.sessions s
     WHERE s.status IN ('waiting', 'active')
       AND s.kind = 'live'
       -- A session left open for days is not "running now".
       AND s.created_at > now() - interval '18 hours'
  ),
  rows AS (
    SELECT l.room_id,
           jsonb_build_object(
             'id', l.id,
             'status', l.status,
             'mode', l.mode,
             'started_at', l.created_at,
             'slide', coalesce(l.current_slot_index, 0) + 1,
             'slides', (SELECT count(*) FROM public.slots sl WHERE sl.lesson_id = l.lesson_id),
             'lesson_id', l.lesson_id,
             'lesson', (SELECT le.title FROM public.lessons le WHERE le.id = l.lesson_id),
             'tutor', (SELECT coalesce(nullif(trim(p.display_name), ''), split_part(p.email, '@', 1))
                         FROM public.profiles p WHERE p.id = l.owner_id),
             'learners', (SELECT count(*) FROM public.participants pa WHERE pa.session_id = l.id AND NOT pa.removed),
             'class_code', (SELECT j.class_code FROM public.session_join j WHERE j.session_id = l.id),
             'locked', (SELECT j.locked FROM public.session_join j WHERE j.session_id = l.id),
             'blocked', (SELECT count(*) FROM public.moderation_events m
                          WHERE m.session_id = l.id AND m.kind IN ('blocked_word', 'link', 'too_long', 'rate_limited')),
             'host_seen_at', (SELECT h.host_seen_at FROM public.session_heartbeats h WHERE h.session_id = l.id),
             'plan', (SELECT sp.plan FROM public.session_plans sp WHERE sp.session_id = l.id)
           ) AS session,
           l.created_at
      FROM live l
  )
  SELECT jsonb_build_object(
    'now', now(),
    'rooms', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'id', r.id, 'name', r.name, 'kind', r.kind,
               'sessions', coalesce((SELECT jsonb_agg(x.session ORDER BY x.created_at DESC)
                                       FROM rows x WHERE x.room_id = r.id), '[]'::jsonb))
             ORDER BY r.name)
        FROM public.rooms r WHERE r.active), '[]'::jsonb),
    'no_room', coalesce((
      SELECT jsonb_agg(x.session ORDER BY x.created_at DESC)
        FROM rows x
       WHERE x.room_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = x.room_id AND r.active)
    ), '[]'::jsonb)
  ) INTO v;
  RETURN v;
END;
$$;
REVOKE ALL ON FUNCTION public.control_room() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.control_room() TO authenticated;

-- Ends a session from the control room. The Host page and the screens see the
-- change through the session row as usual; the class code is freed by the
-- existing trigger.
CREATE OR REPLACE FUNCTION public.control_end_session(p_session uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.sessions SET status = 'ended', ended_at = now()
   WHERE id = p_session AND status <> 'ended';
END;
$$;
REVOKE ALL ON FUNCTION public.control_end_session(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.control_end_session(uuid) TO authenticated;

-- Check (the SQL runner is not signed in, so control_room() itself says
-- "Admins only." there; open /control as an admin instead):
--   select count(*) from public.session_plans;        -- 0 until a plan is saved
--   select count(*) from public.session_heartbeats;   -- one per Host page open since

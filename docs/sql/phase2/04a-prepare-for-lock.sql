-- Phase 2, package 4, part A: new pieces the locked app needs. Additive only.
-- Run it BEFORE package 4's code is pushed. Nothing is locked yet.
--
--   screen_connect()     touch screens say "connected" through this, so they no
--                        longer need to be allowed to change session rows.
--   can_drive_session()  true for the tutor who started a session, or an admin.
--   session-uploads      new bucket for whiteboard drawings: 1 MB JPEGs, only
--                        into the folder of a running session; deleted by
--                        housekeeping with the session's other answers.
--
-- Then push, check a lesson runs, and run 04b-lock-the-doors.sql.

-- ── Touch screens: connect without being able to change anything else ──────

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

-- Who may change a session: the tutor who started it, or an admin.
CREATE OR REPLACE FUNCTION public.can_drive_session(p_session_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_admin() OR EXISTS (
    SELECT 1 FROM public.sessions s
     WHERE s.id = p_session_id AND s.owner_id = auth.uid() AND public.is_staff());
$$;
REVOKE ALL ON FUNCTION public.can_drive_session(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_drive_session(uuid) TO authenticated;

-- ── storage: session-uploads (whiteboard drawings) ─────────────────────────

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('session-uploads', 'session-uploads', true, 1048576, ARRAY['image/jpeg'])
ON CONFLICT (id) DO UPDATE
  SET public = true, file_size_limit = 1048576, allowed_mime_types = ARRAY['image/jpeg'];

DROP POLICY IF EXISTS "read session uploads" ON storage.objects;
CREATE POLICY "read session uploads" ON storage.objects FOR SELECT
  USING (bucket_id = 'session-uploads');
DROP POLICY IF EXISTS "add drawings to a running session" ON storage.objects;
CREATE POLICY "add drawings to a running session" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'session-uploads'
    AND EXISTS (SELECT 1 FROM public.sessions s
                 WHERE s.id::text = (storage.foldername(name))[1] AND s.status = 'active')
  );
-- No update or delete policy: only housekeeping (service key) removes them.

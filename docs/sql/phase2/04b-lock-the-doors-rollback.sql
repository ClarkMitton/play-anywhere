-- Undoes 04b-lock-the-doors.sql: puts back the open policies from before.
-- Only for an emergency (a room cannot run); it re-opens everything to anyone
-- holding the public key. The session-uploads bucket and its files are kept.

DROP POLICY IF EXISTS "admins write lessons" ON public.lessons;
CREATE POLICY "anyone write lessons" ON public.lessons FOR INSERT WITH CHECK (true);
CREATE POLICY "anyone update lessons" ON public.lessons FOR UPDATE USING (true);
CREATE POLICY "anyone delete lessons" ON public.lessons FOR DELETE USING (true);

DROP POLICY IF EXISTS "admins write slots" ON public.slots;
CREATE POLICY "anyone write slots" ON public.slots FOR INSERT WITH CHECK (true);
CREATE POLICY "anyone update slots" ON public.slots FOR UPDATE USING (true);
CREATE POLICY "anyone delete slots" ON public.slots FOR DELETE USING (true);

DROP POLICY IF EXISTS "drivers update sessions" ON public.sessions;
DROP POLICY IF EXISTS "admins delete sessions" ON public.sessions;
CREATE POLICY "anyone write sessions" ON public.sessions FOR INSERT WITH CHECK (true);
CREATE POLICY "anyone update sessions" ON public.sessions FOR UPDATE USING (true);
CREATE POLICY "anyone delete sessions" ON public.sessions FOR DELETE USING (true);

DROP POLICY IF EXISTS "drivers read responses" ON public.responses;
CREATE POLICY "anyone read responses" ON public.responses FOR SELECT USING (true);

DROP POLICY IF EXISTS "admins manage lesson-media" ON storage.objects;
DROP POLICY IF EXISTS "add lesson pictures and sound" ON storage.objects;
CREATE POLICY "public upload lesson-media" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'lesson-media');
CREATE POLICY "public update lesson-media" ON storage.objects FOR UPDATE USING (bucket_id = 'lesson-media');
CREATE POLICY "public delete lesson-media" ON storage.objects FOR DELETE USING (bucket_id = 'lesson-media');

-- 04a's pieces (screen_connect, can_drive_session, the session-uploads bucket)
-- stay in place: the app uses them either way.

-- Undo 18-private-drawings.sql: anyone can list the drawings folder again
-- (the policy as in 04a-prepare-for-lock.sql).

DROP POLICY IF EXISTS "read session uploads" ON storage.objects;
CREATE POLICY "read session uploads" ON storage.objects FOR SELECT
  USING (bucket_id = 'session-uploads');

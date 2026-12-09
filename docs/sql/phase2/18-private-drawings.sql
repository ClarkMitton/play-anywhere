-- Phase 2: nobody can list the class drawings folder. Safe to run more than once.
-- Needs 04a-prepare-for-lock.sql first.
--
-- Found on 9 Dec 2026 while checking table photos for data protection: the
-- session-uploads bucket (whiteboard drawings from the touch screens and
-- tablets) had a read policy for everyone, so anyone with the app's public
-- key could list every class's folder and open every drawing still waiting
-- for clean-up (about 7 days after the class).
--
-- What changes: the read policy goes. Nothing else.
-- What still works:
--   * Drawings show on the big screen as before: the bucket stays public, so a
--     drawing opens from its own long, unguessable address, which only the
--     class's answers hold (and those are readable only by the class's tutor
--     or an admin).
--   * Touch screens and tablets still send drawings (that is the insert
--     policy, unchanged).
--   * Housekeeping still deletes them (it uses the service key).
-- What stops: listing the folder, and downloading through the storage API
-- without the address.
--
-- To undo: 18-private-drawings-rollback.sql

DROP POLICY IF EXISTS "read session uploads" ON storage.objects;

-- Check (should return no rows):
--   select policyname from pg_policies
--    where schemaname = 'storage' and tablename = 'objects' and policyname = 'read session uploads';

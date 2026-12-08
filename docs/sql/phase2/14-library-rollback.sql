-- Undo 14-library.sql. The library still opens: it treats a missing list as
-- "nothing printed" and hides "Most run this term".
-- ai_notes.printables was never changed, so the old paths are still there.
-- Files already moved into lesson-media stay in storage.

DROP FUNCTION IF EXISTS public.library_run_counts(timestamptz);
ALTER TABLE public.lessons DROP COLUMN IF EXISTS printed_resources;

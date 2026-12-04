-- Undoes 08-lesson-files.sql. Files already emailed stop working; lessons they
-- sent to tutors with accounts stay sent (remove those on the Admin page, Send tab).
-- Then re-run, from earlier scripts: can_run_lesson (03), can_drive_session (04a)
-- and control_room (07), and, if 04b has been run, its "drivers update sessions" policy.
DROP POLICY IF EXISTS "file runners read rooms" ON public.rooms;
DROP FUNCTION IF EXISTS public.lesson_file_stop(uuid);
DROP FUNCTION IF EXISTS public.lesson_file_open(uuid, text);
DROP FUNCTION IF EXISTS public.lesson_file_make(uuid);
DROP FUNCTION IF EXISTS public.runner_name_for(uuid);
DROP TABLE IF EXISTS public.file_runners;
DROP FUNCTION IF EXISTS public.is_file_runner(uuid);
DROP TABLE IF EXISTS public.lesson_files;

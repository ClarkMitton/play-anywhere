-- Undoes 10-session-course.sql. Then re-run control_room() from 08-lesson-files.sql.
DROP FUNCTION IF EXISTS public.set_session_course(uuid, text, text);
ALTER TABLE public.sessions DROP COLUMN IF EXISTS course_code;
ALTER TABLE public.sessions DROP COLUMN IF EXISTS department;

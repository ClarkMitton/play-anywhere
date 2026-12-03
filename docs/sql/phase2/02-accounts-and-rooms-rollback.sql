-- Undoes 02-accounts-and-rooms.sql and 02b-first-admins.sql's roles.
-- Staff accounts themselves (auth.users) are left in place; delete them in
-- Lovable's user list if you want them gone.
-- After this the package 2 code cannot sign anyone in: push the previous
-- version of the app first.

DROP FUNCTION IF EXISTS public.create_session(uuid, text, uuid);
DROP FUNCTION IF EXISTS public.new_screen_code();
DROP FUNCTION IF EXISTS public.can_run_lesson(uuid);
DROP FUNCTION IF EXISTS public.password_changed();
DROP FUNCTION IF EXISTS public.my_account();
ALTER TABLE public.sessions DROP COLUMN IF EXISTS room_id;
ALTER TABLE public.sessions DROP COLUMN IF EXISTS owner_id;
DROP TABLE IF EXISTS public.lesson_assignments;
DROP TABLE IF EXISTS public.rooms;
DROP TABLE IF EXISTS public.profiles;
DROP FUNCTION IF EXISTS public.is_staff();
DROP FUNCTION IF EXISTS public.is_admin();
DROP FUNCTION IF EXISTS public.has_role(uuid, text);
DROP TABLE IF EXISTS public.user_roles;

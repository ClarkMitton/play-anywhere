-- Undoes 07-control-room.sql. Day plans saved in the database are lost; each
-- Host page still has its own copy in the browser.

DROP FUNCTION IF EXISTS public.control_end_session(uuid);
DROP FUNCTION IF EXISTS public.control_room();
DROP FUNCTION IF EXISTS public.host_heartbeat(uuid);
DROP FUNCTION IF EXISTS public.save_session_plan(uuid, jsonb);
DROP TABLE IF EXISTS public.session_heartbeats;
DROP TABLE IF EXISTS public.session_plans;

-- Undoes 06-waiting-room-and-feedback.sql. Push the previous app version first.
-- Re-run the play_state, submit_response and session_summary_extra blocks from
-- 05-tablet-mode.sql afterwards to put the earlier versions back.
DROP FUNCTION IF EXISTS public.send_lobby_taps(uuid, integer);
ALTER TABLE public.participants DROP COLUMN IF EXISTS lobby_taps;

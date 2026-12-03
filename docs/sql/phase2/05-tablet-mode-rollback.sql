-- Undoes 05-tablet-mode.sql. Push the previous app version first. Learners,
-- class codes and misuse records are deleted; room lessons are unaffected.

DROP FUNCTION IF EXISTS public.session_summary_extra(uuid);
DROP FUNCTION IF EXISTS public.hide_response(uuid, boolean);
DROP FUNCTION IF EXISTS public.set_names_mode(uuid, text);
DROP FUNCTION IF EXISTS public.lock_session(uuid, boolean);
DROP FUNCTION IF EXISTS public.reset_participant_name(uuid);
DROP FUNCTION IF EXISTS public.remove_participant(uuid);
DROP FUNCTION IF EXISTS public.rename_participant(uuid, text);
DROP FUNCTION IF EXISTS public.submit_response(uuid, text, jsonb, uuid, text);
DROP FUNCTION IF EXISTS public.play_state(uuid);
DROP FUNCTION IF EXISTS public.join_session(text, uuid, text);
DROP FUNCTION IF EXISTS public.clean_typed_name(text);
DROP FUNCTION IF EXISTS public.pick_name(uuid);
DROP TABLE IF EXISTS public.moderation_events;
DROP FUNCTION IF EXISTS public.text_is_blocked(text);
DROP TABLE IF EXISTS public.blocked_words;
ALTER TABLE public.responses DROP COLUMN IF EXISTS hidden;
ALTER TABLE public.responses DROP COLUMN IF EXISTS team;
ALTER TABLE public.responses DROP COLUMN IF EXISTS participant_id;
DROP TABLE IF EXISTS public.participants;
DROP TRIGGER IF EXISTS sessions_free_class_code ON public.sessions;
DROP FUNCTION IF EXISTS public.sessions_free_class_code();
DROP TABLE IF EXISTS public.session_join;
ALTER TABLE public.slots DROP COLUMN IF EXISTS tablet_grouping;
ALTER TABLE public.lessons DROP COLUMN IF EXISTS delivery;
-- sessions.mode is kept (create_session below still writes it).
-- Then re-run the create_session, responses_guard, housekeeping_prepare and
-- housekeeping_finish blocks from 03-cleanup-summaries-usage.sql, after:
DROP FUNCTION IF EXISTS public.create_session(uuid, text, uuid, text);

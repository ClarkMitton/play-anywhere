-- Transcripts already read, so a video is never paid for twice (Clark, 9 Dec
-- 2026: the free transcript credits are small and monthly). Read and written
-- only by the lesson-agent function through the service key: row level security
-- is on and there are no policies, so nobody else can see it.
-- Safe to run again. Without this table the clip search still works, with no saving.

create table if not exists public.video_transcripts (
  video_id text primary key,
  -- The timed transcript, as the lesson agent reads it. Null when the video has no captions.
  transcript text,
  has_captions boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.video_transcripts enable row level security;

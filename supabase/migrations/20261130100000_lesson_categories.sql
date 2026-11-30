-- Lesson categories (ESOL, SEND, Library, Tutorials, Other) and levels
-- (Pre-entry, Entry 1, Entry 2 & 3). Levels only apply to ESOL and SEND.
-- Safe to run more than once; existing choices are never overwritten.
ALTER TABLE public.lessons ADD COLUMN IF NOT EXISTS category text;
ALTER TABLE public.lessons ADD COLUMN IF NOT EXISTS level text;

UPDATE public.lessons SET category = 'ESOL' WHERE category IS NULL AND title ILIKE '%ESOL%';
UPDATE public.lessons SET category = 'SEND' WHERE category IS NULL AND title ~* '\mSEND\M';

UPDATE public.lessons SET level = 'Pre-entry'   WHERE level IS NULL AND category IN ('ESOL','SEND') AND title ILIKE '%Pre-entry%';
UPDATE public.lessons SET level = 'Entry 1'     WHERE level IS NULL AND category IN ('ESOL','SEND') AND title ILIKE '%Entry 1%';
UPDATE public.lessons SET level = 'Entry 2 & 3' WHERE level IS NULL AND category IN ('ESOL','SEND') AND (title ILIKE '%Entry 2%' OR title ILIKE '%Entry 3%');

ALTER TABLE public.tournaments
ADD COLUMN IF NOT EXISTS is_draft boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_tournaments_is_draft ON public.tournaments(is_draft);

UPDATE public.tournaments
SET is_draft = true
WHERE cloned_from_id IS NOT NULL;

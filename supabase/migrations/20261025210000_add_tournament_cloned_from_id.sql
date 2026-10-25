-- Add cloned_from_id column to track source tournament when cloning
ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS cloned_from_id uuid REFERENCES public.tournaments(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_tournaments_cloned_from_id ON public.tournaments(cloned_from_id);

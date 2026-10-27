-- Link tournaments to the club that hosts them
ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS club_id UUID REFERENCES public.clubs(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_tournaments_club_id ON public.tournaments(club_id);

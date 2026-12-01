ALTER TABLE public.tournaments
ADD COLUMN IF NOT EXISTS ask_darts_at_double boolean NOT NULL DEFAULT false;

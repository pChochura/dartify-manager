-- Add game rules: maximum turns per leg and starter resolver
ALTER TABLE public.tournaments
ADD COLUMN IF NOT EXISTS max_turns_per_leg integer DEFAULT NULL,
ADD COLUMN IF NOT EXISTS who_starts_resolver boolean NOT NULL DEFAULT false;

ALTER TABLE public.matches
ADD COLUMN IF NOT EXISTS starter_player_id uuid REFERENCES public.players(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS max_turns_per_leg integer DEFAULT NULL;

-- Add player1_average and player2_average to matches table for broadcast scoreboards
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS player1_average numeric(5,2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS player2_average numeric(5,2) DEFAULT NULL;

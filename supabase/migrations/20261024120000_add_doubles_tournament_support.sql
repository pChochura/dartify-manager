-- Migration: 20261024120000_add_doubles_tournament_support.sql
-- Add support for 2v2 doubles tournaments, rotation rules, and participant pairing

-- 1. Tournament level settings
ALTER TABLE public.tournaments
ADD COLUMN IF NOT EXISTS team_format text NOT NULL DEFAULT 'singles'
  CHECK (team_format IN ('singles', 'doubles')),
ADD COLUMN IF NOT EXISTS doubles_registration_mode text NOT NULL DEFAULT 'pairs_only'
  CHECK (doubles_registration_mode IN ('pairs_only', 'open_individuals')),
ADD COLUMN IF NOT EXISTS doubles_rotation_mode text NOT NULL DEFAULT 'leg_reset'
  CHECK (doubles_rotation_mode IN ('leg_reset', 'continuous'));

-- 2. Teammate metadata and pairing status on players (participants)
ALTER TABLE public.players
ADD COLUMN IF NOT EXISTS team_name text DEFAULT NULL,
ADD COLUMN IF NOT EXISTS team_player1_name text DEFAULT NULL,
ADD COLUMN IF NOT EXISTS team_player2_name text DEFAULT NULL,
ADD COLUMN IF NOT EXISTS team_player1_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS team_player2_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS is_unpaired boolean NOT NULL DEFAULT false;

-- 3. Live active thrower slot on matches (1 for Member A, 2 for Member B)
ALTER TABLE public.matches
ADD COLUMN IF NOT EXISTS current_thrower_slot smallint NOT NULL DEFAULT 1
  CHECK (current_thrower_slot IN (1, 2));

-- 4. Individual throw attribution on throws
ALTER TABLE public.throws
ADD COLUMN IF NOT EXISTS thrower_slot smallint DEFAULT 1
  CHECK (thrower_slot IN (1, 2));

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_tournaments_team_format ON public.tournaments(team_format);
CREATE INDEX IF NOT EXISTS idx_players_is_unpaired ON public.players(tournament_id, is_unpaired);
CREATE INDEX IF NOT EXISTS idx_players_team_user1 ON public.players(team_player1_user_id) WHERE team_player1_user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_players_team_user2 ON public.players(team_player2_user_id) WHERE team_player2_user_id IS NOT NULL;

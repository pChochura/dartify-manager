-- Add support for multi-division tournaments and automated consolation (lucky loser) brackets
ALTER TABLE tournaments
  ADD COLUMN IF NOT EXISTS parent_tournament_id UUID REFERENCES tournaments(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS division_name TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS is_consolation BOOLEAN DEFAULT FALSE NOT NULL,
  ADD COLUMN IF NOT EXISTS consolation_source_id UUID REFERENCES tournaments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_boards INT[] DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_tournaments_parent_id ON tournaments(parent_tournament_id);

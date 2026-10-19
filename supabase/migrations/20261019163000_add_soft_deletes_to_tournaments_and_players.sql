-- Add soft deletes support to tournaments and players for data safety & reversible operations
ALTER TABLE tournaments
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;

ALTER TABLE players
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_tournaments_deleted_at ON tournaments(deleted_at);
CREATE INDEX IF NOT EXISTS idx_players_deleted_at ON players(deleted_at);

ALTER TABLE players DROP CONSTRAINT IF EXISTS unique_nickname_per_tournament;
CREATE UNIQUE INDEX IF NOT EXISTS unique_nickname_per_tournament ON players(tournament_id, nickname) WHERE deleted_at IS NULL;


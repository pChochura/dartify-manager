-- Add tournament scheduling (start date & check-in deadline) and late registration policy
ALTER TABLE tournaments
  ADD COLUMN IF NOT EXISTS starts_at TIMESTAMP WITH TIME ZONE DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS check_in_deadline TIMESTAMP WITH TIME ZONE DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS allow_late_registration BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_tournaments_starts_at ON tournaments(starts_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_tournaments_check_in_deadline ON tournaments(check_in_deadline) WHERE deleted_at IS NULL;

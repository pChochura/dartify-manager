-- Add soft deletes support to leagues for data safety & reversible operations
ALTER TABLE leagues
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_leagues_deleted_at ON leagues(deleted_at);

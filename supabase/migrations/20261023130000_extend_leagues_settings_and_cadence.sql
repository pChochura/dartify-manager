-- Migration: Extend Leagues and Seasons with Guest Policy, Approval, and Proposed Rounds Cadence

ALTER TABLE leagues
ADD COLUMN IF NOT EXISTS allow_guests BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS requires_approval BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE league_seasons
ADD COLUMN IF NOT EXISTS schedule_cadence TEXT NOT NULL DEFAULT 'weekly',
ADD COLUMN IF NOT EXISTS cadence_day_of_week INTEGER DEFAULT 5,
ADD COLUMN IF NOT EXISTS cadence_time TEXT DEFAULT '19:00',
ADD COLUMN IF NOT EXISTS proposed_rounds JSONB NOT NULL DEFAULT '[]'::jsonb;

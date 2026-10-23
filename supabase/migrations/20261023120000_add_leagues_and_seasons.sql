-- Migration: Add Leagues, League Seasons, and League Participants
-- Aligns with multi-stage circuit and season league architecture

-- 1. Create leagues table
CREATE TABLE IF NOT EXISTS leagues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organizer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    club_id UUID REFERENCES clubs(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    logo_url TEXT,
    format TEXT NOT NULL DEFAULT 'circuit',
    is_private BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Create league_seasons table
CREATE TABLE IF NOT EXISTS league_seasons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    league_id UUID NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    starts_at DATE,
    ends_at DATE,
    total_rounds INTEGER NOT NULL DEFAULT 10,
    best_n_rounds INTEGER,
    qualification_cutoff INTEGER,
    points_scheme JSONB NOT NULL DEFAULT '{
      "placements": {"winner": 25, "runner_up": 18, "semifinals": 15, "quarterfinals": 10, "round_of_16": 6, "round_of_32": 3, "group_stage": 1, "participant": 1},
      "bonuses": {"count180": 1, "highCheckout100Plus": 1, "bestThreeDartAvg": 2, "attendance": 1}
    }'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(league_id, slug)
);

-- 3. Create league_participants table
CREATE TABLE IF NOT EXISTS league_participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    season_id UUID NOT NULL REFERENCES league_seasons(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    display_name TEXT NOT NULL,
    avatar_url TEXT,
    club_id UUID REFERENCES clubs(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(season_id, display_name)
);

-- 4. Extend tournaments table to link into a league season and round
ALTER TABLE tournaments
ADD COLUMN IF NOT EXISTS league_season_id UUID REFERENCES league_seasons(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS round_number INTEGER;

-- 5. Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_leagues_organizer ON leagues(organizer_id);
CREATE INDEX IF NOT EXISTS idx_leagues_club ON leagues(club_id);
CREATE INDEX IF NOT EXISTS idx_league_seasons_league ON league_seasons(league_id);
CREATE INDEX IF NOT EXISTS idx_league_participants_season ON league_participants(season_id);
CREATE INDEX IF NOT EXISTS idx_league_participants_user ON league_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_tournaments_league_season ON tournaments(league_season_id);

-- 6. Row Level Security (RLS)
ALTER TABLE leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE league_seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE league_participants ENABLE ROW LEVEL SECURITY;

-- Public can view non-private leagues; organizers can view their own
CREATE POLICY "Public leagues viewable by everyone" ON leagues
    FOR SELECT USING (is_private = false OR organizer_id = auth.uid());

CREATE POLICY "Organizers manage their leagues" ON leagues
    FOR ALL USING (organizer_id = auth.uid());

-- Public can view seasons of accessible leagues
CREATE POLICY "Seasons viewable if league accessible" ON league_seasons
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM leagues 
            WHERE leagues.id = league_seasons.league_id 
            AND (leagues.is_private = false OR leagues.organizer_id = auth.uid())
        )
    );

CREATE POLICY "Organizers manage seasons" ON league_seasons
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM leagues 
            WHERE leagues.id = league_seasons.league_id 
            AND leagues.organizer_id = auth.uid()
        )
    );

-- Participants viewable by everyone
CREATE POLICY "Participants viewable by everyone" ON league_participants
    FOR SELECT USING (true);

CREATE POLICY "Organizers manage participants" ON league_participants
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM league_seasons
            JOIN leagues ON leagues.id = league_seasons.league_id
            WHERE league_seasons.id = league_participants.season_id
            AND leagues.organizer_id = auth.uid()
        )
    );

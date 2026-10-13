-- Migration: Add player accounts, user_id linking, and profile extensions

ALTER TABLE public.players 
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_players_user_id ON public.players(user_id);
CREATE INDEX IF NOT EXISTS idx_players_tournament_user ON public.players(tournament_id, user_id);

-- Extend profiles table with player-specific fields
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS nickname TEXT,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS club TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT;

-- RLS policies for player entries
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'players' AND policyname = 'Users can view their own player entries'
  ) THEN
    CREATE POLICY "Users can view their own player entries"
      ON public.players FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'players' AND policyname = 'Users can claim unlinked player entries'
  ) THEN
    CREATE POLICY "Users can claim unlinked player entries"
      ON public.players FOR UPDATE
      TO authenticated
      USING (user_id IS NULL OR user_id = auth.uid())
      WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

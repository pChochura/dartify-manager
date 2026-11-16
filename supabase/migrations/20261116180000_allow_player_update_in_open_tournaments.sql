-- Migration: Allow public/players to update their registration details or soft-delete (leave) in open tournaments

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'players' AND policyname = 'Public update players in open tournaments'
  ) THEN
    CREATE POLICY "Public update players in open tournaments"
      ON public.players FOR UPDATE
      TO public
      USING (
        EXISTS (
          SELECT 1 FROM public.tournaments
          WHERE tournaments.id = players.tournament_id
            AND tournaments.status = 'open'
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.tournaments
          WHERE tournaments.id = players.tournament_id
            AND tournaments.status = 'open'
        )
      );
  END IF;
END $$;

-- Objects that existed in the original project but were never captured in migrations.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'throws'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.throws;
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_players_tournament_status
  ON public.players USING btree (tournament_id, check_in_status);

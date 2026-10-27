-- Keep matches.player1_average / player2_average in sync with the throws table, so the averages
-- reach realtime subscribers (TV scoreboard) in the same event as the score and cover every
-- write path (record, undo, edit, reset). Mirrors calculatePlayerLiveStats: mean points per visit,
-- rounded to one decimal, 0 when the player has no throws.
CREATE OR REPLACE FUNCTION public.refresh_match_averages(p_match_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.matches m
  SET
    player1_average = COALESCE((
      SELECT round(avg(t.points_scored)::numeric, 1)
      FROM public.throws t
      WHERE t.match_id = m.id AND t.player_id = m.player1_id
    ), 0),
    player2_average = COALESCE((
      SELECT round(avg(t.points_scored)::numeric, 1)
      FROM public.throws t
      WHERE t.match_id = m.id AND t.player_id = m.player2_id
    ), 0)
  WHERE m.id = p_match_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.throws_refresh_match_averages()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.refresh_match_averages(OLD.match_id);
    RETURN OLD;
  END IF;
  PERFORM public.refresh_match_averages(NEW.match_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS throws_refresh_match_averages ON public.throws;
CREATE TRIGGER throws_refresh_match_averages
  AFTER INSERT OR UPDATE OF points_scored, player_id OR DELETE ON public.throws
  FOR EACH ROW EXECUTE FUNCTION public.throws_refresh_match_averages();

-- Make sure the tables the TV scoreboard listens to are published to realtime.
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['matches', 'boards', 'players', 'tournaments', 'ads'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END;
$$;

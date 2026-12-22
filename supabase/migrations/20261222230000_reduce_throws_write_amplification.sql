-- Every sync of a match looked its throws up with a sequential scan, and the averages were
-- recalculated once per written row. Index the lookup and recalculate once per statement instead.
CREATE INDEX IF NOT EXISTS idx_throws_match_id ON public.throws USING btree (match_id);

-- Same averages as before (mean points per visit, one decimal, 0 without throws), but the match row
-- is only written when a value changes, so realtime subscribers get no redundant events.
CREATE OR REPLACE FUNCTION public.refresh_match_averages(p_match_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.matches m
  SET player1_average = fresh.player1_average,
      player2_average = fresh.player2_average
  FROM (
    SELECT
      target.id,
      COALESCE(round(avg(t.points_scored) FILTER (WHERE t.player_id = target.player1_id), 1), 0) AS player1_average,
      COALESCE(round(avg(t.points_scored) FILTER (WHERE t.player_id = target.player2_id), 1), 0) AS player2_average
    FROM public.matches target
    LEFT JOIN public.throws t ON t.match_id = target.id
    WHERE target.id = p_match_id
    GROUP BY target.id
  ) fresh
  WHERE m.id = fresh.id
    AND (m.player1_average, m.player2_average)
      IS DISTINCT FROM (fresh.player1_average, fresh.player2_average);
END;
$$;

-- Statement-level: `changed_throws` holds every row the statement inserted or deleted.
CREATE OR REPLACE FUNCTION public.throws_refresh_match_averages()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.refresh_match_averages(changed.match_id)
  FROM (SELECT DISTINCT match_id FROM changed_throws ORDER BY match_id) changed;
  RETURN NULL;
END;
$$;

-- Updates only matter when a column feeding the averages actually changed.
CREATE OR REPLACE FUNCTION public.throws_refresh_match_averages_on_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.refresh_match_averages(changed.match_id)
  FROM (
    SELECT DISTINCT affected.match_id
    FROM new_throws n
    JOIN old_throws o ON o.id = n.id
    CROSS JOIN LATERAL (VALUES (o.match_id), (n.match_id)) AS affected (match_id)
    WHERE (o.match_id, o.player_id, o.points_scored)
      IS DISTINCT FROM (n.match_id, n.player_id, n.points_scored)
    ORDER BY affected.match_id
  ) changed;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS throws_refresh_match_averages ON public.throws;
DROP TRIGGER IF EXISTS throws_refresh_match_averages_insert ON public.throws;
DROP TRIGGER IF EXISTS throws_refresh_match_averages_update ON public.throws;
DROP TRIGGER IF EXISTS throws_refresh_match_averages_delete ON public.throws;

-- Transition tables require one trigger per event.
CREATE TRIGGER throws_refresh_match_averages_insert
  AFTER INSERT ON public.throws
  REFERENCING NEW TABLE AS changed_throws
  FOR EACH STATEMENT EXECUTE FUNCTION public.throws_refresh_match_averages();

CREATE TRIGGER throws_refresh_match_averages_update
  AFTER UPDATE ON public.throws
  REFERENCING OLD TABLE AS old_throws NEW TABLE AS new_throws
  FOR EACH STATEMENT EXECUTE FUNCTION public.throws_refresh_match_averages_on_update();

CREATE TRIGGER throws_refresh_match_averages_delete
  AFTER DELETE ON public.throws
  REFERENCING OLD TABLE AS changed_throws
  FOR EACH STATEMENT EXECUTE FUNCTION public.throws_refresh_match_averages();

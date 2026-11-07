-- Allow tournaments.organizer_id to be nullable for ad-hoc matches
ALTER TABLE public.tournaments ALTER COLUMN organizer_id DROP NOT NULL;

-- Allow bracket_type 'adhoc'
ALTER TABLE public.tournaments DROP CONSTRAINT IF EXISTS tournaments_bracket_type_check;
ALTER TABLE public.tournaments ADD CONSTRAINT tournaments_bracket_type_check 
  CHECK (bracket_type = ANY (ARRAY['single_elimination'::text, 'double_elimination'::text, 'round_robin'::text, 'groups'::text, 'adhoc'::text]));

-- RLS policies for adhoc tournaments
DROP POLICY IF EXISTS "Allow creating adhoc tournaments" ON public.tournaments;
CREATE POLICY "Allow creating adhoc tournaments" ON public.tournaments 
  FOR INSERT WITH CHECK (bracket_type = 'adhoc');

DROP POLICY IF EXISTS "Allow updating adhoc tournaments" ON public.tournaments;
CREATE POLICY "Allow updating adhoc tournaments" ON public.tournaments 
  FOR UPDATE USING (bracket_type = 'adhoc');

DROP POLICY IF EXISTS "Allow deleting adhoc tournaments" ON public.tournaments;
CREATE POLICY "Allow deleting adhoc tournaments" ON public.tournaments 
  FOR DELETE USING (bracket_type = 'adhoc');

-- RLS policies for adhoc matches
DROP POLICY IF EXISTS "Allow creating adhoc matches" ON public.matches;
CREATE POLICY "Allow creating adhoc matches" ON public.matches 
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tournaments 
      WHERE tournaments.id = matches.tournament_id 
        AND tournaments.bracket_type = 'adhoc'
    )
  );

DROP POLICY IF EXISTS "Allow deleting adhoc matches" ON public.matches;
CREATE POLICY "Allow deleting adhoc matches" ON public.matches 
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.tournaments 
      WHERE tournaments.id = matches.tournament_id 
        AND tournaments.bracket_type = 'adhoc'
    )
  );

-- RLS policies for adhoc players
DROP POLICY IF EXISTS "Allow creating adhoc players" ON public.players;
CREATE POLICY "Allow creating adhoc players" ON public.players 
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tournaments 
      WHERE tournaments.id = players.tournament_id 
        AND tournaments.bracket_type = 'adhoc'
    )
  );

DROP POLICY IF EXISTS "Allow updating adhoc players" ON public.players;
CREATE POLICY "Allow updating adhoc players" ON public.players 
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.tournaments 
      WHERE tournaments.id = players.tournament_id 
        AND tournaments.bracket_type = 'adhoc'
    )
  );

DROP POLICY IF EXISTS "Allow deleting adhoc players" ON public.players;
CREATE POLICY "Allow deleting adhoc players" ON public.players 
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.tournaments 
      WHERE tournaments.id = players.tournament_id 
        AND tournaments.bracket_type = 'adhoc'
    )
  );

-- Atomic creation function for ad-hoc matches
CREATE OR REPLACE FUNCTION public.create_adhoc_match(
  p_game_mode text,
  p_legs_to_win integer,
  p_player1_name text,
  p_player1_user_id uuid,
  p_player2_name text,
  p_player2_user_id uuid,
  p_starter_choice text DEFAULT 'p1',
  p_is_bot boolean DEFAULT false,
  p_bot_level integer DEFAULT 3
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tournament_id uuid;
  v_p1_id uuid;
  v_p2_id uuid;
  v_match_id uuid;
  v_starter_id uuid;
  v_initial_score integer;
  v_effective_game_mode text;
  v_organizer_id uuid;
BEGIN
  IF p_game_mode = '301' THEN
    v_initial_score := 301;
    v_effective_game_mode := '301';
  ELSIF p_game_mode = '701' THEN
    v_initial_score := 701;
    v_effective_game_mode := '701';
  ELSIF p_game_mode LIKE 'cricket%' THEN
    v_initial_score := 0;
    v_effective_game_mode := p_game_mode;
  ELSE
    v_initial_score := 501;
    v_effective_game_mode := '501';
  END IF;

  v_tournament_id := gen_random_uuid();
  v_p1_id := gen_random_uuid();
  v_p2_id := gen_random_uuid();
  v_match_id := gen_random_uuid();
  v_organizer_id := auth.uid();

  IF p_starter_choice = 'p2' THEN
    v_starter_id := v_p2_id;
  ELSIF p_starter_choice = 'random' AND random() < 0.5 THEN
    v_starter_id := v_p2_id;
  ELSE
    v_starter_id := v_p1_id;
  END IF;

  -- 1. Insert tournament
  INSERT INTO public.tournaments (
    id,
    organizer_id,
    public_slug,
    name,
    status,
    bracket_type,
    boards_count,
    max_players,
    game_mode,
    legs_to_win,
    is_private
  ) VALUES (
    v_tournament_id,
    v_organizer_id,
    'adhoc-' || substr(v_match_id::text, 1, 8),
    'Ad-Hoc Match',
    'in_progress',
    'adhoc',
    1,
    2,
    CASE WHEN p_game_mode LIKE 'cricket%' THEN 'cricket' ELSE v_effective_game_mode END,
    p_legs_to_win,
    true
  );

  -- 2. Insert Player 1
  INSERT INTO public.players (
    id,
    tournament_id,
    nickname,
    user_id,
    checked_in,
    fee_paid
  ) VALUES (
    v_p1_id,
    v_tournament_id,
    COALESCE(NULLIF(trim(p_player1_name), ''), 'Player 1'),
    p_player1_user_id,
    true,
    true
  );

  -- 3. Insert Player 2
  INSERT INTO public.players (
    id,
    tournament_id,
    nickname,
    user_id,
    checked_in,
    fee_paid,
    registration_data
  ) VALUES (
    v_p2_id,
    v_tournament_id,
    COALESCE(NULLIF(trim(p_player2_name), ''), 'Player 2'),
    p_player2_user_id,
    true,
    true,
    CASE WHEN p_is_bot THEN jsonb_build_object('is_bot', true, 'bot_level', p_bot_level) ELSE NULL END
  );

  -- 4. Insert Match
  INSERT INTO public.matches (
    id,
    tournament_id,
    round,
    match_order,
    player1_id,
    player2_id,
    starter_player_id,
    current_turn_player_id,
    current_thrower_slot,
    status,
    game_mode,
    legs_to_win,
    player1_score,
    player2_score,
    player1_legs_won,
    player2_legs_won,
    current_leg,
    started_at
  ) VALUES (
    v_match_id,
    v_tournament_id,
    1,
    1,
    v_p1_id,
    v_p2_id,
    v_starter_id,
    v_starter_id,
    CASE WHEN v_starter_id = v_p2_id THEN 2 ELSE 1 END,
    'in_progress',
    v_effective_game_mode,
    p_legs_to_win,
    v_initial_score,
    v_initial_score,
    0,
    0,
    1,
    now()
  );

  RETURN jsonb_build_object(
    'match_id', v_match_id,
    'tournament_id', v_tournament_id,
    'player1_id', v_p1_id,
    'player2_id', v_p2_id,
    'starter_id', v_starter_id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_adhoc_match TO authenticated, anon;

import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@/types/database';

export type PlayerRow = Database['public']['Tables']['players']['Row'];
export type TournamentRow = Database['public']['Tables']['tournaments']['Row'];
export type BoardRow = Database['public']['Tables']['boards']['Row'];
export type MatchRow = Database['public']['Tables']['matches']['Row'];
export type MatchInsert = Database['public']['Tables']['matches']['Insert'];

export interface GenerateBracketOptions {
  shuffleSeeds?: boolean;
}

export interface BracketDimensions {
  playerCount: number;
  bracketSize: number;
  totalRounds: number;
  byes: number;
  competingInR1: number;
  matchesInR1: number;
}

export interface GeneratedBracketData {
  dimensions: BracketDimensions;
  matches: MatchInsert[];
  boardUpdates: Array<{ id: string; status: 'active' | 'idle'; current_match_id: string | null }>;
  playerUpdates?: Array<{ id: string; seed_number: number }>;
}

/**
 * Returns the default starting score for a given game mode.
 */
export function getStartingScore(gameMode: string): number {
  switch (gameMode) {
    case '301':
      return 301;
    case '701':
      return 701;
    case 'cricket':
      return 0;
    case '501':
    default:
      return 501;
  }
}

/**
 * Computes the bracket geometry and metric dimensions for N players.
 */
export function calculateBracketDimensions(playerCount: number): BracketDimensions {
  if (playerCount < 2) {
    throw new Error('At least 2 players are required to calculate a tournament bracket.');
  }

  const bracketSize = Math.pow(2, Math.ceil(Math.log2(playerCount)));
  const totalRounds = Math.log2(bracketSize);
  const byes = bracketSize - playerCount;
  const competingInR1 = playerCount - byes;
  const matchesInR1 = bracketSize / 2;

  return {
    playerCount,
    bracketSize,
    totalRounds,
    byes,
    competingInR1,
    matchesInR1,
  };
}

/**
 * Returns the standard tournament seed arrangement for a single-elimination bracket of size 2^k.
 * E.g., for size 8: [1, 8, 4, 5, 2, 7, 3, 6]
 * When paired consecutively: (1 vs 8), (4 vs 5), (2 vs 7), (3 vs 6).
 */
export function getBracketSeedOrder(size: number): number[] {
  if (size <= 1) return [1];
  const rounds = Math.log2(size) - 1;
  let seeds = [1, 2];

  for (let i = 0; i < rounds; i++) {
    const next: number[] = [];
    const sum = seeds.length * 2 + 1;
    for (const s of seeds) {
      next.push(s);
      next.push(sum - s);
    }
    seeds = next;
  }

  return seeds;
}

/**
 * Pure function: constructs the entire bracket tree, places players, distributes Byes,
 * links parent matches via next_match_id and next_match_slot, and assigns idle boards to R1 matches.
 */
export function generateBracketData(
  tournament: TournamentRow,
  players: PlayerRow[],
  boards: BoardRow[],
  options?: GenerateBracketOptions
): GeneratedBracketData {
  const N = players.length;
  if (N < 2) {
    throw new Error('At least 2 players are required to generate a tournament bracket.');
  }

  // 1. Order or shuffle players
  const orderedPlayers = [...players];
  let playerUpdates: Array<{ id: string; seed_number: number }> | undefined;

  if (options?.shuffleSeeds) {
    // Fisher-Yates shuffle
    for (let i = orderedPlayers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [orderedPlayers[i], orderedPlayers[j]] = [orderedPlayers[j], orderedPlayers[i]];
    }
    // Reassign seeds 1..N
    playerUpdates = orderedPlayers.map((p, idx) => ({
      id: p.id,
      seed_number: idx + 1,
    }));
  } else {
    // Sort by existing seed_number (if available), then by created_at
    orderedPlayers.sort((a, b) => {
      const seedA = a.seed_number ?? 999999;
      const seedB = b.seed_number ?? 999999;
      if (seedA !== seedB) return seedA - seedB;
      return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
    });
  }

  const dimensions = calculateBracketDimensions(N);
  const { bracketSize, totalRounds } = dimensions;
  const startingScore = getStartingScore(tournament.game_mode);
  const now = new Date().toISOString();

  // 2. Instantiate all match nodes across all rounds (Round 1 to Final)
  // Store in map: round (1-indexed) -> array of MatchInsert (match_order 1-indexed)
  const matchesByRound = new Map<number, MatchInsert[]>();

  for (let r = 1; r <= totalRounds; r++) {
    const matchesInThisRound = bracketSize / Math.pow(2, r);
    const roundMatches: MatchInsert[] = [];

    for (let m = 1; m <= matchesInThisRound; m++) {
      roundMatches.push({
        id: crypto.randomUUID(),
        tournament_id: tournament.id,
        round: r,
        match_order: m,
        player1_id: null,
        player2_id: null,
        player1_legs_won: 0,
        player2_legs_won: 0,
        player1_score: startingScore,
        player2_score: startingScore,
        current_leg: 1,
        current_turn_player_id: null,
        board_id: null,
        status: 'pending',
        winner_id: null,
        next_match_id: null,
        next_match_slot: null,
        started_at: null,
        ended_at: null,
        updated_at: now,
      });
    }

    matchesByRound.set(r, roundMatches);
  }

  // 3. Link child matches to parent matches in subsequent rounds
  for (let r = 1; r < totalRounds; r++) {
    const currentRoundMatches = matchesByRound.get(r)!;
    const nextRoundMatches = matchesByRound.get(r + 1)!;

    for (let m = 0; m < currentRoundMatches.length; m++) {
      const match = currentRoundMatches[m];
      const matchOrder = m + 1; // 1-indexed
      const parentOrder = Math.ceil(matchOrder / 2); // 1-indexed
      const parentSlot = matchOrder % 2 === 1 ? 1 : 2;

      const parentMatch = nextRoundMatches[parentOrder - 1];
      match.next_match_id = parentMatch.id!;
      match.next_match_slot = parentSlot;
    }
  }

  // 4. Place players into Round 1 using standard tournament seed order
  const seedOrder = getBracketSeedOrder(bracketSize);
  const r1Matches = matchesByRound.get(1)!;

  for (let m = 0; m < r1Matches.length; m++) {
    const match = r1Matches[m];
    const seed1 = seedOrder[2 * m];
    const seed2 = seedOrder[2 * m + 1];

    const player1 = seed1 <= N ? orderedPlayers[seed1 - 1] : null;
    const player2 = seed2 <= N ? orderedPlayers[seed2 - 1] : null;

    if (player1 && player2) {
      // Regular active match
      match.player1_id = player1.id;
      match.player2_id = player2.id;
      match.current_turn_player_id = player1.id;
      match.status = 'pending';
    } else if (player1 && !player2) {
      // Player 1 has a BYE
      match.player1_id = player1.id;
      match.player2_id = null;
      match.status = 'bye';
      match.winner_id = player1.id;
      match.ended_at = now;

      // Automatically advance player 1 to Round 2
      if (match.next_match_id && totalRounds > 1) {
        const r2Matches = matchesByRound.get(2)!;
        const parentMatch = r2Matches.find((p) => p.id === match.next_match_id);
        if (parentMatch) {
          if (match.next_match_slot === 1) {
            parentMatch.player1_id = player1.id;
          } else {
            parentMatch.player2_id = player1.id;
          }
        }
      }
    } else if (!player1 && player2) {
      // Player 2 has a BYE (defensive check)
      match.player1_id = player2.id;
      match.player2_id = null;
      match.status = 'bye';
      match.winner_id = player2.id;
      match.ended_at = now;

      // Automatically advance player 2 to Round 2
      if (match.next_match_id && totalRounds > 1) {
        const r2Matches = matchesByRound.get(2)!;
        const parentMatch = r2Matches.find((p) => p.id === match.next_match_id);
        if (parentMatch) {
          if (match.next_match_slot === 1) {
            parentMatch.player1_id = player2.id;
          } else {
            parentMatch.player2_id = player2.id;
          }
        }
      }
    }
  }

  // 5. Update Round 2 readiness if any Round 2 matches received both players via Byes
  if (totalRounds > 1) {
    const r2Matches = matchesByRound.get(2)!;
    for (const m of r2Matches) {
      if (m.player1_id && m.player2_id) {
        m.current_turn_player_id = m.player1_id;
        m.status = 'pending';
      }
    }
  }

  // 6. Assign physical boards to first playable matches in Round 1
  const sortedBoards = [...boards].sort((a, b) => a.board_number - b.board_number);
  const idleBoards = sortedBoards.filter((b) => b.status === 'idle');

  // Collect all playable pending matches sorted by round ASC, match_order ASC
  const allMatchesList: MatchInsert[] = [];
  for (let r = 1; r <= totalRounds; r++) {
    allMatchesList.push(...matchesByRound.get(r)!);
  }

  const playableMatches = allMatchesList.filter(
    (m) => m.player1_id !== null && m.player2_id !== null && m.status === 'pending'
  );

  const boardUpdates: Array<{ id: string; status: 'active' | 'idle'; current_match_id: string | null }> = [];
  const assignedCount = Math.min(idleBoards.length, playableMatches.length);

  for (let i = 0; i < assignedCount; i++) {
    const board = idleBoards[i];
    const match = playableMatches[i];

    match.board_id = board.id;
    match.status = 'in_progress';
    match.started_at = now;

    boardUpdates.push({
      id: board.id,
      status: 'active',
      current_match_id: match.id!,
    });
  }

  return {
    dimensions,
    matches: allMatchesList,
    boardUpdates,
    playerUpdates,
  };
}

/**
 * Assigns available idle boards to pending matches that have both players ready.
 * (Board distributor / match queueing helper).
 */
export async function assignIdleBoardsToQueuedMatches(
  supabase: SupabaseClient<Database>,
  tournamentId: string
) {
  // 1. Fetch idle boards
  const { data: boards } = await supabase
    .from('boards')
    .select('*')
    .eq('tournament_id', tournamentId)
    .eq('status', 'idle')
    .order('board_number', { ascending: true });

  if (!boards || boards.length === 0) return { assigned: 0 };

  // 2. Fetch playable pending matches (round ASC, match_order ASC)
  const { data: pendingMatches } = await supabase
    .from('matches')
    .select('*')
    .eq('tournament_id', tournamentId)
    .eq('status', 'pending')
    .not('player1_id', 'is', null)
    .not('player2_id', 'is', null)
    .is('board_id', null)
    .order('round', { ascending: true })
    .order('match_order', { ascending: true });

  if (!pendingMatches || pendingMatches.length === 0) return { assigned: 0 };

  const assignCount = Math.min(boards.length, pendingMatches.length);
  const now = new Date().toISOString();

  for (let i = 0; i < assignCount; i++) {
    const board = boards[i];
    const match = pendingMatches[i];

    // Update match
    await supabase
      .from('matches')
      .update({
        board_id: board.id,
        status: 'in_progress',
        started_at: match.started_at || now,
        updated_at: now,
      })
      .eq('id', match.id);

    // Update board
    await supabase
      .from('boards')
      .update({
        status: 'active',
        current_match_id: match.id,
        updated_at: now,
      })
      .eq('id', board.id);
  }

  return { assigned: assignCount };
}

/**
 * Completes a match, advances the winner to the next round, frees the board,
 * and automatically triggers the board distributor to queue the next match.
 */
export async function completeMatchAndAdvance(
  supabase: SupabaseClient<Database>,
  tournamentId: string,
  matchId: string,
  winnerId: string,
  options?: {
    status?: 'completed' | 'walkover';
    player1LegsWon?: number;
    player2LegsWon?: number;
  }
) {
  // 1. Fetch target match
  const { data: match, error: matchError } = await supabase
    .from('matches')
    .select('*')
    .eq('id', matchId)
    .eq('tournament_id', tournamentId)
    .single();

  if (matchError || !match) {
    return { error: 'Match not found.' };
  }

  if (match.status === 'completed' || match.status === 'bye') {
    return { error: 'Match is already completed.' };
  }

  if (winnerId !== match.player1_id && winnerId !== match.player2_id) {
    return { error: 'Winner must be one of the match players.' };
  }

  const now = new Date().toISOString();

  // 2. Free board if assigned
  if (match.board_id) {
    await supabase
      .from('boards')
      .update({
        status: 'idle',
        current_match_id: null,
        updated_at: now,
      })
      .eq('id', match.board_id);
  }

  // 3. Mark match completed
  const { error: updateMatchError } = await supabase
    .from('matches')
    .update({
      status: options?.status || 'completed',
      winner_id: winnerId,
      player1_legs_won: options?.player1LegsWon ?? match.player1_legs_won,
      player2_legs_won: options?.player2LegsWon ?? match.player2_legs_won,
      board_id: null,
      ended_at: now,
      updated_at: now,
    })
    .eq('id', match.id);

  if (updateMatchError) {
    return { error: updateMatchError.message };
  }

  // 4. Advance winner to next round or finalize tournament
  if (match.next_match_id) {
    const { data: nextMatch } = await supabase
      .from('matches')
      .select('*')
      .eq('id', match.next_match_id)
      .single();

    if (nextMatch) {
      const updateData: Partial<MatchRow> = {
        updated_at: now,
      };

      if (match.next_match_slot === 1) {
        updateData.player1_id = winnerId;
      } else {
        updateData.player2_id = winnerId;
      }

      // Check if both slots are now filled
      const p1 = match.next_match_slot === 1 ? winnerId : nextMatch.player1_id;
      const p2 = match.next_match_slot === 2 ? winnerId : nextMatch.player2_id;

      if (p1 && p2) {
        updateData.status = 'pending';
        updateData.current_turn_player_id = p1;
      }

      await supabase
        .from('matches')
        .update(updateData)
        .eq('id', nextMatch.id);
    }
  } else {
    // This was the Final match! Complete tournament
    await supabase
      .from('tournaments')
      .update({
        status: 'completed',
        updated_at: now,
      })
      .eq('id', tournamentId);
  }

  // 5. Trigger board distributor for next queued match
  await assignIdleBoardsToQueuedMatches(supabase, tournamentId);

  return { success: true };
}

/**
 * Starts the tournament using the tournament engine.
 * Generates single-elimination bracket, assigns byes, assigns physical boards, and transitions status.
 */
export async function startTournamentWithEngine(
  supabase: SupabaseClient<Database>,
  tournamentId: string,
  organizerId: string,
  options?: GenerateBracketOptions
) {
  // 1. Fetch tournament
  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', tournamentId)
    .single();

  if (tournError || !tournament || tournament.organizer_id !== organizerId) {
    return { error: 'Tournament not found or unauthorized.' };
  }

  if (tournament.status !== 'open') {
    return { error: 'Tournament has already been started or completed.' };
  }

  // 2. Fetch checked-in players
  const { data: players, error: playersError } = await supabase
    .from('players')
    .select('*')
    .eq('tournament_id', tournamentId)
    .order('created_at', { ascending: true });

  if (playersError || !players || players.length < 2) {
    return { error: 'At least 2 players are required to start the tournament.' };
  }

  // 3. Fetch boards
  const { data: boards } = await supabase
    .from('boards')
    .select('*')
    .eq('tournament_id', tournamentId)
    .order('board_number', { ascending: true });

  const boardsList = boards || [];

  // 4. Generate bracket data
  const bracketData = generateBracketData(tournament, players, boardsList, options);

  // 5. Update player seeds if shuffled
  if (bracketData.playerUpdates && bracketData.playerUpdates.length > 0) {
    for (const update of bracketData.playerUpdates) {
      await supabase
        .from('players')
        .update({ seed_number: update.seed_number })
        .eq('id', update.id);
    }
  }

  // 6. Delete any stale matches (defensive)
  await supabase
    .from('matches')
    .delete()
    .eq('tournament_id', tournamentId);

  // 7. Insert all bracket matches
  const { error: insertMatchesError } = await supabase
    .from('matches')
    .insert(bracketData.matches);

  if (insertMatchesError) {
    return { error: `Failed to insert bracket matches: ${insertMatchesError.message}` };
  }

  // 8. Update board states
  if (bracketData.boardUpdates.length > 0) {
    for (const bUp of bracketData.boardUpdates) {
      await supabase
        .from('boards')
        .update({
          status: bUp.status,
          current_match_id: bUp.current_match_id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', bUp.id);
    }
  }

  // 9. Update tournament status to in_progress
  const { error: tournUpdateError } = await supabase
    .from('tournaments')
    .update({
      status: 'in_progress',
      updated_at: new Date().toISOString(),
    })
    .eq('id', tournamentId);

  if (tournUpdateError) {
    return { error: tournUpdateError.message };
  }

  return {
    success: true,
    dimensions: bracketData.dimensions,
    activeMatches: bracketData.boardUpdates.length,
  };
}

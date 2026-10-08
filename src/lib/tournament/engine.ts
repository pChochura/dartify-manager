import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@/types/database';
import {
  evaluateMatchCandidates,
  dispatchIdleStations,
} from '@/lib/tournament/allocator';
import { StationBoard, TournamentMatchNode } from '@/types/local-hub';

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
  boardUpdates: Array<{ id: string; status: 'active' | 'idle' | 'calling'; current_match_id: string | null }>;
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

  const boardUpdates: Array<{ id: string; status: 'active' | 'idle' | 'calling'; current_match_id: string | null }> = [];
  const assignedCount = Math.min(idleBoards.length, playableMatches.length);

  for (let i = 0; i < assignedCount; i++) {
    const board = idleBoards[i];
    const match = playableMatches[i];

    match.board_id = board.id;
    match.status = 'calling';
    match.started_at = null;

    boardUpdates.push({
      id: board.id,
      status: 'calling',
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
 * Smart Station Allocator integration:
 * Assigns available idle boards to pending matches based on dynamic priority,
 * stage progression, and player rest cooldowns, transitioning to 'calling' status.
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

  // 2. Fetch all matches of this tournament to evaluate candidates, priorities, and player active states
  const { data: allMatches } = await supabase
    .from('matches')
    .select('*')
    .eq('tournament_id', tournamentId);

  if (!allMatches || allMatches.length === 0) return { assigned: 0 };

  // Determine active players (in 'in_progress' or 'calling' matches with an assigned board)
  const activePlayingPlayerIds = new Set<string>();
  const playerLastMatchEndTimes = new Map<string, Date>();

  for (const m of allMatches) {
    if ((m.status === 'in_progress' || m.status === 'calling') && m.board_id) {
      if (m.player1_id) activePlayingPlayerIds.add(m.player1_id);
      if (m.player2_id) activePlayingPlayerIds.add(m.player2_id);
    }
    if ((m.status === 'completed' || m.status === 'walkover') && m.ended_at) {
      const endTime = new Date(m.ended_at);
      if (m.player1_id) {
        const prev = playerLastMatchEndTimes.get(m.player1_id);
        if (!prev || endTime > prev) playerLastMatchEndTimes.set(m.player1_id, endTime);
      }
      if (m.player2_id) {
        const prev = playerLastMatchEndTimes.get(m.player2_id);
        if (!prev || endTime > prev) playerLastMatchEndTimes.set(m.player2_id, endTime);
      }
    }
  }

  // Playable pending matches needing a board
  const pendingMatches = allMatches.filter(
    (m) =>
      m.status === 'pending' &&
      m.player1_id !== null &&
      m.player2_id !== null &&
      !m.board_id
  );

  if (pendingMatches.length === 0) return { assigned: 0 };

  // Map to TournamentMatchNode format for allocator
  const matchNodes: TournamentMatchNode[] = pendingMatches.map((m) => ({
    id: m.id,
    tournament_id: m.tournament_id,
    board_id: m.board_id,
    round: m.round,
    match_order: m.match_order,
    stage: m.next_match_id === null ? 'final' : 'winners',
    priority: 0,
    player1_id: m.player1_id,
    player2_id: m.player2_id,
    player1_legs_won: m.player1_legs_won,
    player2_legs_won: m.player2_legs_won,
    player1_score: m.player1_score,
    player2_score: m.player2_score,
    current_leg: m.current_leg,
    current_turn_player_id: m.current_turn_player_id,
    status: 'SCHEDULED',
    winner_id: m.winner_id,
    loser_id: null,
    next_match_winner_id: m.next_match_id,
    next_match_winner_slot: m.next_match_slot as (1 | 2 | null),
    next_match_loser_id: null,
    next_match_loser_slot: null,
    called_at: null,
    started_at: m.started_at,
    ended_at: m.ended_at,
  }));

  // Map boards to StationBoard format
  const stationBoards: StationBoard[] = boards.map((b) => ({
    id: b.id,
    tournament_id: b.tournament_id,
    board_number: b.board_number,
    status: 'IDLE',
    current_match_id: null,
  }));

  // Run Smart Allocator!
  const candidates = evaluateMatchCandidates(
    matchNodes,
    activePlayingPlayerIds,
    playerLastMatchEndTimes,
    { restTimeSeconds: 300 }
  );

  const { allocations } = dispatchIdleStations(stationBoards, candidates);

  if (allocations.length === 0) return { assigned: 0 };

  const now = new Date().toISOString();

  for (const alloc of allocations) {
    // Transition match to 'calling'
    await supabase
      .from('matches')
      .update({
        board_id: alloc.board_id,
        status: 'calling',
        updated_at: now,
      })
      .eq('id', alloc.assigned_match_id);

    // Transition board to 'calling'
    await supabase
      .from('boards')
      .update({
        status: 'calling',
        current_match_id: alloc.assigned_match_id,
        updated_at: now,
      })
      .eq('id', alloc.board_id);
  }

  return { assigned: allocations.length };
}

export interface MatchResolutionOptions {
  status?: 'completed' | 'walkover';
  player1LegsWon?: number;
  player2LegsWon?: number;
}

interface InternalMatchResolution {
  type: 'settle' | 'reset';
  winnerId?: string;
  status?: 'completed' | 'walkover';
  player1LegsWon?: number;
  player2LegsWon?: number;
}

/**
 * Core engine function: applies match completion, score edit, or reset,
 * and deeply cascades any participant changes down subsequent rounds in the bracket tree.
 * When a participant in a nested match changes:
 * - The nested match's score is reset to 0:0 and starting scores.
 * - The nested match's winner is cleared.
 * - Any board assigned to that match is freed.
 * - The cascade continues up through subsequent rounds to the Final.
 * Also adapts tournament status ('in_progress' vs 'completed') and triggers board distributor.
 */
async function applyMatchResolutionAndCascade(
  supabase: SupabaseClient<Database>,
  tournamentId: string,
  matchId: string,
  resolution: InternalMatchResolution
) {
  // 1. Fetch tournament to retrieve game_mode
  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', tournamentId)
    .single();

  if (tournError || !tournament) {
    return { error: 'Tournament not found.' };
  }

  const startingScore = getStartingScore(tournament.game_mode);
  const now = new Date().toISOString();

  // 2. Fetch all matches of this tournament
  const { data: allMatches, error: allMatchesError } = await supabase
    .from('matches')
    .select('*')
    .eq('tournament_id', tournamentId);

  if (allMatchesError || !allMatches || allMatches.length === 0) {
    return { error: 'Failed to fetch tournament matches.' };
  }

  const matchMap = new Map<string, MatchRow>(allMatches.map((m) => [m.id, { ...m }]));
  const targetMatch = matchMap.get(matchId);

  if (!targetMatch) {
    return { error: 'Match not found.' };
  }

  if (targetMatch.status === 'bye') {
    return { error: 'Bye matches cannot be edited.' };
  }

  if (resolution.type === 'settle') {
    if (!resolution.winnerId) {
      return { error: 'Winner ID is required.' };
    }
    if (resolution.winnerId !== targetMatch.player1_id && resolution.winnerId !== targetMatch.player2_id) {
      return { error: 'Winner must be one of the match players.' };
    }
  }

  const boardsToFree = new Set<string>();
  const matchUpdates = new Map<string, Partial<MatchRow>>();

  const oldWinnerId = targetMatch.winner_id;
  const newWinnerId = resolution.type === 'settle' ? resolution.winnerId! : null;
  const winnerChanged = oldWinnerId !== newWinnerId;

  // Free target match board if assigned
  if (targetMatch.board_id) {
    boardsToFree.add(targetMatch.board_id);
  }

  // Update target match
  if (resolution.type === 'settle') {
    const targetUpdate: Partial<MatchRow> = {
      status: resolution.status || 'completed',
      winner_id: newWinnerId,
      player1_legs_won: resolution.player1LegsWon ?? targetMatch.player1_legs_won ?? 0,
      player2_legs_won: resolution.player2LegsWon ?? targetMatch.player2_legs_won ?? 0,
      board_id: null,
      ended_at: now,
      updated_at: now,
    };
    matchUpdates.set(targetMatch.id, targetUpdate);
    targetMatch.winner_id = newWinnerId;
    targetMatch.status = targetUpdate.status!;
    targetMatch.board_id = null;
  } else {
    // Reset match back to pending / unplayed
    const targetUpdate: Partial<MatchRow> = {
      status: 'pending',
      winner_id: null,
      player1_legs_won: 0,
      player2_legs_won: 0,
      player1_score: startingScore,
      player2_score: startingScore,
      current_leg: 1,
      current_turn_player_id: targetMatch.player1_id || null,
      board_id: null,
      ended_at: null,
      updated_at: now,
    };
    matchUpdates.set(targetMatch.id, targetUpdate);
    targetMatch.winner_id = null;
    targetMatch.status = 'pending';
    targetMatch.board_id = null;
  }

  // 3. Deep bracket cascade if winner changed
  if (winnerChanged) {
    let currentChildMatch = targetMatch;
    let newAdvancingPlayerId: string | null = newWinnerId;

    while (currentChildMatch.next_match_id) {
      const parentMatch = matchMap.get(currentChildMatch.next_match_id);
      if (!parentMatch) break;

      const slot = currentChildMatch.next_match_slot; // 1 or 2
      const existingSlotPlayerId = slot === 1 ? parentMatch.player1_id : parentMatch.player2_id;

      // Has the player in this parent match slot changed?
      const slotPlayerChanged = existingSlotPlayerId !== newAdvancingPlayerId;

      if (!slotPlayerChanged) {
        // Parent match already has newAdvancingPlayerId in this slot.
        // Nothing further downstream needs to change.
        break;
      }

      // Update parent match slot
      const newPlayer1Id = slot === 1 ? newAdvancingPlayerId : parentMatch.player1_id;
      const newPlayer2Id = slot === 2 ? newAdvancingPlayerId : parentMatch.player2_id;

      if (parentMatch.board_id) {
        boardsToFree.add(parentMatch.board_id);
      }

      const oldParentWinnerId = parentMatch.winner_id;

      // Reset parent match score, status, legs, and clear winner
      const parentUpdate: Partial<MatchRow> = {
        player1_id: newPlayer1Id,
        player2_id: newPlayer2Id,
        player1_legs_won: 0,
        player2_legs_won: 0,
        player1_score: startingScore,
        player2_score: startingScore,
        current_leg: 1,
        current_turn_player_id: newPlayer1Id && newPlayer2Id ? newPlayer1Id : (newPlayer1Id || null),
        board_id: null,
        status: 'pending',
        winner_id: null,
        ended_at: null,
        updated_at: now,
      };

      matchUpdates.set(parentMatch.id, parentUpdate);

      // Update in-memory parentMatch for the next iteration
      parentMatch.player1_id = newPlayer1Id;
      parentMatch.player2_id = newPlayer2Id;
      parentMatch.winner_id = null;
      parentMatch.board_id = null;
      parentMatch.status = 'pending';

      // If parentMatch previously had a winner, that winner had advanced further up.
      // Now that parentMatch has no winner, newAdvancingPlayerId for the next round is null!
      if (oldParentWinnerId !== null) {
        currentChildMatch = parentMatch;
        newAdvancingPlayerId = null;
      } else {
        // Parent match never had a winner, so nothing further up was placed.
        break;
      }
    }
  }

  // 4. Check Final match to determine tournament status
  const finalMatch = allMatches.find((m) => m.next_match_id === null);
  let tournamentStatusToSet: 'in_progress' | 'completed' = 'in_progress';
  if (finalMatch) {
    const finalUpdate = matchUpdates.get(finalMatch.id);
    const finalWinner = finalUpdate !== undefined ? finalUpdate.winner_id : finalMatch.winner_id;
    if (finalWinner) {
      tournamentStatusToSet = 'completed';
    } else {
      tournamentStatusToSet = 'in_progress';
    }
  }

  // 5. Execute DB updates: free boards
  for (const boardId of Array.from(boardsToFree)) {
    await supabase
      .from('boards')
      .update({
        status: 'idle',
        current_match_id: null,
        updated_at: now,
      })
      .eq('id', boardId);
  }

  // 6. Execute DB updates: matches
  for (const [mId, upd] of Array.from(matchUpdates.entries())) {
    const { error: updErr } = await supabase
      .from('matches')
      .update(upd)
      .eq('id', mId);

    if (updErr) {
      console.error(`Error updating match ${mId} during cascade:`, updErr);
      return { error: updErr.message };
    }
  }

  // 7. Update tournament status if needed
  if (tournamentStatusToSet !== tournament.status) {
    await supabase
      .from('tournaments')
      .update({
        status: tournamentStatusToSet,
        updated_at: now,
      })
      .eq('id', tournamentId);
  }

  // 8. Reallocate idle boards to queued playable matches
  await assignIdleBoardsToQueuedMatches(supabase, tournamentId);

  return { success: true };
}

/**
 * Completes or edits a match, advances the winner to the next round, frees any boards,
 * and deeply cascades any participant changes down subsequent bracket rounds
 * (resetting downstream scores to 0:0, clearing subsequent winners, and freeing boards).
 */
export async function completeMatchAndAdvance(
  supabase: SupabaseClient<Database>,
  tournamentId: string,
  matchId: string,
  winnerId: string,
  options?: MatchResolutionOptions
) {
  return applyMatchResolutionAndCascade(supabase, tournamentId, matchId, {
    type: 'settle',
    winnerId,
    status: options?.status || 'completed',
    player1LegsWon: options?.player1LegsWon,
    player2LegsWon: options?.player2LegsWon,
  });
}

/**
 * Resets a match result back to pending without a winner,
 * deeply cascading the removal of the participant down subsequent rounds
 * (resetting scores to 0:0, clearing subsequent winners, and freeing boards).
 */
export async function resetMatchResult(
  supabase: SupabaseClient<Database>,
  tournamentId: string,
  matchId: string
) {
  return applyMatchResolutionAndCascade(supabase, tournamentId, matchId, {
    type: 'reset',
  });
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

  let boardsList = boards || [];
  if (boardsList.length === 0 && tournament.boards_count > 0) {
    const initialBoards = Array.from({ length: tournament.boards_count }, (_, i) => ({
      tournament_id: tournamentId,
      board_number: i + 1,
      status: 'idle' as const,
      pin: String(Math.floor(1000 + Math.random() * 9000)),
    }));
    const { data: insertedBoards } = await supabase
      .from('boards')
      .insert(initialBoards)
      .select('*')
      .order('board_number', { ascending: true });
    if (insertedBoards && insertedBoards.length > 0) {
      boardsList = insertedBoards;
    }
  }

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

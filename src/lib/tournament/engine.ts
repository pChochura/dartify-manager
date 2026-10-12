import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@/types/database';
import {
  evaluateMatchCandidates,
  dispatchIdleStations,
} from '@/domain/tournament/allocator';
import { StationBoard, TournamentMatchNode } from '@/types/local-hub';
import { buildTournamentPhaseMatches } from '@/domain/tournament/phase-engine';
import {
  calculateBracketDimensions,
  getBracketSeedOrder,
  getStartingScore,
  type BracketDimensions,
} from '@/domain/tournament/bracket-utils';
import {
  createDefaultTournamentPhases,
  parseTournamentPhases,
  recommendGroupCount,
  serializeTournamentPhases,
  type TournamentPhaseFormat,
} from '@/domain/tournament/phases';

export type PlayerRow = Database['public']['Tables']['players']['Row'];
export type TournamentRow = Database['public']['Tables']['tournaments']['Row'];
export type BoardRow = Database['public']['Tables']['boards']['Row'];
export type MatchRow = Database['public']['Tables']['matches']['Row'];
export type MatchInsert = Database['public']['Tables']['matches']['Insert'];
export { calculateBracketDimensions, getBracketSeedOrder, getStartingScore } from '@/domain/tournament/bracket-utils';

export interface GenerateBracketOptions {
  shuffleSeeds?: boolean;
}

export interface GeneratedBracketData {
  dimensions: BracketDimensions;
  matches: MatchInsert[];
  boardUpdates: Array<{ id: string; status: 'active' | 'idle' | 'calling'; current_match_id: string | null }>;
  playerUpdates?: Array<{ id: string; seed_number: number }>;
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

async function advanceAutomaticBracketByes(
  supabase: SupabaseClient<Database>,
  tournamentId: string
): Promise<{ error?: string }> {
  const { data: rows, error } = await supabase
    .from('matches')
    .select('*')
    .eq('tournament_id', tournamentId);
  if (error || !rows) return { error: error?.message || 'Failed to load bracket matches.' };

  const matches = new Map(rows.map((match) => [match.id, { ...match }]));
  const incoming = new Map<string, Array<{ slot: number; sourceId: string; loser: boolean }>>();
  for (const match of rows) {
    if (match.next_match_id && match.next_match_slot) {
      const list = incoming.get(match.next_match_id) || [];
      list.push({ slot: match.next_match_slot, sourceId: match.id, loser: false });
      incoming.set(match.next_match_id, list);
    }
    if (match.next_loser_match_id && match.next_loser_match_slot) {
      const list = incoming.get(match.next_loser_match_id) || [];
      list.push({ slot: match.next_loser_match_slot, sourceId: match.id, loser: true });
      incoming.set(match.next_loser_match_id, list);
    }
  }

  const updates = new Map<string, MatchRow>();
  const terminalStatuses = new Set(['completed', 'walkover', 'bye', 'cancelled']);
  let changed = true;
  while (changed) {
    changed = false;

    for (const source of Array.from(matches.values())) {
      if (!terminalStatuses.has(source.status) || !source.winner_id) continue;
      const loserId = source.player1_id && source.player2_id
        ? source.winner_id === source.player1_id ? source.player2_id : source.player1_id
        : null;
      const destinations = [
        { id: source.next_match_id, slot: source.next_match_slot, playerId: source.winner_id },
        { id: source.next_loser_match_id, slot: source.next_loser_match_slot, playerId: loserId },
      ];
      for (const destination of destinations) {
        if (!destination.id || !destination.slot || !destination.playerId) continue;
        const target = matches.get(destination.id);
        if (!target) continue;
        const currentId = destination.slot === 1 ? target.player1_id : target.player2_id;
        if (currentId !== null) continue;
        if (destination.slot === 1) target.player1_id = destination.playerId;
        else target.player2_id = destination.playerId;
        target.current_turn_player_id = target.player1_id || target.player2_id;
        if (target.player1_id && target.player2_id && target.status === 'pending') {
          target.current_turn_player_id = target.player1_id;
        }
        target.updated_at = new Date().toISOString();
        updates.set(target.id, target);
        changed = true;
      }
    }

    for (const match of Array.from(matches.values())) {
      if (match.status !== 'pending') continue;
      const playerCount = Number(Boolean(match.player1_id)) + Number(Boolean(match.player2_id));
      if (playerCount > 1) continue;
      const inputs = incoming.get(match.id) || [];
      const inputResolved = (slot: number) => {
        if ((slot === 1 ? match.player1_id : match.player2_id) !== null) return true;
        const sources = inputs.filter((input) => input.slot === slot);
        return sources.length === 0 || sources.every((input) => {
          const source = matches.get(input.sourceId);
          return Boolean(source && terminalStatuses.has(source.status));
        });
      };
      if (!inputResolved(1) || !inputResolved(2)) continue;

      match.status = playerCount === 1 ? 'bye' : 'cancelled';
      match.winner_id = playerCount === 1 ? (match.player1_id || match.player2_id) : null;
      match.ended_at = new Date().toISOString();
      match.updated_at = match.ended_at;
      updates.set(match.id, match);
      changed = true;
    }
  }

  for (const match of Array.from(updates.values())) {
    const { error: updateError } = await supabase
      .from('matches')
      .update({
        player1_id: match.player1_id,
        player2_id: match.player2_id,
        current_turn_player_id: match.current_turn_player_id,
        status: match.status,
        winner_id: match.winner_id,
        ended_at: match.ended_at,
        updated_at: match.updated_at,
      })
      .eq('id', match.id);
    if (updateError) return { error: updateError.message };
  }

  return {};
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
): Promise<{ error?: string; success?: boolean }> {
  // 1. Fetch tournament to retrieve game_mode
  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', tournamentId)
    .single();

  if (tournError || !tournament) {
    return { error: 'Tournament not found.' };
  }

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
  const originalMatchMap = new Map<string, MatchRow>(allMatches.map((m) => [m.id, { ...m }]));
  const targetMatch = matchMap.get(matchId);

  if (!targetMatch) {
    return { error: 'Match not found.' };
  }
  const startingScore = getStartingScore(targetMatch.game_mode || tournament.game_mode);

  const latestPhaseIndex = Math.max(...allMatches.map((match) => match.phase_index ?? 0));
  if ((targetMatch.phase_index ?? 0) < latestPhaseIndex) {
    return { error: 'Completed tournament phases are locked after the next phase begins.' };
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

  const newWinnerId = resolution.type === 'settle' ? resolution.winnerId! : null;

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

  // Propagate changed winners and losers through either side of the bracket.
  const outcomeQueue = [targetMatch];
  const visited = new Set<string>();
  while (outcomeQueue.length > 0) {
    const source = outcomeQueue.shift()!;
    if (visited.has(source.id)) continue;
    visited.add(source.id);

    const originalSource = originalMatchMap.get(source.id)!;
    const getOutcome = (match: MatchRow, isLoser: boolean) => {
      if (!match.winner_id) return null;
      if (!isLoser) return match.winner_id;
      if (!match.player1_id || !match.player2_id) return null;
      return match.winner_id === match.player1_id ? match.player2_id : match.player1_id;
    };

    const edges = [
      {
        matchId: source.next_match_id,
        slot: source.next_match_slot,
        isLoser: false,
      },
      {
        matchId: source.next_loser_match_id,
        slot: source.next_loser_match_slot,
        isLoser: true,
      },
    ];

    for (const edge of edges) {
      if (!edge.matchId || (edge.slot !== 1 && edge.slot !== 2)) continue;
      const parentMatch = matchMap.get(edge.matchId);
      const originalParent = originalMatchMap.get(edge.matchId);
      if (!parentMatch || !originalParent) continue;

      const priorPlayerId = getOutcome(originalSource, edge.isLoser);
      const nextPlayerId = getOutcome(source, edge.isLoser);
      const currentSlotPlayerId = edge.slot === 1 ? parentMatch.player1_id : parentMatch.player2_id;
      if (currentSlotPlayerId !== priorPlayerId && !matchUpdates.has(parentMatch.id)) {
        continue;
      }
      if (currentSlotPlayerId === nextPlayerId) continue;

      const oldParentWinnerId = parentMatch.winner_id;
      const newPlayer1Id = edge.slot === 1 ? nextPlayerId : parentMatch.player1_id;
      const newPlayer2Id = edge.slot === 2 ? nextPlayerId : parentMatch.player2_id;
      if (parentMatch.board_id) boardsToFree.add(parentMatch.board_id);
      const parentMode = parentMatch.game_mode || tournament.game_mode;
      const parentUpdate: Partial<MatchRow> = {
        player1_id: newPlayer1Id,
        player2_id: newPlayer2Id,
        player1_legs_won: 0,
        player2_legs_won: 0,
        player1_score: getStartingScore(parentMode),
        player2_score: getStartingScore(parentMode),
        current_leg: 1,
        current_turn_player_id: newPlayer1Id && newPlayer2Id ? newPlayer1Id : (newPlayer1Id || newPlayer2Id),
        board_id: null,
        status: 'pending',
        winner_id: null,
        ended_at: null,
        updated_at: now,
      };
      matchUpdates.set(parentMatch.id, {
        ...(matchUpdates.get(parentMatch.id) || {}),
        ...parentUpdate,
      });
      parentMatch.player1_id = newPlayer1Id;
      parentMatch.player2_id = newPlayer2Id;
      parentMatch.winner_id = null;
      parentMatch.board_id = null;
      parentMatch.status = 'pending';
      if (oldParentWinnerId) outcomeQueue.push(parentMatch);
    }
  }

  // The grand final only needs a reset match when the lower-bracket finalist wins.
  if (
    resolution.type === 'settle' &&
    targetMatch.next_match_id &&
    targetMatch.next_match_id === targetMatch.next_loser_match_id
  ) {
    const resetMatch = matchMap.get(targetMatch.next_match_id);
    if (resetMatch) {
      const resetStatus = resolution.winnerId === targetMatch.player2_id ? 'pending' : 'cancelled';
      matchUpdates.set(resetMatch.id, {
        ...(matchUpdates.get(resetMatch.id) || {}),
        status: resetStatus,
        updated_at: now,
      });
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

  const byeResult = await advanceAutomaticBracketByes(supabase, tournamentId);
  if (byeResult.error) return { error: byeResult.error };

  // 7. Start the next phase once every match in the active phase is resolved.
  const phaseResult = await advanceTournamentPhaseIfComplete(supabase, tournamentId);
  if (phaseResult.error) return { error: phaseResult.error };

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

  // 4. Prepare seeded players and resolve phase defaults against the actual field size.
  const orderedPlayers = [...players];
  let playerUpdates: Array<{ id: string; seed_number: number }> = [];
  if (options?.shuffleSeeds) {
    for (let i = orderedPlayers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [orderedPlayers[i], orderedPlayers[j]] = [orderedPlayers[j], orderedPlayers[i]];
    }
    playerUpdates = orderedPlayers.map((player, index) => ({ id: player.id, seed_number: index + 1 }));
    orderedPlayers.forEach((player, index) => {
      player.seed_number = index + 1;
    });
  } else {
    orderedPlayers.sort((a, b) => {
      const seedA = a.seed_number ?? Number.MAX_SAFE_INTEGER;
      const seedB = b.seed_number ?? Number.MAX_SAFE_INTEGER;
      if (seedA !== seedB) return seedA - seedB;
      return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
    });
  }

  let phases = parseTournamentPhases(tournament.phases);
  if (phases.length === 0) {
    phases = createDefaultTournamentPhases(
      tournament.bracket_type as TournamentPhaseFormat,
      tournament.max_players
    );
  }

  const firstPhase = { ...phases[0] };
  if (
    (firstPhase.format === 'groups' || firstPhase.format === 'round_robin') &&
    firstPhase.groupCount === recommendGroupCount(tournament.max_players)
  ) {
    firstPhase.groupCount = firstPhase.format === 'round_robin'
      ? 1
      : recommendGroupCount(orderedPlayers.length);
    phases[0] = firstPhase;
  }

  let phaseMatches;
  try {
    phaseMatches = buildTournamentPhaseMatches(tournament, firstPhase, 0, orderedPlayers);
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Failed to prepare tournament phase.' };
  }

  // 5. Persist shuffled seeding.
  if (playerUpdates.length > 0) {
    for (const update of playerUpdates) {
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

  // 7. Insert matches for the first configured phase.
  const { error: insertMatchesError } = await supabase
    .from('matches')
    .insert(phaseMatches);

  if (insertMatchesError) {
    return { error: `Failed to insert bracket matches: ${insertMatchesError.message}` };
  }

  // 8. Update tournament status before distributing matches to idle boards.
  const { error: tournUpdateError } = await supabase
    .from('tournaments')
    .update({
      status: 'in_progress',
      phases: serializeTournamentPhases(phases),
      updated_at: new Date().toISOString(),
    })
    .eq('id', tournamentId);

  if (tournUpdateError) {
    return { error: tournUpdateError.message };
  }

  const byeResult = await advanceAutomaticBracketByes(supabase, tournamentId);
  if (byeResult.error) return { error: byeResult.error };
  const allocation = await assignIdleBoardsToQueuedMatches(supabase, tournamentId);

  return {
    success: true,
    dimensions: calculateBracketDimensions(orderedPlayers.length),
    activeMatches: allocation.assigned,
  };
}

async function advanceTournamentPhaseIfComplete(
  supabase: SupabaseClient<Database>,
  tournamentId: string
): Promise<{ error?: string; complete?: boolean }> {
  const [{ data: tournament, error: tournamentError }, { data: matches, error: matchesError }] = await Promise.all([
    supabase.from('tournaments').select('*').eq('id', tournamentId).single(),
    supabase.from('matches').select('*').eq('tournament_id', tournamentId),
  ]);

  if (tournamentError || !tournament || matchesError || !matches?.length) {
    return { error: tournamentError?.message || matchesError?.message || 'Failed to load tournament phases.' };
  }

  let phases = parseTournamentPhases(tournament.phases);
  if (phases.length === 0) {
    phases = createDefaultTournamentPhases('single_elimination', tournament.max_players);
  }
  const currentPhaseIndex = Math.max(...matches.map((match) => match.phase_index ?? 0));
  const currentPhaseMatches = matches.filter((match) => (match.phase_index ?? 0) === currentPhaseIndex);
  const phaseComplete = currentPhaseMatches.every((match) =>
    ['completed', 'walkover', 'bye', 'cancelled'].includes(match.status)
  );

  if (!phaseComplete) return { complete: false };

  if (currentPhaseIndex >= phases.length - 1) {
    const latestPhase = phases[currentPhaseIndex];
    let championId: string | null = null;
    if (latestPhase.format === 'single_elimination') {
      championId = currentPhaseMatches.find((match) => match.next_match_id === null)?.winner_id ?? null;
    } else if (latestPhase.format === 'double_elimination') {
      const resetFinal = currentPhaseMatches.find((match) => match.status === 'completed' && match.round === Math.max(...currentPhaseMatches.map((item) => item.round)));
      const grandFinal = currentPhaseMatches.find((match) =>
        match.round === Math.max(...currentPhaseMatches.map((item) => item.round)) - 1
      );
      championId = resetFinal?.winner_id ?? grandFinal?.winner_id ?? null;
    }
    if (!championId) return { complete: false };

    const { error } = await supabase
      .from('tournaments')
      .update({ status: 'completed', updated_at: new Date().toISOString() })
      .eq('id', tournamentId);
    if (error) return { error: error.message };
    return { complete: true };
  }

  const nextPhase = { ...phases[currentPhaseIndex + 1] };
  let qualifiers: PlayerRow[] = [];
  if (phases[currentPhaseIndex].format === 'groups' || phases[currentPhaseIndex].format === 'round_robin') {
    const { data: players, error: playersError } = await supabase
      .from('players')
      .select('*')
      .eq('tournament_id', tournamentId);
    if (playersError || !players) return { error: playersError?.message || 'Failed to load phase qualifiers.' };
    const { rankGroupPlayers } = await import('@/domain/tournament/phase-engine');
    const priorPhase = phases[currentPhaseIndex];
    const groupCount = priorPhase.format === 'round_robin' ? 1 : priorPhase.groupCount;
    qualifiers = rankGroupPlayers(currentPhaseMatches, players, groupCount, priorPhase.qualifiersPerGroup);
  } else {
    const finalMatch = currentPhaseMatches
      .filter((match) => match.status === 'completed' || match.status === 'walkover')
      .sort((a, b) => b.round - a.round || a.match_order - b.match_order)[0];
    const winner = finalMatch?.winner_id;
    if (winner) {
      const { data: player, error: playerError } = await supabase
        .from('players')
        .select('*')
        .eq('id', winner)
        .single();
      if (playerError || !player) return { error: playerError?.message || 'Failed to load phase winner.' };
      qualifiers = [player];
    }
  }

  if (qualifiers.length < 2 && currentPhaseIndex < phases.length - 1) {
    return { error: 'A following elimination phase needs at least two qualifiers.' };
  }

  if (
    (nextPhase.format === 'groups' || nextPhase.format === 'round_robin') &&
    nextPhase.groupCount === recommendGroupCount(tournament.max_players)
  ) {
    nextPhase.groupCount = nextPhase.format === 'round_robin'
      ? 1
      : recommendGroupCount(qualifiers.length);
    phases[currentPhaseIndex + 1] = nextPhase;
  }

  let nextMatches: MatchInsert[];
  try {
    nextMatches = buildTournamentPhaseMatches(tournament, nextPhase, currentPhaseIndex + 1, qualifiers);
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Failed to prepare the next tournament phase.' };
  }

  const { error: phaseSaveError } = await supabase
    .from('tournaments')
    .update({ phases: serializeTournamentPhases(phases), updated_at: new Date().toISOString() })
    .eq('id', tournamentId);
  if (phaseSaveError) return { error: phaseSaveError.message };

  const { error: insertError } = await supabase.from('matches').insert(nextMatches);
  if (insertError) {
    const { count, error: countError } = await supabase
      .from('matches')
      .select('id', { count: 'exact', head: true })
      .eq('tournament_id', tournamentId)
      .eq('phase_index', currentPhaseIndex + 1);
    if (countError || count !== nextMatches.length) return { error: insertError.message };
  }

  const byeResult = await advanceAutomaticBracketByes(supabase, tournamentId);
  if (byeResult.error) return { error: byeResult.error };

  await assignIdleBoardsToQueuedMatches(supabase, tournamentId);
  return { complete: true };
}

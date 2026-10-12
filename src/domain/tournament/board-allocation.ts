import type { Database } from '@/types/database';
import type { StationBoard, TournamentMatchNode } from '@/types/local-hub';
import { dispatchIdleStations, evaluateMatchCandidates } from './allocator';

type MatchRow = Database['public']['Tables']['matches']['Row'];
type BoardRow = Database['public']['Tables']['boards']['Row'];

export interface BoardAllocation {
  boardId: string;
  matchId: string;
}

const DEFAULT_REST_TIME_SECONDS = 300;

/** Decides which queued matches should be called to which idle boards. */
export function planBoardAllocations(
  idleBoards: BoardRow[],
  allMatches: MatchRow[],
  restTimeSeconds = DEFAULT_REST_TIME_SECONDS
): BoardAllocation[] {
  if (idleBoards.length === 0 || allMatches.length === 0) return [];

  const activePlayingPlayerIds = new Set<string>();
  const playerLastMatchEndTimes = new Map<string, Date>();

  for (const m of allMatches) {
    if ((m.status === 'in_progress' || m.status === 'calling') && m.board_id) {
      if (m.player1_id) activePlayingPlayerIds.add(m.player1_id);
      if (m.player2_id) activePlayingPlayerIds.add(m.player2_id);
    }
    if ((m.status === 'completed' || m.status === 'walkover') && m.ended_at) {
      const endTime = new Date(m.ended_at);
      for (const playerId of [m.player1_id, m.player2_id]) {
        if (!playerId) continue;
        const prev = playerLastMatchEndTimes.get(playerId);
        if (!prev || endTime > prev) playerLastMatchEndTimes.set(playerId, endTime);
      }
    }
  }

  const pendingMatches = allMatches.filter(
    (m) => m.status === 'pending' && m.player1_id !== null && m.player2_id !== null && !m.board_id
  );
  if (pendingMatches.length === 0) return [];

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
    next_match_winner_slot: m.next_match_slot as 1 | 2 | null,
    next_match_loser_id: null,
    next_match_loser_slot: null,
    called_at: null,
    started_at: m.started_at,
    ended_at: m.ended_at,
  }));

  const stationBoards: StationBoard[] = idleBoards.map((b) => ({
    id: b.id,
    tournament_id: b.tournament_id,
    board_number: b.board_number,
    status: 'IDLE',
    current_match_id: null,
  }));

  const candidates = evaluateMatchCandidates(matchNodes, activePlayingPlayerIds, playerLastMatchEndTimes, {
    restTimeSeconds,
  });
  const { allocations } = dispatchIdleStations(stationBoards, candidates);

  return allocations.map((a) => ({ boardId: a.board_id, matchId: a.assigned_match_id }));
}

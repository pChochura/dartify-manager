import type { MatchRow } from '@/types/rows';

export type SettlementMode = 'score' | 'walkover';

export interface SettlementState {
  mode: SettlementMode;
  p1Legs: number;
  p2Legs: number;
  winnerId: string | null;
}

export type MatchSide = 'p1' | 'p2';

export function isMatchSettled(match: Pick<MatchRow, 'status'>): boolean {
  return match.status === 'completed' || match.status === 'walkover';
}

/** Settled matches are editable with their stored score; anything else starts at 0:0. */
export function initialSettlement(match: MatchRow): SettlementState {
  if (match.status === 'walkover') {
    return {
      mode: 'walkover',
      p1Legs: match.player1_legs_won ?? 0,
      p2Legs: match.player2_legs_won ?? 0,
      winnerId: match.winner_id ?? null,
    };
  }
  if (isMatchSettled(match)) {
    return {
      mode: 'score',
      p1Legs: match.player1_legs_won ?? 0,
      p2Legs: match.player2_legs_won ?? 0,
      winnerId: match.winner_id ?? null,
    };
  }
  return { mode: 'score', p1Legs: 0, p2Legs: 0, winnerId: null };
}

/**
 * Applies a leg-count edit for one side and auto-selects the winner when someone
 * reaches `legsToWin`. The edited side takes precedence; otherwise the winner is kept.
 */
export function applyLegChange(
  state: SettlementState,
  side: MatchSide,
  legs: number,
  match: Pick<MatchRow, 'player1_id' | 'player2_id'>,
  legsToWin: number
): SettlementState {
  const next = side === 'p1' ? { ...state, p1Legs: legs } : { ...state, p2Legs: legs };
  const [own, ownId, other, otherId] =
    side === 'p1'
      ? [next.p1Legs, match.player1_id, next.p2Legs, match.player2_id]
      : [next.p2Legs, match.player2_id, next.p1Legs, match.player1_id];

  if (own >= legsToWin && ownId) return { ...next, winnerId: ownId };
  if (other >= legsToWin && otherId) return { ...next, winnerId: otherId };
  return next;
}

/**
 * Sets a specific player as winner directly, setting their score to legsToWin
 * and capping the opponent's score below legsToWin.
 */
export function setQuickWinner(
  state: SettlementState,
  side: MatchSide,
  match: Pick<MatchRow, 'player1_id' | 'player2_id'>,
  legsToWin: number
): SettlementState {
  const winnerId = side === 'p1' ? match.player1_id : match.player2_id;
  if (!winnerId) return state;

  if (side === 'p1') {
    return {
      ...state,
      p1Legs: legsToWin,
      p2Legs: state.p2Legs >= legsToWin ? Math.max(0, legsToWin - 1) : state.p2Legs,
      winnerId,
    };
  } else {
    return {
      ...state,
      p2Legs: legsToWin,
      p1Legs: state.p1Legs >= legsToWin ? Math.max(0, legsToWin - 1) : state.p1Legs,
      winnerId,
    };
  }
}

/** Another match currently occupying the selected board, if any. */
export function findBoardConflict(
  matches: MatchRow[],
  matchId: string,
  boardId: string
): MatchRow | null {
  if (!boardId) return null;
  return (
    matches.find(
      (m) =>
        m.board_id === boardId &&
        m.id !== matchId &&
        m.status !== 'completed' &&
        m.status !== 'walkover'
    ) ?? null
  );
}

export function shortenNickname(nickname: string | undefined, fallback: string, max = 8): string {
  if (!nickname) return fallback;
  return nickname.length > max ? `${nickname.slice(0, max - 1)}…` : nickname;
}

/**
 * Determines whether a player has participated in any match that prevents substitution.
 * A player cannot be substituted if they have played in any completed or walkover match,
 * or if they are in an in-progress match with legs recorded.
 */
export function hasPlayerPlayedMatches(
  playerId: string | null | undefined,
  matches: Pick<MatchRow, 'id' | 'player1_id' | 'player2_id' | 'status' | 'player1_legs_won' | 'player2_legs_won'>[],
  currentMatchId?: string | null
): boolean {
  if (!playerId) return false;
  return matches.some((m) => {
    const isPlayerInMatch = m.player1_id === playerId || m.player2_id === playerId;
    if (!isPlayerInMatch) return false;

    // Completed or walkover match anywhere in the tournament
    if (m.status === 'completed' || m.status === 'walkover') return true;

    // In-progress match with legs recorded or active on another board
    if (m.status === 'in_progress') {
      const legsRecorded = (m.player1_legs_won ?? 0) > 0 || (m.player2_legs_won ?? 0) > 0;
      if (legsRecorded) return true;
      if (currentMatchId && m.id !== currentMatchId) return true;
    }

    return false;
  });
}


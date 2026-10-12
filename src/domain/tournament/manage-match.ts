import type { Database } from '@/types/database';

type MatchRow = Database['public']['Tables']['matches']['Row'];

export interface SettlementState {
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
  if (isMatchSettled(match)) {
    return {
      p1Legs: match.player1_legs_won ?? 0,
      p2Legs: match.player2_legs_won ?? 0,
      winnerId: match.winner_id ?? null,
    };
  }
  return { p1Legs: 0, p2Legs: 0, winnerId: null };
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

/** Another match currently occupying the selected board, if any. */
export function findBoardConflict(
  matches: MatchRow[],
  matchId: string,
  boardId: string
): MatchRow | null {
  if (!boardId) return null;
  return matches.find((m) => m.board_id === boardId && m.id !== matchId) ?? null;
}

export function shortenNickname(nickname: string | undefined, fallback: string, max = 8): string {
  if (!nickname) return fallback;
  return nickname.length > max ? `${nickname.slice(0, max - 1)}…` : nickname;
}

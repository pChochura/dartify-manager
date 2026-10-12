import { validateDartThrow } from '@/domain/tournament/checkouts';
import type { Match, MatchConfig, MatchPatch, NewThrow, Throw } from './types';

export type ThrowPlan =
  | { kind: 'invalid'; reason: string }
  | { kind: 'bust'; newThrow: NewThrow; matchPatch: MatchPatch; restoredScore: number; nextTurnPlayerId: string | null }
  | { kind: 'normal'; newThrow: NewThrow; matchPatch: MatchPatch; scoreAfter: number; nextTurnPlayerId: string | null }
  | {
      kind: 'leg_won';
      newThrow: NewThrow;
      matchPatch: MatchPatch;
      nextLeg: number;
      nextTurnPlayerId: string | null;
      player1LegsWon: number;
      player2LegsWon: number;
    }
  | { kind: 'match_won'; newThrow: NewThrow; player1LegsWon: number; player2LegsWon: number };

export interface PlanThrowInput {
  match: Match;
  playerId: string;
  pointsScored: number;
  isManualBust: boolean;
  config: MatchConfig;
  throwsInCurrentLeg: number;
}

export function isPlayer1(match: Match, playerId: string): boolean {
  return playerId === match.player1Id;
}

/** Decides what a throw does to the match without touching any storage. */
export function planThrow(input: PlanThrowInput): ThrowPlan {
  const { match, playerId, pointsScored, isManualBust, config, throwsInCurrentLeg } = input;
  const player1Throws = isPlayer1(match, playerId);
  const scoreBefore = player1Throws ? match.player1Score : match.player2Score;
  const opponentId = player1Throws ? match.player2Id : match.player1Id;

  const validation = validateDartThrow(scoreBefore, pointsScored, isManualBust);
  if (!validation.isValid) {
    return { kind: 'invalid', reason: validation.reason || 'Invalid score entered.' };
  }

  const newThrow: NewThrow = {
    matchId: match.id,
    playerId,
    legNumber: match.currentLeg,
    roundNumber: Math.floor(throwsInCurrentLeg / 2) + 1,
    scoreBefore,
    pointsScored: validation.isBust ? 0 : pointsScored,
    scoreAfter: validation.scoreAfter,
    isBust: validation.isBust,
  };

  if (validation.isBust) {
    return {
      kind: 'bust',
      newThrow,
      matchPatch: { currentTurnPlayerId: opponentId },
      restoredScore: scoreBefore,
      nextTurnPlayerId: opponentId,
    };
  }

  if (!validation.isWinningCheckout) {
    return {
      kind: 'normal',
      newThrow,
      matchPatch: {
        ...(player1Throws ? { player1Score: validation.scoreAfter } : { player2Score: validation.scoreAfter }),
        currentTurnPlayerId: opponentId,
      },
      scoreAfter: validation.scoreAfter,
      nextTurnPlayerId: opponentId,
    };
  }

  const player1LegsWon = player1Throws ? match.player1LegsWon + 1 : match.player1LegsWon;
  const player2LegsWon = player1Throws ? match.player2LegsWon : match.player2LegsWon + 1;
  const winnerLegs = player1Throws ? player1LegsWon : player2LegsWon;

  if (winnerLegs >= config.legsToWin) {
    return { kind: 'match_won', newThrow, player1LegsWon, player2LegsWon };
  }

  const nextLeg = match.currentLeg + 1;
  // Starters alternate: odd legs start with player 1, even legs with player 2.
  const nextTurnPlayerId = nextLeg % 2 === 1 ? match.player1Id : match.player2Id;

  return {
    kind: 'leg_won',
    newThrow,
    matchPatch: {
      player1LegsWon,
      player2LegsWon,
      currentLeg: nextLeg,
      player1Score: config.startingScore,
      player2Score: config.startingScore,
      currentTurnPlayerId: nextTurnPlayerId,
    },
    nextLeg,
    nextTurnPlayerId,
    player1LegsWon,
    player2LegsWon,
  };
}

export interface PlanUndoInput {
  match: Match;
  lastThrow: Throw;
  /** Opponent's last remaining score in the undone throw's leg, if they threw at all. */
  opponentScoreAfterInLeg: number | null;
  startingScore: number;
}

/** Computes the match state after removing the most recent throw. */
export function planUndo({ match, lastThrow, opponentScoreAfterInLeg, startingScore }: PlanUndoInput): MatchPatch {
  const throwerIsPlayer1 = lastThrow.playerId === match.player1Id;

  if (lastThrow.scoreAfter !== 0) {
    return {
      ...(throwerIsPlayer1 ? { player1Score: lastThrow.scoreBefore } : { player2Score: lastThrow.scoreBefore }),
      currentTurnPlayerId: lastThrow.playerId,
    };
  }

  // The undone throw finished a leg (and possibly the match).
  const opponentScore = opponentScoreAfterInLeg ?? startingScore;
  return {
    status: 'in_progress',
    winnerId: null,
    endedAt: null,
    currentLeg: lastThrow.legNumber,
    player1LegsWon: throwerIsPlayer1 ? Math.max(0, match.player1LegsWon - 1) : match.player1LegsWon,
    player2LegsWon: throwerIsPlayer1 ? match.player2LegsWon : Math.max(0, match.player2LegsWon - 1),
    player1Score: throwerIsPlayer1 ? lastThrow.scoreBefore : opponentScore,
    player2Score: throwerIsPlayer1 ? opponentScore : lastThrow.scoreBefore,
    currentTurnPlayerId: lastThrow.playerId,
  };
}

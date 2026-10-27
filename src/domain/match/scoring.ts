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
      winnerId: string;
      nextLeg: number;
      nextTurnPlayerId: string | null;
      player1LegsWon: number;
      player2LegsWon: number;
      wonByMaxTurns?: boolean;
    }
  | {
      kind: 'leg_draw';
      newThrow: NewThrow;
      matchPatch: MatchPatch;
      tiedScore: number;
      roundNumber: number;
    }
  | {
      kind: 'match_won';
      newThrow: NewThrow;
      winnerId: string;
      player1LegsWon: number;
      player2LegsWon: number;
      wonByMaxTurns?: boolean;
    };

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

export function getLegStarterPlayerId(
  match: Pick<Match, 'player1Id' | 'player2Id' | 'starterPlayerId'>,
  legNumber: number
): string | null {
  const leg1Starter = match.starterPlayerId || match.player1Id;
  const leg1Opponent = leg1Starter === match.player1Id ? match.player2Id : match.player1Id;
  return legNumber % 2 === 1 ? leg1Starter : leg1Opponent;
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

  const currentRoundNumber = Math.floor(throwsInCurrentLeg / 2) + 1;
  const isDoubles = config.teamFormat === 'doubles';
  const currentThrowerSlot: 1 | 2 =
    isDoubles && (match.currentThrowerSlot === 1 || match.currentThrowerSlot === 2)
      ? match.currentThrowerSlot
      : (Math.floor(throwsInCurrentLeg / 2) % 2 === 0 ? 1 : 2);

  const nextThrowerSlot: 1 | 2 =
    isDoubles && config.doublesRotationMode === 'continuous'
      ? (Math.floor((throwsInCurrentLeg + 1) / 2) % 2 === 0 ? 1 : 2)
      : (Math.floor((throwsInCurrentLeg + 1) / 2) % 2 === 0 ? 1 : 2);

  const doublesTurnPatch = isDoubles ? { currentThrowerSlot: nextThrowerSlot } : {};
  const doublesNextLegPatch = isDoubles
    ? { currentThrowerSlot: config.doublesRotationMode === 'continuous' ? nextThrowerSlot : 1 }
    : {};

  const newThrow: NewThrow = {
    matchId: match.id,
    playerId,
    legNumber: match.currentLeg,
    roundNumber: currentRoundNumber,
    scoreBefore,
    pointsScored: validation.isBust ? 0 : pointsScored,
    scoreAfter: validation.scoreAfter,
    isBust: validation.isBust,
    throwerSlot: isDoubles ? currentThrowerSlot : null,
  };

  const maxTurns = config.maxTurnsPerLeg ?? match.maxTurnsPerLeg;
  const totalThrowsInLeg = throwsInCurrentLeg + 1;
  const isMaxTurnsReached = Boolean(maxTurns && totalThrowsInLeg >= maxTurns * 2);

  const starterId = config.starterPlayerId || match.starterPlayerId || match.player1Id;
  const opponentOfStarterId = starterId === match.player1Id ? match.player2Id : match.player1Id;

  if (validation.isBust) {
    if (isMaxTurnsReached) {
      // Round completed on a bust at max turns: compare scores
      const currentFinalScore = scoreBefore; // score reverted on bust
      const opponentScore = player1Throws ? match.player2Score : match.player1Score;

      if (currentFinalScore === opponentScore) {
        return {
          kind: 'leg_draw',
          newThrow,
          matchPatch: { currentTurnPlayerId: opponentId, ...doublesTurnPatch },
          tiedScore: currentFinalScore,
          roundNumber: currentRoundNumber,
        };
      }

      const legWinnerId = currentFinalScore < opponentScore ? playerId : opponentId!;
      const winnerIsP1 = legWinnerId === match.player1Id;
      const player1LegsWon = winnerIsP1 ? match.player1LegsWon + 1 : match.player1LegsWon;
      const player2LegsWon = winnerIsP1 ? match.player2LegsWon : match.player2LegsWon + 1;
      const winnerLegs = winnerIsP1 ? player1LegsWon : player2LegsWon;

      if (winnerLegs >= config.legsToWin) {
        return { kind: 'match_won', newThrow, winnerId: legWinnerId, player1LegsWon, player2LegsWon, wonByMaxTurns: true };
      }

      const nextLeg = match.currentLeg + 1;
      const nextTurnPlayerId = nextLeg % 2 === 1 ? starterId : opponentOfStarterId;

      return {
        kind: 'leg_won',
        newThrow,
        winnerId: legWinnerId,
        matchPatch: {
          player1LegsWon,
          player2LegsWon,
          currentLeg: nextLeg,
          player1Score: config.startingScore,
          player2Score: config.startingScore,
          currentTurnPlayerId: nextTurnPlayerId,
          ...doublesNextLegPatch,
        },
        nextLeg,
        nextTurnPlayerId,
        player1LegsWon,
        player2LegsWon,
        wonByMaxTurns: true,
      };
    }

    return {
      kind: 'bust',
      newThrow,
      matchPatch: { currentTurnPlayerId: opponentId, ...doublesTurnPatch },
      restoredScore: scoreBefore,
      nextTurnPlayerId: opponentId,
    };
  }

  if (!validation.isWinningCheckout) {
    if (isMaxTurnsReached) {
      const currentFinalScore = validation.scoreAfter;
      const opponentScore = player1Throws ? match.player2Score : match.player1Score;

      if (currentFinalScore === opponentScore) {
        return {
          kind: 'leg_draw',
          newThrow,
          matchPatch: {
            ...(player1Throws ? { player1Score: validation.scoreAfter } : { player2Score: validation.scoreAfter }),
            currentTurnPlayerId: opponentId,
            ...doublesTurnPatch,
          },
          tiedScore: currentFinalScore,
          roundNumber: currentRoundNumber,
        };
      }

      const legWinnerId = currentFinalScore < opponentScore ? playerId : opponentId!;
      const winnerIsP1 = legWinnerId === match.player1Id;
      const player1LegsWon = winnerIsP1 ? match.player1LegsWon + 1 : match.player1LegsWon;
      const player2LegsWon = winnerIsP1 ? match.player2LegsWon : match.player2LegsWon + 1;
      const winnerLegs = winnerIsP1 ? player1LegsWon : player2LegsWon;

      if (winnerLegs >= config.legsToWin) {
        return { kind: 'match_won', newThrow, winnerId: legWinnerId, player1LegsWon, player2LegsWon, wonByMaxTurns: true };
      }

      const nextLeg = match.currentLeg + 1;
      const nextTurnPlayerId = nextLeg % 2 === 1 ? starterId : opponentOfStarterId;

      return {
        kind: 'leg_won',
        newThrow,
        winnerId: legWinnerId,
        matchPatch: {
          player1LegsWon,
          player2LegsWon,
          currentLeg: nextLeg,
          player1Score: config.startingScore,
          player2Score: config.startingScore,
          currentTurnPlayerId: nextTurnPlayerId,
          ...doublesNextLegPatch,
        },
        nextLeg,
        nextTurnPlayerId,
        player1LegsWon,
        player2LegsWon,
        wonByMaxTurns: true,
      };
    }

    return {
      kind: 'normal',
      newThrow,
      matchPatch: {
        ...(player1Throws ? { player1Score: validation.scoreAfter } : { player2Score: validation.scoreAfter }),
        currentTurnPlayerId: opponentId,
        ...doublesTurnPatch,
      },
      scoreAfter: validation.scoreAfter,
      nextTurnPlayerId: opponentId,
    };
  }

  const player1LegsWon = player1Throws ? match.player1LegsWon + 1 : match.player1LegsWon;
  const player2LegsWon = player1Throws ? match.player2LegsWon : match.player2LegsWon + 1;
  const winnerLegs = player1Throws ? player1LegsWon : player2LegsWon;

  if (winnerLegs >= config.legsToWin) {
    return { kind: 'match_won', newThrow, winnerId: playerId, player1LegsWon, player2LegsWon };
  }

  const nextLeg = match.currentLeg + 1;
  const nextTurnPlayerId = nextLeg % 2 === 1 ? starterId : opponentOfStarterId;

  return {
    kind: 'leg_won',
    newThrow,
    winnerId: playerId,
    matchPatch: {
      player1LegsWon,
      player2LegsWon,
      currentLeg: nextLeg,
      player1Score: config.startingScore,
      player2Score: config.startingScore,
      currentTurnPlayerId: nextTurnPlayerId,
      ...doublesNextLegPatch,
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
  const didEndLeg = lastThrow.scoreAfter === 0 || lastThrow.legNumber < match.currentLeg || match.status === 'completed';

  if (!didEndLeg) {
    return {
      ...(throwerIsPlayer1 ? { player1Score: lastThrow.scoreBefore } : { player2Score: lastThrow.scoreBefore }),
      currentTurnPlayerId: lastThrow.playerId,
      ...(lastThrow.throwerSlot ? { currentThrowerSlot: lastThrow.throwerSlot } : {}),
    };
  }

  // The undone throw finished a leg (and possibly the match).
  const opponentScore = opponentScoreAfterInLeg ?? startingScore;
  const legWinnerWasP1 = lastThrow.scoreAfter === 0
    ? throwerIsPlayer1
    : lastThrow.scoreAfter !== opponentScore
      ? (throwerIsPlayer1 ? lastThrow.scoreAfter < opponentScore : opponentScore < lastThrow.scoreAfter)
      : (match.player1LegsWon > match.player2LegsWon);

  return {
    status: 'in_progress',
    winnerId: null,
    endedAt: null,
    currentLeg: lastThrow.legNumber,
    player1LegsWon: legWinnerWasP1 ? Math.max(0, match.player1LegsWon - 1) : match.player1LegsWon,
    player2LegsWon: !legWinnerWasP1 ? Math.max(0, match.player2LegsWon - 1) : match.player2LegsWon,
    player1Score: throwerIsPlayer1 ? lastThrow.scoreBefore : opponentScore,
    player2Score: throwerIsPlayer1 ? opponentScore : lastThrow.scoreBefore,
    currentTurnPlayerId: lastThrow.playerId,
    ...(lastThrow.throwerSlot ? { currentThrowerSlot: lastThrow.throwerSlot } : {}),
  };
}

export interface ThrowEditUpdate {
  id: string;
  scoreBefore: number;
  pointsScored: number;
  scoreAfter: number;
}

export type ThrowEditPlan =
  | { kind: 'invalid'; reason: string }
  | { kind: 'ok'; updates: ThrowEditUpdate[]; finalScore: number };

/**
 * Re-scores one player's throws in a leg after correcting a single throw.
 * Later throws keep their points and the remaining score is recomputed; the
 * edit is rejected if it would turn a later throw into a bust or checkout.
 */
export function planThrowEdit(input: {
  playerLegThrows: Throw[];
  throwId: string;
  pointsScored: number;
  startingScore: number;
}): ThrowEditPlan {
  const { playerLegThrows, throwId, pointsScored, startingScore } = input;
  const targetIndex = playerLegThrows.findIndex((th) => th.id === throwId);
  if (targetIndex === -1) return { kind: 'invalid', reason: 'Throw not found.' };

  const updates: ThrowEditUpdate[] = [];
  let running = startingScore;

  for (let i = 0; i < playerLegThrows.length; i++) {
    const th = playerLegThrows[i];
    const isTarget = i === targetIndex;

    if (!isTarget && th.isBust) {
      updates.push({ id: th.id, scoreBefore: running, pointsScored: 0, scoreAfter: running });
      continue;
    }

    const points = isTarget ? pointsScored : th.pointsScored;
    const validation = validateDartThrow(running, points, false);
    if (!validation.isValid) return { kind: 'invalid', reason: validation.reason || 'Invalid score entered.' };
    if (validation.isBust || validation.isWinningCheckout) {
      return { kind: 'invalid', reason: 'This change would alter how the leg ends.' };
    }

    updates.push({ id: th.id, scoreBefore: running, pointsScored: points, scoreAfter: validation.scoreAfter });
    running = validation.scoreAfter;
  }

  return { kind: 'ok', updates, finalScore: running };
}

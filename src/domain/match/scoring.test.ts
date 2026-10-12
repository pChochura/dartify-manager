import { describe, expect, it } from 'vitest';
import { planThrow, planUndo } from './scoring';
import type { Match, Throw } from './types';

const baseMatch: Match = {
  id: 'm1',
  tournamentId: 't1',
  boardId: null,
  status: 'in_progress',
  round: 1,
  matchOrder: 1,
  phaseIndex: 0,
  groupNumber: null,
  gameMode: '501',
  legsToWin: 2,
  player1Id: 'p1',
  player2Id: 'p2',
  refereeId: null,
  player1Score: 501,
  player2Score: 501,
  player1LegsWon: 0,
  player2LegsWon: 0,
  currentLeg: 1,
  currentTurnPlayerId: 'p1',
  winnerId: null,
  nextMatchId: null,
  nextMatchSlot: null,
  nextLoserMatchId: null,
  nextLoserMatchSlot: null,
  startedAt: null,
  endedAt: null,
  updatedAt: null,
};

const config = { startingScore: 501, legsToWin: 2 };
type PlanOverrides = Partial<Omit<Parameters<typeof planThrow>[0], 'match'>> & { match?: Partial<Match> };
const plan = (overrides: PlanOverrides = {}) => {
  const { match, ...rest } = overrides;
  return planThrow({
    match: { ...baseMatch, ...match },
    playerId: 'p1',
    pointsScored: 100,
    isManualBust: false,
    config,
    throwsInCurrentLeg: 0,
    ...rest,
  });
};

describe('planThrow', () => {
  it('rejects invalid scores', () => {
    expect(plan({ pointsScored: 181 })).toMatchObject({ kind: 'invalid' });
  });

  it('applies a normal throw and passes the turn', () => {
    const result = plan();
    expect(result).toMatchObject({
      kind: 'normal',
      scoreAfter: 401,
      nextTurnPlayerId: 'p2',
      matchPatch: { player1Score: 401, currentTurnPlayerId: 'p2' },
    });
    if (result.kind === 'normal') expect(result.newThrow).toMatchObject({ roundNumber: 1, scoreBefore: 501 });
  });

  it('updates player 2 score and computes the round number', () => {
    const result = plan({ playerId: 'p2', throwsInCurrentLeg: 3 });
    expect(result).toMatchObject({ kind: 'normal', matchPatch: { player2Score: 401 } });
    if (result.kind === 'normal') expect(result.newThrow.roundNumber).toBe(2);
  });

  it('records a bust without changing the score', () => {
    const result = plan({ match: { player1Score: 40 }, pointsScored: 60 });
    expect(result).toMatchObject({ kind: 'bust', restoredScore: 40, nextTurnPlayerId: 'p2' });
    if (result.kind === 'bust') {
      expect(result.newThrow).toMatchObject({ pointsScored: 0, scoreAfter: 40, isBust: true });
      expect(result.matchPatch).toEqual({ currentTurnPlayerId: 'p2' });
    }
  });

  it('wins a leg and alternates the starter', () => {
    const result = plan({ match: { player1Score: 40 }, pointsScored: 40 });
    expect(result).toMatchObject({
      kind: 'leg_won',
      nextLeg: 2,
      nextTurnPlayerId: 'p2',
      player1LegsWon: 1,
      matchPatch: { player1Score: 501, player2Score: 501, currentLeg: 2 },
    });
  });

  it('wins the match on the deciding leg', () => {
    expect(plan({ match: { player1Score: 40, player1LegsWon: 1 }, pointsScored: 40 })).toMatchObject({
      kind: 'match_won',
      player1LegsWon: 2,
      player2LegsWon: 0,
    });
  });
});

describe('planUndo', () => {
  const lastThrow: Throw = {
    id: 't',
    matchId: 'm1',
    playerId: 'p1',
    legNumber: 1,
    roundNumber: 1,
    scoreBefore: 501,
    pointsScored: 100,
    scoreAfter: 401,
    isBust: false,
    createdAt: null,
  };

  it('restores the score and turn for a normal throw', () => {
    expect(planUndo({ match: { ...baseMatch, player1Score: 401 }, lastThrow, opponentScoreAfterInLeg: null, startingScore: 501 })).toEqual({
      player1Score: 501,
      currentTurnPlayerId: 'p1',
    });
  });

  it('reopens a finished match when undoing a checkout', () => {
    const patch = planUndo({
      match: { ...baseMatch, status: 'completed', winnerId: 'p1', player1LegsWon: 2, player1Score: 0, currentLeg: 3 },
      lastThrow: { ...lastThrow, legNumber: 2, scoreBefore: 40, scoreAfter: 0 },
      opponentScoreAfterInLeg: 120,
      startingScore: 501,
    });
    expect(patch).toMatchObject({
      status: 'in_progress',
      winnerId: null,
      currentLeg: 2,
      player1LegsWon: 1,
      player1Score: 40,
      player2Score: 120,
    });
  });

  it('falls back to the starting score when the opponent has not thrown', () => {
    const patch = planUndo({
      match: baseMatch,
      lastThrow: { ...lastThrow, scoreBefore: 40, scoreAfter: 0 },
      opponentScoreAfterInLeg: null,
      startingScore: 501,
    });
    expect(patch.player2Score).toBe(501);
  });
});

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
  starterPlayerId: null,
  maxTurnsPerLeg: null,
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

  it('respects custom starter and alternates legs accordingly', () => {
    // If p2 was chosen as the starter of the match:
    const resultLeg1 = plan({
      match: { player1Score: 40, starterPlayerId: 'p2' },
      pointsScored: 40,
    });
    // Leg 2 should be started by p1 (opponent of starter)
    expect(resultLeg1).toMatchObject({
      kind: 'leg_won',
      nextLeg: 2,
      nextTurnPlayerId: 'p1',
    });

    // Leg 2 finishes -> Leg 3 should be started by p2 (the starter)
    const resultLeg2 = plan({
      match: { currentLeg: 2, player1Score: 40, starterPlayerId: 'p2' },
      pointsScored: 40,
    });
    expect(resultLeg2).toMatchObject({
      kind: 'leg_won',
      nextLeg: 3,
      nextTurnPlayerId: 'p2',
    });
  });

  it('awards leg to lower score when max rounds per leg is reached', () => {
    // 15 rounds max = 30 total throws. P2 throws the 30th throw (throwsInCurrentLeg = 29)
    // P1's remaining score is 120. P2 has 100 and scores 40 -> remaining 60.
    // 60 < 120 -> P2 wins the leg!
    const result = plan({
      playerId: 'p2',
      pointsScored: 40,
      throwsInCurrentLeg: 29,
      config: { ...config, maxTurnsPerLeg: 15 },
      match: { player1Score: 120, player2Score: 100 },
    });

    expect(result).toMatchObject({
      kind: 'leg_won',
      winnerId: 'p2',
      player2LegsWon: 1,
      wonByMaxTurns: true,
      nextLeg: 2,
    });
  });

  it('awards leg to opponent if current thrower has higher score at max rounds', () => {
    // P1's remaining score is 50. P2 has 120 and scores 20 -> remaining 100.
    // 50 < 100 -> P1 wins the leg!
    const result = plan({
      playerId: 'p2',
      pointsScored: 20,
      throwsInCurrentLeg: 29,
      config: { ...config, maxTurnsPerLeg: 15 },
      match: { player1Score: 50, player2Score: 120 },
    });

    expect(result).toMatchObject({
      kind: 'leg_won',
      winnerId: 'p1',
      player1LegsWon: 1,
      wonByMaxTurns: true,
      nextLeg: 2,
    });
  });

  it('returns leg_draw when scores are equal at max rounds limit', () => {
    // P1's score is 60. P2 has 80 and scores 20 -> remaining 60.
    // 60 === 60 -> Draw!
    const result = plan({
      playerId: 'p2',
      pointsScored: 20,
      throwsInCurrentLeg: 29,
      config: { ...config, maxTurnsPerLeg: 15 },
      match: { player1Score: 60, player2Score: 80 },
    });

    expect(result).toMatchObject({
      kind: 'leg_draw',
      tiedScore: 60,
      roundNumber: 15,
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

  it('correctly reverts a leg finished by max turns score comparison', () => {
    // Leg was finished at max turns without reaching 0
    const patch = planUndo({
      match: {
        ...baseMatch,
        currentLeg: 2,
        player2LegsWon: 1,
        player1Score: 501,
        player2Score: 501,
      },
      lastThrow: {
        ...lastThrow,
        playerId: 'p2',
        legNumber: 1,
        scoreBefore: 100,
        pointsScored: 40,
        scoreAfter: 60,
      },
      opponentScoreAfterInLeg: 120, // p1 had 120
      startingScore: 501,
    });

    expect(patch).toMatchObject({
      status: 'in_progress',
      currentLeg: 1,
      player2LegsWon: 0,
      player1Score: 120,
      player2Score: 100,
      currentTurnPlayerId: 'p2',
    });
  });

  describe('doubles mode', () => {
    const doublesConfig = { startingScore: 501, legsToWin: 2, teamFormat: 'doubles' as const };

    it('assigns throwerSlot and passes to next thrower slot', () => {
      const result = plan({
        config: doublesConfig,
        match: { currentThrowerSlot: 1 },
        throwsInCurrentLeg: 0,
      });

      expect(result).toMatchObject({
        kind: 'normal',
        nextTurnPlayerId: 'p2',
        matchPatch: {
          currentTurnPlayerId: 'p2',
          currentThrowerSlot: 1, // Next is Team 2, Slot 1
        },
      });
      if (result.kind === 'normal') {
        expect(result.newThrow.throwerSlot).toBe(1);
      }
    });

    it('reverts currentThrowerSlot on undo', () => {
      const patch = planUndo({
        match: { ...baseMatch, currentThrowerSlot: 2 },
        lastThrow: { ...lastThrow, throwerSlot: 1 },
        opponentScoreAfterInLeg: null,
        startingScore: 501,
      });

      expect(patch.currentThrowerSlot).toBe(1);
    });
  });
});

import { describe, expect, it } from 'vitest';
import {
  calculateBracketDimensions,
  calculateDoubleEliminationStructure,
  getBracketSeedOrder,
  getStartingScore,
  resolveMatchGameMode,
  resolveMatchLegsToWin,
} from './bracket-utils';

describe('getStartingScore', () => {
  it('maps game modes to starting scores', () => {
    expect(getStartingScore('301')).toBe(301);
    expect(getStartingScore('501')).toBe(501);
    expect(getStartingScore('701')).toBe(701);
    expect(getStartingScore('1001')).toBe(1001);
    expect(getStartingScore('cricket')).toBe(0);
    expect(getStartingScore('cricket_standard')).toBe(0);
    expect(getStartingScore('cricket_cutthroat')).toBe(0);
    expect(getStartingScore('201')).toBe(201);
    expect(getStartingScore('801')).toBe(801);
  });

  it('defaults to 501', () => {
    expect(getStartingScore('unknown')).toBe(501);
    expect(getStartingScore('')).toBe(501);
    expect(getStartingScore('-5')).toBe(501);
  });
});

describe('calculateBracketDimensions', () => {
  it('rejects fewer than two players', () => {
    expect(() => calculateBracketDimensions(1)).toThrow();
  });

  it('computes byes for non power-of-two fields', () => {
    expect(calculateBracketDimensions(6)).toEqual({
      playerCount: 6,
      bracketSize: 8,
      totalRounds: 3,
      byes: 2,
      competingInR1: 4,
      matchesInR1: 4,
    });
  });

  it('has no byes for exact power of two', () => {
    expect(calculateBracketDimensions(8).byes).toBe(0);
  });
});

describe('getBracketSeedOrder', () => {
  it('produces standard seeding', () => {
    expect(getBracketSeedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });

  it('contains every seed exactly once', () => {
    expect([...getBracketSeedOrder(16)].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 16 }, (_, i) => i + 1)
    );
  });
});

describe('resolveMatchGameMode', () => {
  it('prefers explicit override if passed', () => {
    expect(
      resolveMatchGameMode({
        overrideGameMode: '701',
        match: { game_mode: '501' },
        tournament: { game_mode: '301' },
      })
    ).toBe('701');
  });

  it('infers 701 from initial throws even if tournament is 501', () => {
    expect(
      resolveMatchGameMode({
        match: { game_mode: null },
        tournament: { game_mode: '501' },
        throws: [
          { round_number: 1, score_before: 701 },
          { round_number: 1, score_before: 701 },
          { round_number: 2, score_before: 641 },
        ],
      })
    ).toBe('701');
  });

  it('prefers cricket if match.game_mode is cricket', () => {
    expect(
      resolveMatchGameMode({
        match: { game_mode: 'cricket' },
        tournament: { game_mode: '501' },
      })
    ).toBe('cricket');
  });

  it('prefers cricket variants (cricket_standard, cricket_cutthroat) if match.game_mode is cricket variant', () => {
    expect(
      resolveMatchGameMode({
        match: { game_mode: 'cricket_standard' },
        tournament: { game_mode: '501' },
      })
    ).toBe('cricket_standard');
    expect(
      resolveMatchGameMode({
        match: { game_mode: 'cricket_cutthroat' },
        tournament: { game_mode: '501' },
      })
    ).toBe('cricket_cutthroat');
  });

  it('resolves tournament cricket variant when match has 501 default and no throws', () => {
    expect(
      resolveMatchGameMode({
        match: { game_mode: '501' },
        tournament: { game_mode: 'cricket_standard' },
        throws: [],
      })
    ).toBe('cricket_standard');
  });

  it('uses match.game_mode when throws are absent', () => {
    expect(
      resolveMatchGameMode({
        match: { game_mode: '301' },
        tournament: { game_mode: '501' },
        throws: [],
      })
    ).toBe('301');
  });

  it('resolves phase gameMode when match game_mode is absent', () => {
    expect(
      resolveMatchGameMode({
        match: { game_mode: null, phase_index: 1 },
        tournament: {
          game_mode: '501',
          phases: [
            { name: 'Groups', format: 'groups', gameMode: '501' },
            { name: 'Finals', format: 'single_elimination', gameMode: '701' },
          ],
        },
      })
    ).toBe('701');
  });

  it('falls back to tournament game_mode and then 501', () => {
    expect(resolveMatchGameMode({ tournament: { game_mode: '301' } })).toBe('301');
    expect(resolveMatchGameMode({})).toBe('501');
  });

  it('resolves to cricket if tournament.game_mode is cricket even if match.game_mode was 501 when no non-zero throws exist', () => {
    expect(
      resolveMatchGameMode({
        match: { game_mode: '501' },
        tournament: { game_mode: 'cricket' },
        throws: [],
      })
    ).toBe('cricket');
  });

  it('remains cricket when cricket throws with scoreBefore > 0 (e.g. 20, 40) are present', () => {
    expect(
      resolveMatchGameMode({
        match: { game_mode: '501' },
        tournament: { game_mode: 'cricket' },
        throws: [
          { roundNumber: 1, scoreBefore: 0 },
          { roundNumber: 1, scoreBefore: 0 },
          { roundNumber: 2, scoreBefore: 20 },
        ],
      })
    ).toBe('cricket');
  });

  it('resolves to cricket if any throw contains cricketDarts', () => {
    expect(
      resolveMatchGameMode({
        match: { game_mode: '501' },
        tournament: { game_mode: '501' },
        throws: [
          {
            roundNumber: 1,
            scoreBefore: 20,
            cricketDarts: [{ target: 20, multiplier: 3 }],
          } as unknown as { score_before?: number; round_number?: number },
        ],
      })
    ).toBe('cricket');
  });

  it('does not infer X01 game mode from low non-standard scores (< 101)', () => {
    expect(
      resolveMatchGameMode({
        match: { game_mode: null },
        tournament: { game_mode: '501' },
        throws: [{ roundNumber: 1, scoreBefore: 20 }],
      })
    ).toBe('501');
  });
});

describe('resolveMatchLegsToWin', () => {
  it('resolves legs to win through override, match, phase, tournament, fallback', () => {
    expect(resolveMatchLegsToWin({ overrideLegsToWin: 5, match: { legs_to_win: 3 } })).toBe(5);
    expect(resolveMatchLegsToWin({ match: { legs_to_win: 4 } })).toBe(4);
    expect(
      resolveMatchLegsToWin({
        match: { phase_index: 0 },
        tournament: {
          phases: [{ name: 'Phase 1', format: 'groups', legsToWin: 3 }],
          legs_to_win: 2,
        },
      })
    ).toBe(3);
    expect(resolveMatchLegsToWin({ tournament: { legs_to_win: 4 } })).toBe(4);
    expect(resolveMatchLegsToWin({})).toBe(2);
  });
});

describe('calculateDoubleEliminationStructure', () => {
  it('calculates full double elimination without cutoff (singleEliminationCutoff = false)', () => {
    // 16 players: 31 matches, 6 rounds
    const de16 = calculateDoubleEliminationStructure(16, false);
    expect(de16.totalMatches).toBe(31);
    expect(de16.totalRounds).toBe(6);
    expect(de16.rounds.reduce((sum, r) => sum + r.matchesCount, 0)).toBe(31);
    expect(de16.rounds[de16.rounds.length - 2].roundTitleKey).toBe('final');
    expect(de16.rounds[de16.rounds.length - 1].roundTitleKey).toBe('resetFinal');

    // 8 players: 15 matches, 5 rounds
    const de8 = calculateDoubleEliminationStructure(8, false);
    expect(de8.totalMatches).toBe(15);
    expect(de8.totalRounds).toBe(5);

    // 4 players: 7 matches, 4 rounds
    const de4 = calculateDoubleEliminationStructure(4, false);
    expect(de4.totalMatches).toBe(7);
    expect(de4.totalRounds).toBe(4);
  });

  it('calculates double elimination with single elimination cutoff (singleEliminationCutoff = true)', () => {
    // 16 players with cutoff at QF (Top 8): 27 matches, 5 rounds
    const de16 = calculateDoubleEliminationStructure(16, true);
    expect(de16.totalMatches).toBe(27);
    expect(de16.totalRounds).toBe(5);
    expect(de16.rounds.reduce((sum, r) => sum + r.matchesCount, 0)).toBe(27);
    expect(de16.rounds[2].roundTitleKey).toBe('quarterfinals');
    expect(de16.rounds[3].roundTitleKey).toBe('semifinals');
    expect(de16.rounds[4].roundTitleKey).toBe('final');

    // 8 players with cutoff at SF (Top 4): 13 matches, 4 rounds
    const de8 = calculateDoubleEliminationStructure(8, true);
    expect(de8.totalMatches).toBe(13);
    expect(de8.totalRounds).toBe(4);

    // 4 players: 6 matches, 3 rounds
    const de4 = calculateDoubleEliminationStructure(4, true);
    expect(de4.totalMatches).toBe(6);
    expect(de4.totalRounds).toBe(3);
  });
});

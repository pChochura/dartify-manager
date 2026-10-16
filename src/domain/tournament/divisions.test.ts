import { describe, it, expect } from 'vitest';
import {
  isBoardEligibleForDivision,
  resolveDivisionsForBoard,
  isEligibleForConsolation,
  resolveDivisionSemanticKey,
} from './divisions';

describe('Tournament Divisions Domain', () => {
  describe('isBoardEligibleForDivision', () => {
    it('returns true when assignedBoards is null or empty (shared pool)', () => {
      expect(isBoardEligibleForDivision(1, null)).toBe(true);
      expect(isBoardEligibleForDivision(4, undefined)).toBe(true);
      expect(isBoardEligibleForDivision(8, [])).toBe(true);
    });

    it('returns true when board is explicitly assigned', () => {
      expect(isBoardEligibleForDivision(2, [1, 2, 3])).toBe(true);
      expect(isBoardEligibleForDivision(5, [5, 6])).toBe(true);
    });

    it('returns false when board is not in explicitly assigned list', () => {
      expect(isBoardEligibleForDivision(4, [1, 2, 3])).toBe(false);
      expect(isBoardEligibleForDivision(1, [5, 6])).toBe(false);
    });
  });

  describe('resolveDivisionsForBoard', () => {
    const divisions = [
      { id: 'div-open', assignedBoards: [1, 2, 3, 4] },
      { id: 'div-women', assignedBoards: [5, 6] },
      { id: 'div-lucky', assignedBoards: null }, // shared pool
    ];

    it('returns explicit division if board is specifically assigned', () => {
      expect(resolveDivisionsForBoard(1, divisions)).toEqual(['div-open']);
      expect(resolveDivisionsForBoard(5, divisions)).toEqual(['div-women']);
    });

    it('returns shared pool divisions for boards without explicit assignment', () => {
      // Board 7 and 8 are not explicitly assigned to Open or Women
      expect(resolveDivisionsForBoard(7, divisions)).toEqual(['div-lucky']);
      expect(resolveDivisionsForBoard(8, divisions)).toEqual(['div-lucky']);
    });

    it('returns all shared pool divisions if multiple divisions are in shared pool', () => {
      const allShared = [
        { id: 'div-open', assignedBoards: null },
        { id: 'div-juniors', assignedBoards: [] },
      ];
      expect(resolveDivisionsForBoard(2, allShared)).toEqual(['div-open', 'div-juniors']);
    });
  });

  describe('isEligibleForConsolation', () => {
    it('returns true for round 1 loser of main tournament with consolation enabled', () => {
      expect(
        isEligibleForConsolation({
          matchRound: 1,
          phaseIndex: 0,
          isMainTournament: true,
          hasConsolationEnabled: true,
        })
      ).toBe(true);
    });

    it('returns false for round 2+ losers', () => {
      expect(
        isEligibleForConsolation({
          matchRound: 2,
          phaseIndex: 0,
          isMainTournament: true,
          hasConsolationEnabled: true,
        })
      ).toBe(false);
    });

    it('returns false if consolation is disabled', () => {
      expect(
        isEligibleForConsolation({
          matchRound: 1,
          phaseIndex: 0,
          isMainTournament: true,
          hasConsolationEnabled: false,
        })
      ).toBe(false);
    });

    it('returns false if match is not in main tournament (e.g. already in consolation)', () => {
      expect(
        isEligibleForConsolation({
          matchRound: 1,
          phaseIndex: 0,
          isMainTournament: false,
          hasConsolationEnabled: true,
        })
      ).toBe(false);
    });
  });

  describe('resolveDivisionSemanticKey', () => {
    it('resolves empty or null to open', () => {
      expect(resolveDivisionSemanticKey(null)).toBe('open');
      expect(resolveDivisionSemanticKey(undefined)).toBe('open');
      expect(resolveDivisionSemanticKey('')).toBe('open');
    });

    it('resolves English and Polish Open variations', () => {
      expect(resolveDivisionSemanticKey('Open')).toBe('open');
      expect(resolveDivisionSemanticKey('Open / Main')).toBe('open');
      expect(resolveDivisionSemanticKey('Open / Główny')).toBe('open');
      expect(resolveDivisionSemanticKey('Główny')).toBe('open');
    });

    it('resolves English and Polish Women variations', () => {
      expect(resolveDivisionSemanticKey('Women')).toBe('women');
      expect(resolveDivisionSemanticKey('Kobiety')).toBe('women');
    });

    it('resolves English and Polish Juniors variations', () => {
      expect(resolveDivisionSemanticKey('Juniors')).toBe('juniors');
      expect(resolveDivisionSemanticKey('Juniorzy')).toBe('juniors');
    });

    it('resolves English and Polish Lucky Loser variations', () => {
      expect(resolveDivisionSemanticKey('Lucky Loser')).toBe('lucky_loser');
      expect(resolveDivisionSemanticKey('Turniej pocieszenia')).toBe('lucky_loser');
      expect(resolveDivisionSemanticKey('Pocieszenia')).toBe('lucky_loser');
    });

    it('returns null for unknown custom division names', () => {
      expect(resolveDivisionSemanticKey('Veterans +50')).toBeNull();
      expect(resolveDivisionSemanticKey('Masters')).toBeNull();
    });
  });
});


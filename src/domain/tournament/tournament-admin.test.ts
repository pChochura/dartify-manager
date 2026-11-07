import { describe, expect, it } from 'vitest';
import { planBoardReassignment, validateBoardReassignment } from './board-reassignment';
import { parseNicknameList, planAddPlayer, planBulkAddPlayers, validateNickname } from './roster';
import { planBoardCountChange, validateTournamentSettings } from './settings';
import { createTournamentPhase, serializeTournamentPhases } from './phases';

const phasesJson = JSON.stringify(serializeTournamentPhases([createTournamentPhase('single_elimination', 16, 0)]));
const valid = { name: 'Friday Open', boardsCount: '4', maxPlayers: '16', legsToWin: '3', phasesJson };

describe('validateTournamentSettings', () => {
  it('accepts valid input and applies defaults', () => {
    const result = validateTournamentSettings({ name: ' Cup ', phasesJson });
    expect(result).toMatchObject({
      ok: true,
      value: { name: 'Cup', gameMode: '501', boardsCount: 2, maxPlayers: 16, legsToWin: 2, isPrivate: false, password: null },
    });
  });

  it('accepts private tournament with password', () => {
    const result = validateTournamentSettings({ ...valid, isPrivate: true, password: '  secret123  ' });
    expect(result).toMatchObject({
      ok: true,
      value: { isPrivate: true, password: 'secret123' },
    });
  });

  it('handles requirePasswordForRegistration setting', () => {
    const defaultRes = validateTournamentSettings({ ...valid });
    expect(defaultRes.ok && defaultRes.value.requirePasswordForRegistration).toBe(false);

    const onRes = validateTournamentSettings({ ...valid, requirePasswordForRegistration: true });
    expect(onRes.ok && onRes.value.requirePasswordForRegistration).toBe(true);

    const stringOnRes = validateTournamentSettings({ ...valid, requirePasswordForRegistration: 'true' });
    expect(stringOnRes.ok && stringOnRes.value.requirePasswordForRegistration).toBe(true);
  });

  it('handles requiresFee and entryFeeAmount settings', () => {
    const defaultRes = validateTournamentSettings({ ...valid });
    expect(defaultRes.ok && defaultRes.value.requiresFee).toBe(true);
    expect(defaultRes.ok && defaultRes.value.entryFeeAmount).toBeNull();

    const withAmount = validateTournamentSettings({ ...valid, requiresFee: true, entryFeeAmount: ' 30 zł ' });
    expect(withAmount.ok && withAmount.value.requiresFee).toBe(true);
    expect(withAmount.ok && withAmount.value.entryFeeAmount).toBe('30 zł');

    const offRes = validateTournamentSettings({ ...valid, requiresFee: false, entryFeeAmount: '30 zł' });
    expect(offRes.ok && offRes.value.requiresFee).toBe(false);
    expect(offRes.ok && offRes.value.entryFeeAmount).toBeNull();

    const stringOffRes = validateTournamentSettings({ ...valid, requiresFee: 'false' });
    expect(stringOffRes.ok && stringOffRes.value.requiresFee).toBe(false);
  });

  it('handles maxTurnsPerLeg and whoStartsResolver settings', () => {
    const defaultRes = validateTournamentSettings({ ...valid });
    expect(defaultRes.ok && defaultRes.value.maxTurnsPerLeg).toBeNull();
    expect(defaultRes.ok && defaultRes.value.whoStartsResolver).toBe(false);

    const withTurns = validateTournamentSettings({ ...valid, maxTurnsPerLeg: 20, whoStartsResolver: true });
    expect(withTurns.ok && withTurns.value.maxTurnsPerLeg).toBe(20);
    expect(withTurns.ok && withTurns.value.whoStartsResolver).toBe(true);

    const withStringTurns = validateTournamentSettings({ ...valid, maxTurnsPerLeg: ' 15 ', whoStartsResolver: 'true' });
    expect(withStringTurns.ok && withStringTurns.value.maxTurnsPerLeg).toBe(15);
    expect(withStringTurns.ok && withStringTurns.value.whoStartsResolver).toBe(true);

    const invalidLow = validateTournamentSettings({ ...valid, maxTurnsPerLeg: 4 });
    expect(invalidLow.ok).toBe(false);

    const invalidHigh = validateTournamentSettings({ ...valid, maxTurnsPerLeg: 101 });
    expect(invalidHigh.ok).toBe(false);
  });

  it('accepts custom board numbers and derives boardsCount', () => {
    const result = validateTournamentSettings({ ...valid, boardNumbers: [5, 2, 5, 2] });
    expect(result).toMatchObject({
      ok: true,
      value: {
        boardsCount: 2,
        boardNumbers: [2, 5],
      },
    });
  });

  it('accepts serialized boardNumbersJson', () => {
    const result = validateTournamentSettings({ ...valid, boardNumbersJson: '[1, 4, 8]' });
    expect(result).toMatchObject({
      ok: true,
      value: {
        boardsCount: 3,
        boardNumbers: [1, 4, 8],
      },
    });
  });

  it('accepts valid schedule and check-in deadline', () => {
    const result = validateTournamentSettings({
      ...valid,
      startsAt: '2026-10-24T18:00:00.000Z',
      checkInDeadline: '2026-10-24T17:45:00.000Z',
      allowLateRegistration: true,
    });
    expect(result).toMatchObject({
      ok: true,
      value: {
        startsAt: '2026-10-24T18:00:00.000Z',
        checkInDeadline: '2026-10-24T17:45:00.000Z',
        allowLateRegistration: true,
      },
    });
  });

  it('rejects check-in deadline after tournament start time', () => {
    const result = validateTournamentSettings({
      ...valid,
      startsAt: '2026-10-24T18:00:00.000Z',
      checkInDeadline: '2026-10-24T18:30:00.000Z',
    });
    expect(result.ok).toBe(false);
    expect(result).toMatchObject({
      error: { message: 'Check-in deadline cannot be after the tournament start time.' },
    });
  });

  it.each([
    [{ name: 'ab' }, 'at least 3 characters'],
    [{ boardsCount: '0' }, 'boards'],
    [{ boardsCount: '33' }, 'boards'],
    [{ maxPlayers: '1' }, 'Max players'],
    [{ maxPlayers: 'abc' }, 'Max players'],
    [{ legsToWin: '11' }, 'Legs to win'],
    [{ phasesJson: null }, 'Phase settings'],
    [{ phasesJson: '{bad' }, 'Phase settings'],
    [{ password: 'a'.repeat(65) }, 'Password must not exceed 64 characters'],
  ])('rejects %j', (override, message) => {
    const result = validateTournamentSettings({ ...valid, ...override });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toContain(message);
  });
});

describe('planBoardCountChange', () => {
  it('adds, removes or keeps boards', () => {
    expect(planBoardCountChange(2, 4)).toEqual({ action: 'add', boardNumbers: [3, 4] });
    expect(planBoardCountChange(4, 2)).toEqual({ action: 'remove', keepUpTo: 2 });
    expect(planBoardCountChange(3, 3)).toEqual({ action: 'none' });
  });
});

describe('roster rules', () => {
  const open = { status: 'open', maxPlayers: 4 };

  it('validates nickname length', () => {
    expect(validateNickname(' a ').ok).toBe(false);
    expect(validateNickname('x'.repeat(31)).ok).toBe(false);
    expect(validateNickname(' Ann ')).toEqual({ ok: true, value: 'Ann' });
  });

  it('plans adding a player within capacity of an open tournament', () => {
    expect(planAddPlayer(open, 2)).toEqual({ ok: true, value: { seedNumber: 3 } });
    expect(planAddPlayer(open, 4)).toMatchObject({ ok: false });
    expect(planAddPlayer({ ...open, status: 'in_progress' }, 0)).toMatchObject({ ok: false });
  });

  it('parses nickname lists case-insensitively without duplicates', () => {
    expect(parseNicknameList('Ann, bob;\nann\n x ,Cy')).toEqual(['Ann', 'bob', 'Cy']);
  });

  it('plans bulk adds with seeds after existing players', () => {
    const result = planBulkAddPlayers(open, ['Cy', 'Di'], ['Ann', 'Bob']);
    expect(result).toEqual({ ok: true, value: { records: [{ nickname: 'Cy', seedNumber: 3 }, { nickname: 'Di', seedNumber: 4 }] } });
  });

  it('treats bulk added names in doubles as individual unpaired entries to be paired next', () => {
    const doublesOpen = { ...open, teamFormat: 'doubles' as const, maxPlayers: 2 }; // 2 pairs = 4 player slots
    const result = planBulkAddPlayers(doublesOpen, ['Alice', 'Bob', 'Charlie'], []);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.records).toEqual([
      { nickname: 'Alice', seedNumber: 1, extra: { isUnpaired: true, teamPlayer1Name: 'Alice' } },
      { nickname: 'Bob', seedNumber: 2, extra: { isUnpaired: true, teamPlayer1Name: 'Bob' } },
      { nickname: 'Charlie', seedNumber: 3, extra: { isUnpaired: true, teamPlayer1Name: 'Charlie' } },
    ]);
  });

  it('rejects bulk adds over capacity or with duplicates', () => {
    expect(planBulkAddPlayers(open, ['a1', 'b1', 'c1'], ['x1', 'y1'])).toMatchObject({ ok: false });
    const dup = planBulkAddPlayers(open, ['ANN'], ['Ann']);
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.error.message).toContain('ANN');
  });
});

describe('planBoardReassignment', () => {
  const now = '2026-01-01T00:00:00Z';
  const match = { id: 'm1', boardId: 'old', startedAt: null };

  it('unassigns a match and frees its board', () => {
    expect(planBoardReassignment(match, null, [], now)).toEqual({
      matchesToUnassign: ['m1'],
      boardsToFree: ['old'],
      assignment: null,
      redistribute: true,
    });
  });

  it('moves the match, bumps the occupant and frees the old board', () => {
    const plan = planBoardReassignment(match, 'new', [{ id: 'm2', boardId: 'new', startedAt: null }], now);
    expect(plan).toEqual({
      matchesToUnassign: ['m2'],
      boardsToFree: ['old'],
      assignment: { matchId: 'm1', boardId: 'new', startedAt: now },
      redistribute: true,
    });
  });

  it('keeps the original start time and does not redistribute when the board is unchanged', () => {
    const plan = planBoardReassignment({ id: 'm1', boardId: 'b', startedAt: 'earlier' }, 'b', [], now);
    expect(plan.assignment?.startedAt).toBe('earlier');
    expect(plan.boardsToFree).toEqual([]);
    expect(plan.redistribute).toBe(false);
  });
});

describe('validateBoardReassignment', () => {
  const match = { id: 'm1', boardId: null, startedAt: null };

  it('permits unassigning board (target null)', () => {
    expect(validateBoardReassignment(match, null, [])).toEqual({ ok: true, value: true });
  });

  it('permits moving to idle board', () => {
    expect(validateBoardReassignment(match, 'b1', [])).toEqual({ ok: true, value: true });
  });

  it('permits moving to board with scheduled/calling match', () => {
    expect(validateBoardReassignment(match, 'b1', [{ id: 'm2', boardId: 'b1', startedAt: null, status: 'calling' }])).toEqual({
      ok: true,
      value: true,
    });
  });

  it('rejects reassignment when target board has active match in progress', () => {
    const res = validateBoardReassignment(match, 'b1', [
      { id: 'm2', boardId: 'b1', startedAt: '2026-01-01', status: 'in_progress' },
    ]);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('conflict');
      expect(res.error.message).toContain('active match in progress');
    }
  });
});

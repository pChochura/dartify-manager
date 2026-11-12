import { describe, expect, it } from 'vitest';
import { err, ok } from '@/lib/result';
import { authorizeOrganizer, generatePin, planPinRotation, planPinVerification } from '@/domain/board/pin';
import { canLeave, planJoin } from '@/domain/tournament/join';
import { regenerateBoardPin, verifyBoardPin } from '@/application/board/board-access';
import {
  joinTournament,
  leaveTournament,
  updatePlayerRegistration,
  checkActiveTournamentSessions,
} from '@/application/join/join-use-cases';
import type { BoardAccessDeps, BoardAccessRecord } from '@/application/board/ports';
import type { JoinRepository } from '@/application/join/ports';

describe('pin rules', () => {
  it('generates four-digit pins', () => {
    expect(generatePin(() => 0)).toBe('1000');
    expect(generatePin(() => 0.9999)).toBe('9999');
  });

  it('verifies against the stored pin ignoring whitespace', () => {
    const creds = { pin: '1234', pinVersion: null, sessionToken: null };
    expect(planPinVerification(creds, ' 1234 ')).toMatchObject({ kind: 'granted', pinVersion: 1, needsNewSessionToken: true });
    expect(planPinVerification(creds, '0000')).toEqual({ kind: 'denied' });
  });

  it('generates a pin for boards without one', () => {
    expect(planPinVerification({ pin: null, pinVersion: null, sessionToken: null }, '1000', () => 0)).toEqual({
      kind: 'pin_generated',
      pin: '1000',
      granted: true,
    });
  });

  it('bumps the version when rotating', () => {
    expect(planPinRotation(3, () => 0)).toEqual({ pin: '1000', pinVersion: 4 });
    expect(planPinRotation(null, () => 0).pinVersion).toBe(2);
  });

  it('only blocks organizers who do not own the tournament', () => {
    expect(authorizeOrganizer('a', 'b').ok).toBe(false);
    expect(authorizeOrganizer('a', 'a').ok).toBe(true);
    expect(authorizeOrganizer(null, 'a').ok).toBe(true);
  });
});

function boardDeps(record: Partial<BoardAccessRecord> | null) {
  const calls: string[] = [];
  const deps: BoardAccessDeps = {
    boards: {
      findForVerification: async () => (record ? { id: 'b', tournamentId: 't', boardNumber: 2, pin: '1234', pinVersion: 2, sessionToken: null, ...record } : null),
      findWithOrganizer: async () => (record ? { id: 'b', tournamentId: 't', pinVersion: 2, organizerId: 'owner' } : null),
      setPin: async (_id, pin) => void calls.push(`pin:${pin}`),
      setSessionToken: async (_id, token) => void calls.push(`token:${token}`),
      rotateCredentials: async (_id, c) => (calls.push(`rotate:${c.pin}:${c.pinVersion}:${c.sessionToken}`), ok(true as const)),
    },
    clock: { now: () => 'now' },
    random: () => 0,
    newToken: () => 'tok',
  };
  return { deps, calls };
}

describe('board access use-cases', () => {
  it('grants access and issues a session token once', async () => {
    const { deps, calls } = boardDeps({});
    const result = await verifyBoardPin(deps, 'b', '1234');
    expect(result).toEqual(ok({ boardNumber: 2, tournamentId: 't', pinVersion: 2, sessionToken: 'tok' }));
    expect(calls).toEqual(['token:tok']);
  });

  it('rejects wrong pins, empty input and unknown boards', async () => {
    expect((await verifyBoardPin(boardDeps({}).deps, 'b', '9999')).ok).toBe(false);
    expect((await verifyBoardPin(boardDeps({}).deps, 'b', '')).ok).toBe(false);
    expect((await verifyBoardPin(boardDeps(null).deps, 'b', '1234')).ok).toBe(false);
  });

  it('rotates credentials only for the owning organizer', async () => {
    const { deps, calls } = boardDeps({});
    expect((await regenerateBoardPin(deps, 'intruder', 'b')).ok).toBe(false);
    expect(calls).toEqual([]);
    expect(await regenerateBoardPin(deps, 'owner', 'b')).toEqual(ok({ pin: '1000', pinVersion: 3, tournamentId: 't' }));
    expect(calls).toEqual(['rotate:1000:3:tok']);
  });
});

describe('join rules', () => {
  const open = { id: 't', status: 'open', maxPlayers: 2 };

  it('gates joining by status and capacity', () => {
    expect(planJoin(open, 1)).toEqual(ok({ seedNumber: 2, isLate: false }));
    expect(planJoin(open, 2).ok).toBe(false);
    expect(planJoin({ ...open, isDraft: true }, 0)).toMatchObject({
      ok: false,
      error: { message: 'Tournament is currently in draft mode and not accepting registrations.' },
    });
    expect(planJoin({ ...open, status: 'in_progress' }, 0)).toMatchObject({ error: { message: 'Tournament has already started.' } });
    expect(planJoin({ ...open, status: 'completed' }, 0)).toMatchObject({ error: { message: 'Registration is closed for this tournament.' } });
    expect(canLeave('in_progress').ok).toBe(false);
  });

  it('handles check-in deadlines and late registration policy', () => {
    const past = '2026-10-24T17:45:00.000Z';
    const now = new Date('2026-10-24T18:00:00.000Z');

    const strict = { ...open, checkInDeadline: past, allowLateRegistration: false };
    expect(planJoin(strict, 0, now)).toMatchObject({
      ok: false,
      error: { code: 'invalid_state' },
    });

    const flexible = { ...open, checkInDeadline: past, allowLateRegistration: true };
    expect(planJoin(flexible, 0, now)).toEqual(ok({ seedNumber: 1, isLate: true }));
  });

  const repo = (overrides: Partial<JoinRepository> = {}): JoinRepository => ({
    findBySlug: async () => open,
    countPlayers: async () => 0,
    nicknameTaken: async () => false,
    addPlayer: async (t, nickname, seed) => ok({ id: 'p', nickname, seed_number: seed, tournament_id: t }),
    updatePlayer: async (t, id, nickname) => ok({ id, nickname, seed_number: 1, tournament_id: t }),
    removePlayer: async () => ok(true as const),
    syncProfileIdentity: async () => {},
    checkTournamentsActiveStatus: async () => [],
    ...overrides,
  });

  it('joins and leaves', async () => {
    expect(await joinTournament(repo(), 's', ' Ann ')).toMatchObject({ ok: true, value: { tournamentId: 't', player: { nickname: 'Ann', seed_number: 1 } } });
    expect(await leaveTournament(repo(), 's', 'p')).toEqual(ok({ tournamentId: 't' }));
  });

  it('syncs the merged name and nickname to the profile of a logged-in user', async () => {
    const synced: unknown[] = [];
    const r = repo({ syncProfileIdentity: async (id, identity) => void synced.push([id, identity]) });
    const identity = { firstName: 'Ann', lastName: 'Lee', nickname: '@Viper' };
    await joinTournament(r, 's', 'Ann Lee', null, undefined, 'u1', undefined, identity);
    await joinTournament(r, 's', 'Ann Lee', null, undefined, null, undefined, identity);
    expect(synced).toEqual([['u1', { fullName: 'Ann Lee', nickname: 'Viper' }]]);
  });

  it('updates player registration without leaving', async () => {
    const res = await updatePlayerRegistration(repo(), 's', 'p', 'NewNick');
    expect(res).toMatchObject({ ok: true, value: { tournamentId: 't', player: { nickname: 'NewNick' } } });
  });

  it('syncs profile identity when updating player registration for a logged-in user', async () => {
    const synced: unknown[] = [];
    const r = repo({ syncProfileIdentity: async (id, identity) => void synced.push([id, identity]) });
    const identity = { firstName: 'Jane', lastName: 'Doe', nickname: '@Shadow' };
    await updatePlayerRegistration(r, 's', 'p', 'Jane Doe', undefined, undefined, 'u2', identity);
    expect(synced).toEqual([['u2', { fullName: 'Jane Doe', nickname: 'Shadow' }]]);
  });

  it('reports taken nicknames, unknown tournaments and bad nicknames', async () => {
    expect((await joinTournament(repo({ nicknameTaken: async () => true }), 's', 'Ann')).ok).toBe(false);
    expect((await joinTournament(repo({ findBySlug: async () => null }), 's', 'Ann')).ok).toBe(false);
    expect((await joinTournament(repo(), 's', 'a')).ok).toBe(false);
  });

  it('allows joining without password when registration does not require password', async () => {
    const openWithPasswordRepo = repo({
      findBySlug: async () => ({ ...open, password: 'darts', requirePasswordForRegistration: false }),
    });

    const res = await joinTournament(openWithPasswordRepo, 's', 'Ann');
    expect(res.ok).toBe(true);
    expect(res).toMatchObject({ ok: true, value: { tournamentId: 't', player: { nickname: 'Ann' } } });
  });

  it('enforces tournament password gate when registration requires password', async () => {
    const protectedRepo = repo({
      findBySlug: async () => ({ ...open, password: 'darts', requirePasswordForRegistration: true }),
    });

    // Fails with no password or wrong password
    const noPass = await joinTournament(protectedRepo, 's', 'Ann');
    expect(noPass.ok).toBe(false);
    expect(noPass).toEqual(err('unauthorized', 'Incorrect tournament password.'));

    const wrongPass = await joinTournament(protectedRepo, 's', 'Ann', 'wrong');
    expect(wrongPass.ok).toBe(false);
    expect(wrongPass).toEqual(err('unauthorized', 'Incorrect tournament password.'));

    // Succeeds with correct password
    const valid = await joinTournament(protectedRepo, 's', 'Ann', 'darts');
    expect(valid.ok).toBe(true);
    expect(valid).toMatchObject({ ok: true, value: { tournamentId: 't', player: { nickname: 'Ann' } } });
  });

  it('validates custom registration fields when configured', async () => {
    let capturedData: Record<string, unknown> | undefined;
    const customRepo = repo({
      findBySlug: async () => ({
        ...open,
        registrationFields: [
          { id: 'birth_date', label: 'Birth date', type: 'date', required: true },
          { id: 'tshirt', label: 'T-shirt', type: 'select', required: false, options: ['M', 'L'] },
        ],
      }),
      addPlayer: async (t, nickname, seed, data) => {
        capturedData = data;
        return ok({ id: 'p', nickname, seed_number: seed, tournament_id: t });
      },
    });

    // Fails when required field missing
    const missing = await joinTournament(customRepo, 's', 'Ann', null, {});
    expect(missing.ok).toBe(false);

    // Succeeds when required field provided
    const valid = await joinTournament(customRepo, 's', 'Ann', null, {
      birth_date: '1990-01-01',
      tshirt: 'L',
    });
    expect(valid.ok).toBe(true);
    expect(capturedData).toEqual({ birth_date: '1990-01-01', tshirt: 'L' });
  });

  it('enforces 2v2 doubles capacity accounting for pair player slots', async () => {
    // 2 pairs max = 4 player slots total
    const doublesTournament = { ...open, teamFormat: 'doubles' as const, maxPlayers: 2 };
    let currentSlots = 0;
    const doublesRepo = repo({
      findBySlug: async () => doublesTournament,
      countPlayers: async (_id, mode) => {
        if (mode === 'player_slots') return currentSlots;
        return currentSlots;
      },
      addPlayer: async (t, nickname, seed, _data, _u, extra) => {
        const slots = extra?.teamPlayer1Name && extra?.teamPlayer2Name && !extra?.isUnpaired ? 2 : 1;
        currentSlots += slots;
        return ok({ id: 'p', nickname, seed_number: seed, tournament_id: t });
      },
    });

    // 1st pair joins (uses 2 slots)
    const pair1 = await joinTournament(doublesRepo, 's', '', null, undefined, null, {
      teamPlayer1Name: 'Alice',
      teamPlayer2Name: 'Bob',
      isUnpaired: false,
    });
    expect(pair1.ok).toBe(true);
    expect(currentSlots).toBe(2);

    // 1 solo player joins (uses 1 slot, 3 used total)
    const solo1 = await joinTournament(doublesRepo, 's', 'Charlie', null, undefined, null, {
      teamPlayer1Name: 'Charlie',
      isUnpaired: true,
    });
    expect(solo1.ok).toBe(true);
    expect(currentSlots).toBe(3);

    // A pair cannot join now because only 1 slot is remaining (needs 2)
    const pair2 = await joinTournament(doublesRepo, 's', '', null, undefined, null, {
      teamPlayer1Name: 'Dave',
      teamPlayer2Name: 'Eve',
      isUnpaired: false,
    });
    expect(pair2.ok).toBe(false);
    expect(pair2).toMatchObject({ error: { message: 'Only 1 player slot remaining. A pair requires 2 slots.' } });

    // Another solo player can join to fill the 4th slot
    const solo2 = await joinTournament(doublesRepo, 's', 'Frank', null, undefined, null, {
      teamPlayer1Name: 'Frank',
      isUnpaired: true,
    });
    expect(solo2.ok).toBe(true);
    expect(currentSlots).toBe(4);

    // No one else can join (capacity full)
    const overCapacity = await joinTournament(doublesRepo, 's', 'Grace', null, undefined, null, {
      teamPlayer1Name: 'Grace',
      isUnpaired: true,
    });
    expect(overCapacity.ok).toBe(false);
    expect(overCapacity).toMatchObject({ error: { message: 'Tournament capacity (4 players) has been reached.' } });
  });

  it('checks active tournament sessions status via repository', async () => {
    const mockCheck = async (queries: Array<{ tournamentId: string; playerId?: string }>) => [
      {
        tournamentId: queries[0].tournamentId,
        isActive: false,
        status: 'completed' as const,
      },
    ];
    const r = repo({ checkTournamentsActiveStatus: mockCheck });
    const result = await checkActiveTournamentSessions(r, [{ tournamentId: 't-1' }]);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({ tournamentId: 't-1', isActive: false, status: 'completed' });

    const empty = await checkActiveTournamentSessions(r, []);
    expect(empty).toEqual([]);
  });
});


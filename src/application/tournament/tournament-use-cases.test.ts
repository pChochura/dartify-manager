import { describe, expect, it } from 'vitest';
import { err, ok } from '@/lib/result';
import { createTournamentPhase, serializeTournamentPhases } from '@/domain/tournament/phases';
import type { NewTournament, TournamentDeps } from './ports';
import {
  addPlayer,
  cloneTournament,
  confirmAllPlayers,
  markAllPlayersFeePaid,
  createTournament,
  deleteTournament,
  reassignMatchBoard,
  reassignMatchReferee,
  removePlayer,
  resetTournament,
  restoreTournamentSnapshot,
  updatePlayerCheckIn,
  updatePlayerDetails,
  updatePlayerFeePaid,
  updateTournament,
  updateLiveTournament,
  updateTournamentSeeding,
} from './tournament-use-cases';

const phasesJson = JSON.stringify(serializeTournamentPhases([createTournamentPhase('single_elimination', 16, 0)]));
const input = { name: 'Friday Open', boardsCount: 3, maxPlayers: 8, legsToWin: 2, phasesJson };

function createFakes(options: { status?: string; owned?: boolean; slugTaken?: boolean; players?: string[] } = {}) {
  const calls: string[] = [];
  const log = (entry: string): void => {
    calls.push(entry);
  };
  const players = [...(options.players ?? [])];
  const createdTournaments: NewTournament[] = [];

  const deps: TournamentDeps = {
    tournaments: {
      slugExists: async () => !!options.slugTaken,
      create: async (t) => {
        log(`create:${t.slug}`);
        createdTournaments.push(t);
        return ok({ id: 't1' });
      },
      findOwned: async () => (options.owned === false ? null : { id: 't1', status: options.status ?? 'open', maxPlayers: 8 }),
      findSettings: async () => (options.owned === false ? null : {
        name: 'Friday Open',
        gameMode: '501',
        bracketType: 'single_elimination',
        boardsCount: 3,
        maxPlayers: 8,
        legsToWin: 2,
        phases: [createTournamentPhase('single_elimination', 8, 0)],
        isPrivate: true,
        password: 'secret',
        hasGroupReferees: true,
        registrationFields: [],
        startsAt: null,
        checkInDeadline: null,
        allowLateRegistration: false,
        requirePasswordForRegistration: false,
        requiresFee: true,
        entryFeeAmount: null,
        maxTurnsPerLeg: null,
        whoStartsResolver: false,
        teamFormat: 'singles',
        doublesRegistrationMode: 'pairs_only',
        doublesRotationMode: 'leg_reset',
      }),
      updateSettings: async () => (log('updateSettings'), ok(true as const)),
      updateLiveSettings: async (_t, _o, data) => (log(`updateLiveSettings:${data.name || ''}:${data.legsToWin || ''}`), ok(true as const)),
      reopen: async () => (log('reopen'), ok(true as const)),
      setStatus: async (_t, _o, status) => (log(`setStatus:${status}`), ok(true as const)),
      delete: async () => (log('delete'), ok(true as const)),
    },
    boards: {
      create: async (_t, numbers) => (log(`boards.create:${numbers.join(',')}`), ok(true as const)),
      count: async () => 5,
      removeAbove: async (_t, n) => log(`boards.removeAbove:${n}`),
      resetAllToIdle: async () => log('boards.reset'),
      setIdle: async (id) => log(`boards.idle:${id}`),
      activate: async (id, m) => log(`boards.activate:${id}:${m}`),
      syncBoardNumbers: async (_t, numbers) => (log(`boards.sync:${numbers.join(',')}`), ok(true as const)),
    },
    players: {
      count: async () => players.length,
      nicknames: async () => players,
      insert: async (_t, nickname, seed) => (log(`player:${nickname}:${seed}`), ok({ id: 'p', nickname } as never)),
      insertMany: async () => ok(true as const),
      delete: async () => (log('player.delete'), ok(true as const)),
      updateCheckIn: async (_t, id, status, fee) => (log(`checkIn:${id}:${status}:${fee}`), ok(true as const)),
      updateFeePaid: async (_t, id, fee) => (log(`feePaid:${id}:${fee}`), ok(true as const)),
      confirmAll: async () => (log('confirmAll'), ok({ count: players.length })),
      markAllFeePaid: async () => (log('markAllFeePaid'), ok({ count: players.length })),
      updatePlayerData: async (_t, id, data) => (log(`playerData:${id}:${JSON.stringify(data)}`), ok(true as const)),
      updateSeedingOrder: async (_t, ids) => (log(`seedingOrder:${ids.join(',')}`), ok(true as const)),
    },
    matches: {
      findInTournament: async (_t, id) => (id === 'm1' ? { id: 'm1', boardId: 'old', startedAt: null } : null),
      findOnBoard: async () => [{ id: 'other', boardId: 'new', startedAt: null }],
      unassignBoard: async (id) => log(`unassign:${id}`),
      assignBoard: async (id, board) => log(`assign:${id}:${board}`),
      deleteAll: async () => log('matches.deleteAll'),
      findRefereeTarget: async (_t, id) =>
        id === 'm1'
          ? { id: 'm1', player1_id: 'p1', player2_id: 'p2', referee_id: null }
          : null,
      reassignReferee: async (_t, mId, rId) => (log(`reassignReferee:${mId}:${rId}`), ok(true as const)),
      getSnapshot: async () => [{
        id: 'm1',
        round: 1,
        match_order: 1,
        phase_index: 0,
        group_number: null,
        player1_id: 'p1',
        player2_id: 'p2',
        winner_id: null,
        player1_score: 501,
        player2_score: 501,
        player1_legs_won: 0,
        player2_legs_won: 0,
        current_leg: 1,
        current_turn_player_id: 'p1',
        status: 'in_progress',
        board_id: 'b1',
        started_at: '2026-01-01',
        ended_at: null,
        game_mode: '501',
        legs_to_win: 3,
        next_match_id: null,
        next_match_slot: null,
        next_loser_match_id: null,
        next_loser_match_slot: null,
        referee_id: null,
      }],
      restoreSnapshot: async (_t, m) => (log(`restoreSnapshot:${m.length}`), ok(true as const)),
    },
    distributor: { assignQueuedMatches: async () => log('distribute') },
    clock: { now: () => '2026-01-01T00:00:00Z' },
    random: () => 0.5,
  };
  return { deps, calls, createdTournaments };
}

describe('tournament use-cases', () => {
  it('creates a tournament with its boards and a unique slug', async () => {
    const { deps, calls } = createFakes({ slugTaken: true });
    const result = await createTournament(deps, 'u1', input);
    expect(result.ok).toBe(true);
    expect(calls[0]).toMatch(/^create:friday-open.*-i$/);
    expect(calls[1]).toBe('boards.create:1,2,3');
  });

  it('creates a tournament with custom venue board numbers', async () => {
    const { deps, calls } = createFakes();
    const result = await createTournament(deps, 'u1', { ...input, boardNumbers: [2, 4, 6] });
    expect(result.ok).toBe(true);
    expect(calls[1]).toBe('boards.create:2,4,6');
  });

  it('rejects invalid settings before touching storage', async () => {
    const { deps, calls } = createFakes();
    expect((await createTournament(deps, 'u1', { ...input, name: 'x' })).ok).toBe(false);
    expect(calls).toEqual([]);
  });

  it('updates settings and syncs boards only while open', async () => {
    const { deps, calls } = createFakes();
    expect((await updateTournament(deps, 'u1', 't1', input)).ok).toBe(true);
    expect(calls).toEqual(['updateSettings', 'boards.removeAbove:3']);

    const started = createFakes({ status: 'in_progress' });
    expect((await updateTournament(started.deps, 'u1', 't1', input)).ok).toBe(false);
  });

  it('synchronizes custom board numbers when updating open tournament', async () => {
    const { deps, calls } = createFakes();
    const result = await updateTournament(deps, 'u1', 't1', { ...input, boardNumbers: [2, 5] });
    expect(result.ok).toBe(true);
    expect(calls).toEqual(['updateSettings', 'boards.sync:2,5']);
  });

  it('denies everything to non-owners', async () => {
    const { deps, calls } = createFakes({ owned: false });
    const results = await Promise.all([
      resetTournament(deps, 'u2', 't1'),
      deleteTournament(deps, 'u2', 't1'),
      addPlayer(deps, 'u2', 't1', 'Ann'),
      removePlayer(deps, 'u2', 't1', 'p1'),
      reassignMatchBoard(deps, 'u2', 't1', 'm1', null),
    ]);
    expect(results.every((r) => !r.ok && r.error.code === 'unauthorized')).toBe(true);
    expect(calls).toEqual([]);
  });

  it('resets a tournament and generates a rollback snapshot', async () => {
    const { deps, calls } = createFakes({ status: 'in_progress' });
    const res = await resetTournament(deps, 'u1', 't1');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.snapshot.tournamentId).toBe('t1');
      expect(res.value.snapshot.previousStatus).toBe('in_progress');
      expect(res.value.snapshot.matches.length).toBe(1);
    }
    expect(calls).toEqual(['reopen', 'matches.deleteAll', 'boards.reset']);
  });

  it('restores tournament matches, status, and boards from snapshot', async () => {
    const { deps, calls } = createFakes({ status: 'open' });
    const snapshot = {
      tournamentId: 't1',
      previousStatus: 'in_progress',
      timestamp: '2026-01-01T00:00:00Z',
      matches: [{
        id: 'm1',
        round: 1,
        match_order: 1,
        phase_index: 0,
        group_number: null,
        player1_id: 'p1',
        player2_id: 'p2',
        winner_id: null,
        player1_score: 501,
        player2_score: 501,
        player1_legs_won: 0,
        player2_legs_won: 0,
        current_leg: 1,
        current_turn_player_id: 'p1',
        status: 'in_progress',
        board_id: 'b1',
        started_at: '2026-01-01',
        ended_at: null,
        game_mode: '501',
        legs_to_win: 3,
        next_match_id: null,
        next_match_slot: null,
        next_loser_match_id: null,
        next_loser_match_slot: null,
        referee_id: null,
      }],
    };

    const res = await restoreTournamentSnapshot(deps, 'u1', 't1', snapshot);
    expect(res.ok).toBe(true);
    expect(calls).toEqual([
      'matches.deleteAll',
      'restoreSnapshot:1',
      'setStatus:in_progress',
      'boards.reset',
      'boards.activate:b1:m1',
    ]);
  });

  it('adds players with the next seed and refuses removal once started', async () => {
    const { deps, calls } = createFakes({ players: ['a1', 'b1'] });
    expect((await addPlayer(deps, 'u1', 't1', ' Cy ')).ok).toBe(true);
    expect(calls).toEqual(['player:Cy:3']);

    const started = createFakes({ status: 'in_progress' });
    expect((await removePlayer(started.deps, 'u1', 't1', 'p1')).ok).toBe(false);
  });

  it('reassigns a match to a new board and redistributes the freed one', async () => {
    const { deps, calls } = createFakes();
    const result = await reassignMatchBoard(deps, 'u1', 't1', 'm1', 'new');
    expect(result).toEqual(ok(true));
    expect(calls).toEqual(['unassign:other', 'boards.idle:old', 'assign:m1:new', 'boards.activate:new:m1', 'distribute']);
  });

  it('reports unknown matches', async () => {
    const { deps } = createFakes();
    expect(await reassignMatchBoard(deps, 'u1', 't1', 'nope', null)).toEqual(err('not_found', 'Match not found.'));
  });

  it('rejects board reassignment when target board has active match in progress', async () => {
    const { deps } = createFakes();
    deps.matches.findOnBoard = async () => [{ id: 'other', boardId: 'new', startedAt: '2026-01-01', status: 'in_progress' }];
    const result = await reassignMatchBoard(deps, 'u1', 't1', 'm1', 'new');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('conflict');
    }
  });

  it('reassigns match referee or clears it', async () => {
    const { deps, calls } = createFakes();
    const result = await reassignMatchReferee(deps, 'u1', 't1', 'm1', 'p3');
    expect(result).toEqual(ok(true));
    expect(calls).toContain('reassignReferee:m1:p3');

    const clearResult = await reassignMatchReferee(deps, 'u1', 't1', 'm1', null);
    expect(clearResult).toEqual(ok(true));
    expect(calls).toContain('reassignReferee:m1:null');
  });

  it('rejects match referee assignment if referee is player1 or player2', async () => {
    const { deps } = createFakes();
    const res1 = await reassignMatchReferee(deps, 'u1', 't1', 'm1', 'p1');
    expect(res1).toEqual(err('invalid_input', 'A player cannot referee their own match.'));

    const res2 = await reassignMatchReferee(deps, 'u1', 't1', 'm1', 'p2');
    expect(res2).toEqual(err('invalid_input', 'A player cannot referee their own match.'));
  });

  it('rejects match referee assignment if match is not found', async () => {
    const { deps } = createFakes();
    const res = await reassignMatchReferee(deps, 'u1', 't1', 'nope', 'p3');
    expect(res).toEqual(err('not_found', 'Match not found.'));
  });

  it('clones an existing tournament with default (Copy) name', async () => {
    const { deps, calls, createdTournaments } = createFakes();
    const result = await cloneTournament(deps, 'u1', 't1');
    expect(result.ok).toBe(true);
    expect(createdTournaments[0]).toMatchObject({
      name: 'Friday Open (Copy)',
      isPrivate: true,
      isDraft: true,
      password: 'secret',
      clonedFromId: 't1',
    });
    expect(result.ok && result.value.sourceTournamentName).toBe('Friday Open');
    expect(calls[1]).toBe('boards.create:1,2,3');
  });

  it('clones an existing tournament with scheduled date and deadline options', async () => {
    const { deps, createdTournaments } = createFakes();
    const result = await cloneTournament(deps, 'u1', 't1', {
      name: 'Spring Cup 2026',
      startsAt: '2026-11-01T18:00:00.000Z',
      checkInDeadline: '2026-11-01T17:45:00.000Z',
    });
    expect(result.ok).toBe(true);
    expect(createdTournaments[0]).toMatchObject({
      name: 'Spring Cup 2026',
      startsAt: '2026-11-01T18:00:00.000Z',
      checkInDeadline: '2026-11-01T17:45:00.000Z',
      isPrivate: true,
      isDraft: true,
      clonedFromId: 't1',
    });
    expect(result.ok && result.value.sourceTournamentName).toBe('Friday Open');
  });

  it('clones an existing tournament with custom and temporary boards', async () => {
    const { deps, calls, createdTournaments } = createFakes();
    deps.tournaments.findSettings = async () => ({
      name: 'Championship',
      gameMode: '501',
      boardsCount: 4,
      boardNumbers: [1, 2, 7, 8],
      assignedBoards: [1, 2, 7, 8],
      maxPlayers: 16,
      legsToWin: 3,
      phases: [createTournamentPhase('single_elimination', 16, 0)],
      isPrivate: false,
      password: null,
      hasGroupReferees: true,
      registrationFields: [],
      startsAt: null,
      checkInDeadline: null,
      allowLateRegistration: false,
      requirePasswordForRegistration: false,
      requiresFee: true,
      entryFeeAmount: null,
      maxTurnsPerLeg: null,
      whoStartsResolver: false,
      teamFormat: 'singles',
      doublesRegistrationMode: 'pairs_only',
      doublesRotationMode: 'leg_reset',
    });

    const result = await cloneTournament(deps, 'u1', 't1', 'Championship Cloned');
    expect(result.ok).toBe(true);
    expect(createdTournaments[0].name).toBe('Championship Cloned');
    expect(createdTournaments[0].boardsCount).toBe(4);
    expect(createdTournaments[0].boardNumbers).toEqual([1, 2, 7, 8]);
    expect(createdTournaments[0].assignedBoards).toEqual([1, 2, 7, 8]);
    expect(calls[1]).toBe('boards.create:1,2,7,8');
  });

  it('clones an existing tournament with a custom name', async () => {
    const { deps, calls, createdTournaments } = createFakes();
    const result = await cloneTournament(deps, 'u1', 't1', 'Saturday Rematch');
    expect(result.ok).toBe(true);
    expect(createdTournaments[0]).toMatchObject({
      name: 'Saturday Rematch',
      isPrivate: true,
      password: 'secret',
    });
    expect(calls[1]).toBe('boards.create:1,2,3');
  });

  it('refuses to clone if tournament is not found or not owned', async () => {
    const { deps, calls } = createFakes({ owned: false });
    const result = await cloneTournament(deps, 'u1', 't1');
    expect(result.ok).toBe(false);
    expect(result).toEqual(err('not_found', 'Tournament not found or unauthorized.'));
    expect(calls).toEqual([]);
  });

  it('clones an existing tournament with empty phases by falling back to defaults', async () => {
    const { deps, createdTournaments } = createFakes();
    deps.tournaments.findSettings = async () => ({
      name: 'Legacy Tournament',
      gameMode: '501',
      boardsCount: 2,
      maxPlayers: 16,
      legsToWin: 3,
      phases: [],
      isPrivate: false,
      password: null,
      hasGroupReferees: true,
      registrationFields: [],
      startsAt: null,
      checkInDeadline: null,
      allowLateRegistration: false,
      requirePasswordForRegistration: false,
      requiresFee: true,
      entryFeeAmount: null,
      maxTurnsPerLeg: null,
      whoStartsResolver: false,
      teamFormat: 'singles',
      doublesRegistrationMode: 'pairs_only',
      doublesRotationMode: 'leg_reset',
    });

    const result = await cloneTournament(deps, 'u1', 't1', 'Cloned Legacy');
    expect(result.ok).toBe(true);
    expect(createdTournaments[0].name).toBe('Cloned Legacy');
    expect(createdTournaments[0].phases.length).toBe(1);
    expect(createdTournaments[0].phases[0].format).toBe('single_elimination');
  });

  it('handles player check-in, fee paid, confirm all, and updating details', async () => {
    const { deps, calls } = createFakes({ players: ['p1', 'p2'] });

    const checkInRes = await updatePlayerCheckIn(deps, 'u1', 't1', 'p1', 'confirmed', true);
    expect(checkInRes.ok).toBe(true);
    expect(calls).toContain('checkIn:p1:confirmed:true');

    const feeRes = await updatePlayerFeePaid(deps, 'u1', 't1', 'p2', true);
    expect(feeRes.ok).toBe(true);
    expect(calls).toContain('feePaid:p2:true');

    const confirmAllRes = await confirmAllPlayers(deps, 'u1', 't1');
    expect(confirmAllRes.ok).toBe(true);
    expect(calls).toContain('confirmAll');

    const markAllFeeRes = await markAllPlayersFeePaid(deps, 'u1', 't1');
    expect(markAllFeeRes.ok).toBe(true);
    expect(calls).toContain('markAllFeePaid');

    const updateRes = await updatePlayerDetails(deps, 'u1', 't1', 'p1', {
      nickname: 'NewName',
      feePaid: true,
      registrationData: { age: 30 },
    });
    expect(updateRes.ok).toBe(true);
    expect(calls.some((c) => c.startsWith('playerData:p1:'))).toBe(true);
  });

  it('handles updateLiveTournament for live tournaments', async () => {
    const { deps, calls } = createFakes({ status: 'in_progress' });

    // Valid update
    const validRes = await updateLiveTournament(deps, 'u1', 't1', {
      name: 'Championship Live',
      legsToWin: 3,
    });
    expect(validRes.ok).toBe(true);
    expect(calls).toContain('updateLiveSettings:Championship Live:3');

    // Rejects invalid legs to win
    const invalidLegsRes = await updateLiveTournament(deps, 'u1', 't1', {
      legsToWin: 0,
    });
    expect(invalidLegsRes.ok).toBe(false);
    if (!invalidLegsRes.ok) {
      expect(invalidLegsRes.error.code).toBe('invalid_input');
    }

    // Rejects completed tournament
    const { deps: completedDeps } = createFakes({ status: 'completed' });
    const completedRes = await updateLiveTournament(completedDeps, 'u1', 't1', {
      name: 'New Name',
    });
    expect(completedRes.ok).toBe(false);
    if (!completedRes.ok) {
      expect(completedRes.error.code).toBe('invalid_state');
    }
  });

  it('updates tournament seeding when tournament is open and owned', async () => {
    const { deps, calls } = createFakes({ status: 'open' });
    const res = await updateTournamentSeeding(deps, 'u1', 't1', ['p2', 'p1', 'p3']);
    expect(res.ok).toBe(true);
    expect(calls).toContain('seedingOrder:p2,p1,p3');

    // Fails when not owned
    const { deps: unownedDeps } = createFakes({ owned: false });
    const unownedRes = await updateTournamentSeeding(unownedDeps, 'u1', 't1', ['p1']);
    expect(unownedRes.ok).toBe(false);

    // Fails when not in open status
    const { deps: inProgressDeps } = createFakes({ status: 'in_progress' });
    const inProgRes = await updateTournamentSeeding(inProgressDeps, 'u1', 't1', ['p1']);
    expect(inProgRes.ok).toBe(false);
    if (!inProgRes.ok) {
      expect(inProgRes.error.code).toBe('invalid_state');
    }
  });
});


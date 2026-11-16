import { describe, expect, it } from 'vitest';
import type { Match, MatchPatch, Throw } from '@/domain/match/types';
import type { MatchDeps } from './ports';
import { syncMatchSnapshot } from './sync-match-snapshot';
import { claimMatchScoring } from './claim-match-scoring';

function createMatch(overrides: Partial<Match> = {}): Match {
  return {
    id: 'm1',
    tournamentId: 't1',
    boardId: 'b1',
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
    stationSessionId: 'sess-1',
    stationVersion: 5,
    stationLeaseEpoch: 1,
    activeStationName: 'Board 1 Tablet',
    startedAt: null,
    endedAt: null,
    updatedAt: null,
    ...overrides,
  };
}

function createFakes(initial: Match) {
  let match = initial;
  let throwList: Throw[] = [];
  const activatedBoards: string[] = [];
  const completedMatches: unknown[] = [];

  const deps: MatchDeps = {
    matches: {
      findWithTournamentDefaults: async (id) =>
        id === match.id ? { match, tournamentGameMode: '501', tournamentLegsToWin: 2 } : null,
      findById: async (id) => (id === match.id ? match : null),
      update: async (_id, patch: MatchPatch) => {
        match = { ...match, ...patch };
        return match;
      },
      activateBoard: async (id) => {
        activatedBoards.push(id);
      },
    },
    throws: {
      countInLeg: async (_m, leg) => throwList.filter((t) => t.legNumber === leg).length,
      findLast: async () => throwList[throwList.length - 1] ?? null,
      findLastScoreAfterInLeg: async () => null,
      listByMatch: async () => [...throwList],
      insert: async () => null,
      update: async () => {},
      delete: async () => {},
      bulkSync: async (_matchId, incoming) => {
        throwList = [...incoming];
      },
    },
    completion: {
      complete: async (input) => {
        completedMatches.push(input);
        match = {
          ...match,
          status: 'completed',
          winnerId: input.winnerId,
          player1LegsWon: input.player1LegsWon,
          player2LegsWon: input.player2LegsWon,
        };
        return {};
      },
    },
    clock: { now: () => '2026-10-29T12:00:00.000Z' },
  };

  return { deps, getMatch: () => match, getThrows: () => throwList, activatedBoards, completedMatches };
}

describe('syncMatchSnapshot', () => {
  it('successfully syncs snapshot, bulk updates throws, and updates match state', async () => {
    const { deps, getMatch, getThrows } = createFakes(createMatch({ stationVersion: 2 }));
    const throwsToSync: Throw[] = [
      {
        id: 'th-1',
        matchId: 'm1',
        playerId: 'p1',
        legNumber: 1,
        roundNumber: 1,
        scoreBefore: 501,
        pointsScored: 100,
        scoreAfter: 401,
        isBust: false,
        createdAt: '2026-10-29T11:59:00.000Z',
      },
    ];

    const result = await syncMatchSnapshot(deps, {
      matchId: 'm1',
      tournamentId: 't1',
      stationSessionId: 'sess-1',
      stationVersion: 3,
      leaseEpoch: 1,
      stationName: 'Board 1 Tablet',
      status: 'in_progress',
      winnerId: null,
      currentLeg: 1,
      currentTurnPlayerId: 'p2',
      currentThrowerSlot: null,
      player1Score: 401,
      player2Score: 501,
      player1LegsWon: 0,
      player2LegsWon: 0,
      starterPlayerId: 'p1',
      throws: throwsToSync,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.kind).toBe('synced');
    expect(getMatch().player1Score).toBe(401);
    expect(getMatch().player1Average).toBe(100);
    expect(getMatch().currentTurnPlayerId).toBe('p2');
    expect(getMatch().stationVersion).toBe(3);
    expect(getThrows()).toHaveLength(1);
    expect(getThrows()[0].id).toBe('th-1');
  });

  it('rejects sync with lease_superseded if incoming epoch is older than server', async () => {
    const { deps } = createFakes(createMatch({ stationLeaseEpoch: 2 }));

    const result = await syncMatchSnapshot(deps, {
      matchId: 'm1',
      tournamentId: 't1',
      stationSessionId: 'sess-old',
      stationVersion: 10,
      leaseEpoch: 1, // older epoch
      status: 'in_progress',
      winnerId: null,
      currentLeg: 1,
      currentTurnPlayerId: 'p1',
      currentThrowerSlot: null,
      player1Score: 301,
      player2Score: 501,
      player1LegsWon: 0,
      player2LegsWon: 0,
      starterPlayerId: null,
      throws: [],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.kind).toBe('lease_superseded');
    if (result.value.kind === 'lease_superseded') {
      expect(result.value.currentServerEpoch).toBe(2);
      expect(result.value.currentStationName).toBe('Board 1 Tablet');
    }
  });

  it('ignores outdated/replayed snapshots with kind ignored_outdated when version <= server version', async () => {
    const { deps, getMatch } = createFakes(createMatch({ stationVersion: 10, stationLeaseEpoch: 1 }));

    const result = await syncMatchSnapshot(deps, {
      matchId: 'm1',
      tournamentId: 't1',
      stationSessionId: 'sess-1',
      stationVersion: 9, // older version
      leaseEpoch: 1,
      status: 'in_progress',
      winnerId: null,
      currentLeg: 1,
      currentTurnPlayerId: 'p1',
      currentThrowerSlot: null,
      player1Score: 301,
      player2Score: 501,
      player1LegsWon: 0,
      player2LegsWon: 0,
      starterPlayerId: null,
      throws: [],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.kind).toBe('ignored_outdated');
    expect(getMatch().stationVersion).toBe(10); // remains unchanged
  });

  it('completes the match through completion service when isCompleted is true', async () => {
    const { deps, getMatch, completedMatches } = createFakes(createMatch({ stationVersion: 5 }));

    const result = await syncMatchSnapshot(deps, {
      matchId: 'm1',
      tournamentId: 't1',
      stationSessionId: 'sess-1',
      stationVersion: 6,
      leaseEpoch: 1,
      status: 'completed',
      winnerId: 'p1',
      currentLeg: 2,
      currentTurnPlayerId: 'p1',
      currentThrowerSlot: null,
      player1Score: 0,
      player2Score: 320,
      player1LegsWon: 2,
      player2LegsWon: 0,
      starterPlayerId: 'p1',
      throws: [],
      isCompleted: true,
    });

    expect(result.ok).toBe(true);
    expect(completedMatches).toHaveLength(1);
    expect(getMatch().status).toBe('completed');
    expect(getMatch().winnerId).toBe('p1');
    expect(getMatch().player1LegsWon).toBe(2);
    expect(getMatch().player1Score).toBe(0);
    expect(getMatch().player2Score).toBe(320);
    expect(getMatch().currentLeg).toBe(2);
  });
});

describe('claimMatchScoring', () => {
  it('grants lease to new station when no station currently holds the lease', async () => {
    const { deps, getMatch } = createFakes(createMatch({ stationSessionId: null, stationLeaseEpoch: 1 }));

    const res = await claimMatchScoring(deps, {
      matchId: 'm1',
      stationSessionId: 'new-tablet',
      stationName: 'Tablet 2',
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.status).toBe('granted');
    expect(getMatch().stationSessionId).toBe('new-tablet');
    expect(getMatch().activeStationName).toBe('Tablet 2');
    expect(getMatch().stationLeaseEpoch).toBe(1);
  });

  it('returns claimed_by_other when another device is already active and takeover was not forced', async () => {
    const { deps } = createFakes(createMatch({ stationSessionId: 'tablet-1', activeStationName: 'Tablet 1' }));

    const res = await claimMatchScoring(deps, {
      matchId: 'm1',
      stationSessionId: 'tablet-2',
      stationName: 'Tablet 2',
      forceTakeover: false,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.status).toBe('claimed_by_other');
    if (res.value.status === 'claimed_by_other') {
      expect(res.value.currentStationName).toBe('Tablet 1');
      expect(res.value.currentStationSessionId).toBe('tablet-1');
    }
  });

  it('increments lease epoch and grants authority when forceTakeover is true', async () => {
    const { deps, getMatch } = createFakes(
      createMatch({ stationSessionId: 'tablet-1', activeStationName: 'Tablet 1', stationLeaseEpoch: 1 })
    );

    const res = await claimMatchScoring(deps, {
      matchId: 'm1',
      stationSessionId: 'tablet-2',
      stationName: 'Tablet 2',
      forceTakeover: true,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.status).toBe('granted');
    if (res.value.status === 'granted') {
      expect(res.value.leaseEpoch).toBe(2);
    }
    expect(getMatch().stationSessionId).toBe('tablet-2');
    expect(getMatch().stationLeaseEpoch).toBe(2);
    expect(getMatch().activeStationName).toBe('Tablet 2');
  });

  it('rejects claiming on a finished match', async () => {
    const { deps } = createFakes(createMatch({ status: 'completed' }));

    const res = await claimMatchScoring(deps, {
      matchId: 'm1',
      stationSessionId: 'tablet-1',
      stationName: 'Tablet 1',
    });

    expect(res.ok).toBe(false);
  });
});

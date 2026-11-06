import { describe, expect, it } from 'vitest';
import {
  applyAdChange,
  applyChange,
  applyMatchChange,
  isMatchNewlySettled,
  isMatchUpdateAuthoritative,
  reconcileMatchList,
} from './live-state';
import { countRounds, deriveTvBoardView, getFinalMatch, getRoundTitleKey } from './tv-view';
import { createTournamentPhase } from './phases';
import { boardRow, matchRow, playerRow } from './test-fixtures';

describe('applyChange', () => {
  const list = [{ id: 'a', v: 1 }, { id: 'b', v: 2 }];

  it('inserts, updates and deletes without mutating', () => {
    expect(applyChange(list, { type: 'INSERT', row: { id: 'c', v: 3 } })).toHaveLength(3);
    expect(applyChange(list, { type: 'INSERT', row: { id: 'a', v: 9 } })).toEqual([{ id: 'b', v: 2 }, { id: 'a', v: 9 }]);
    expect(applyChange(list, { type: 'UPDATE', row: { id: 'b', v: 5 } })[1]).toEqual({ id: 'b', v: 5 });
    expect(applyChange(list, { type: 'DELETE', id: 'a' })).toEqual([{ id: 'b', v: 2 }]);
    expect(list).toHaveLength(2);
  });

  it('keeps sorted order and ignores duplicate inserts when a sorter is given', () => {
    const sorted = [{ id: 'a', n: 1 }, { id: 'c', n: 3 }];
    const bySeed = (x: { n: number }, y: { n: number }) => x.n - y.n;
    expect(applyChange(sorted, { type: 'INSERT', row: { id: 'b', n: 2 } }, bySeed).map((r) => r.id)).toEqual(['a', 'b', 'c']);
    expect(applyChange(sorted, { type: 'INSERT', row: { id: 'a', n: 1 } }, bySeed)).toBe(sorted);
  });

  it('appends and sorts missing item on UPDATE if not previously present', () => {
    const sorted = [{ id: 'a', n: 1 }, { id: 'c', n: 3 }];
    const bySeed = (x: { n: number }, y: { n: number }) => x.n - y.n;
    expect(applyChange(sorted, { type: 'UPDATE', row: { id: 'b', n: 2 } }, bySeed).map((r) => r.id)).toEqual(['a', 'b', 'c']);
  });

  it('removes item when UPDATE payload contains deleted_at', () => {
    const activeList: Array<{ id: string; v: number; deleted_at: string | null }> = [
      { id: 'a', v: 1, deleted_at: null },
      { id: 'b', v: 2, deleted_at: null },
    ];
    expect(applyChange(activeList, { type: 'UPDATE', row: { id: 'a', v: 1, deleted_at: '2026-10-24T18:00:00Z' } })).toEqual([
      { id: 'b', v: 2, deleted_at: null },
    ]);
  });
});

describe('applyAdChange', () => {
  const ad = (id: string, active: boolean, tournament: string | null) => ({ id, is_active: active, tournament_id: tournament });

  it('only admits active ads for this tournament or global ones', () => {
    expect(applyAdChange([], { type: 'INSERT', row: ad('1', true, null) }, 't')).toHaveLength(1);
    expect(applyAdChange([], { type: 'INSERT', row: ad('1', true, 'other') }, 't')).toHaveLength(0);
    expect(applyAdChange([], { type: 'INSERT', row: ad('1', false, null) }, 't')).toHaveLength(0);
  });

  it('removes an ad that is deactivated by an update', () => {
    expect(applyAdChange([ad('1', true, null)], { type: 'UPDATE', row: ad('1', false, null) }, 't')).toEqual([]);
  });
});

describe('isMatchNewlySettled', () => {
  it('detects only the transition into a settled status', () => {
    expect(isMatchNewlySettled('in_progress', 'completed')).toBe(true);
    expect(isMatchNewlySettled('pending', 'walkover')).toBe(true);
    expect(isMatchNewlySettled('completed', 'completed')).toBe(false);
    expect(isMatchNewlySettled(undefined, 'completed')).toBe(false);
  });
});

describe('applyMatchChange and isMatchUpdateAuthoritative', () => {
  const baseMatch = {
    id: 'm1',
    status: 'in_progress',
    station_lease_epoch: 1,
    station_version: 5,
    player1_score: 301,
  };

  it('rejects stale cloud updates with lower station_version from same epoch', () => {
    const list = [baseMatch];
    const staleCloudUpdate = {
      id: 'm1',
      status: 'in_progress',
      station_lease_epoch: 1,
      station_version: 4, // older
      player1_score: 361, // old score
    };

    expect(isMatchUpdateAuthoritative(baseMatch, staleCloudUpdate)).toBe(false);
    const result = applyMatchChange(list, { type: 'UPDATE', row: staleCloudUpdate });
    expect(result[0].player1_score).toBe(301); // Preserves newer LAN score
    expect(result[0].station_version).toBe(5);
  });

  it('accepts fresh cloud updates with equal or greater station_version', () => {
    const list = [baseMatch];
    const freshCloudUpdate = {
      id: 'm1',
      status: 'in_progress',
      station_lease_epoch: 1,
      station_version: 6,
      player1_score: 241,
    };

    expect(isMatchUpdateAuthoritative(baseMatch, freshCloudUpdate)).toBe(true);
    const result = applyMatchChange(list, { type: 'UPDATE', row: freshCloudUpdate });
    expect(result[0].player1_score).toBe(241);
    expect(result[0].station_version).toBe(6);
  });

  it('accepts updates from a newer lease epoch', () => {
    const list = [baseMatch];
    const newLeaseUpdate = {
      id: 'm1',
      status: 'in_progress',
      station_lease_epoch: 2,
      station_version: 1,
      player1_score: 501,
    };

    expect(isMatchUpdateAuthoritative(baseMatch, newLeaseUpdate)).toBe(true);
    const result = applyMatchChange(list, { type: 'UPDATE', row: newLeaseUpdate });
    expect(result[0].station_lease_epoch).toBe(2);
  });

  it('accepts admin lifecycle changes like reset to pending or walkover regardless of version', () => {
    const list = [baseMatch];
    const adminReset = {
      id: 'm1',
      status: 'pending',
      station_lease_epoch: 1,
      station_version: 0,
      player1_score: 501,
    };

    expect(isMatchUpdateAuthoritative(baseMatch, adminReset)).toBe(true);
    const result = applyMatchChange(list, { type: 'UPDATE', row: adminReset });
    expect(result[0].status).toBe('pending');
  });

  it('reconcileMatchList keeps ahead in-memory match over lagging database snapshot', () => {
    const inMemoryList = [baseMatch];
    const laggingDbSnapshot = [
      {
        id: 'm1',
        status: 'in_progress',
        station_lease_epoch: 1,
        station_version: 4,
        player1_score: 361,
      },
    ];

    const reconciled = reconcileMatchList(inMemoryList, laggingDbSnapshot);
    expect(reconciled[0].player1_score).toBe(301);
    expect(reconciled[0].station_version).toBe(5);
  });
});

describe('tv view derivation', () => {
  const phases = [createTournamentPhase('single_elimination', 4, 0)];
  const matches = [
    matchRow({ id: 'r1a', round: 1, match_order: 1, status: 'completed', winner_id: 'p1' }),
    matchRow({ id: 'r1b', round: 1, match_order: 2, status: 'completed', winner_id: 'p3' }),
    matchRow({ id: 'f', round: 2, match_order: 1, status: 'pending', player1_id: 'p1', player2_id: 'p3' }),
  ];

  it('shows only rounds that still have upcoming matches and queues ready matches', () => {
    const view = deriveTvBoardView(matches, [], phases);
    expect(view.visibleRounds.map((r) => r.round)).toEqual([2]);
    expect(view.queuedMatches.map((m) => m.id)).toEqual(['f']);
    expect(view.maxMatchesInRound).toBe(1);
    expect(view.finalMatch?.id).toBe('f');
  });

  it('counts boards that are active with a live match', () => {
    const live = [matchRow({ id: 'x', board_id: 'b1', status: 'in_progress' })];
    const boards = [boardRow('b1', 1, { status: 'active' }), boardRow('b2', 2, { status: 'active' })];
    expect(deriveTvBoardView(live, boards, phases).activeBoardsCount).toBe(1);
  });

  it('shows nothing upcoming once every match is finished', () => {
    expect(deriveTvBoardView(matches.slice(0, 2), [], phases).visibleRounds).toEqual([]);
  });

  it('uses the reset final for double elimination only once played', () => {
    const double = [createTournamentPhase('double_elimination', 4, 0)];
    const gf = matchRow({ id: 'gf', round: 5 });
    const reset = matchRow({ id: 'reset', round: 6, status: 'pending' });
    expect(getFinalMatch([gf, reset], double)?.id).toBe('gf');
    expect(getFinalMatch([gf, { ...reset, status: 'completed' }], double)?.id).toBe('reset');
    expect(getFinalMatch([gf, { ...reset, status: 'walkover' }], double)?.id).toBe('reset');
  });

  it('labels rounds from the end of the phase', () => {
    expect(getRoundTitleKey('single_elimination', 3, 3)).toBe('final');
    expect(getRoundTitleKey('single_elimination', 2, 3)).toBe('semifinals');
    expect(getRoundTitleKey('single_elimination', 2, 4)).toBe('quarterfinals');
    expect(getRoundTitleKey('single_elimination', 1, 5)).toBe('round1');
    expect(getRoundTitleKey('groups', 2, 2)).toBe('round');
    expect(getRoundTitleKey('double_elimination', 6, 6)).toBe('resetFinal');
    expect(countRounds([matchRow({ round: 3 })], 0)).toBe(3);
  });

  it('displays projected second-stage bracket on TV instead of splitting group phase into rounds', () => {
    const groupPhases = [
      { ...createTournamentPhase('groups', 4, 0), groupCount: 2, qualifiersPerGroup: 2 },
      createTournamentPhase('single_elimination', 4, 1),
    ];
    const testPlayers = ['p1', 'p2', 'p3', 'p4'].map((id) => playerRow(id));

    // When matches are pending / unplayed, bracket is projected and initially empty (null players)
    const pendingMatches = [
      matchRow({ id: 'g1', phase_index: 0, group_number: 1, round: 1, player1_id: 'p1', player2_id: 'p2', status: 'pending' }),
      matchRow({ id: 'g2', phase_index: 0, group_number: 2, round: 1, player1_id: 'p3', player2_id: 'p4', status: 'pending' }),
    ];

    const initialView = deriveTvBoardView(pendingMatches, [], groupPhases, testPlayers);
    // Should NOT show group round 1 as bracket rounds. Should show 2 rounds of knockout (SF + Final)
    expect(initialView.rounds.map((r) => r.title?.kind)).toEqual(['semifinals', 'final']);
    expect(initialView.visibleRounds.map((r) => r.title?.kind)).toEqual(['semifinals', 'final']);
    // Initial slots are empty (null) before any group matches complete
    expect(initialView.rounds[0].matches[0].player1_id).toBeNull();
    expect(initialView.rounds[0].matches[0].player2_id).toBeNull();
    // No final match is crowned during group stage
    expect(initialView.finalMatch).toBeUndefined();

    // When group matches finish, the provisional qualifiers fill into Round 1 of the bracket
    const completedMatches = [
      matchRow({ id: 'g1', phase_index: 0, group_number: 1, round: 1, player1_id: 'p1', player2_id: 'p2', status: 'completed', winner_id: 'p1', player1_legs_won: 2, player2_legs_won: 0 }),
      matchRow({ id: 'g2', phase_index: 0, group_number: 2, round: 1, player1_id: 'p3', player2_id: 'p4', status: 'completed', winner_id: 'p3', player1_legs_won: 2, player2_legs_won: 1 }),
    ];

    const updatedView = deriveTvBoardView(completedMatches, [], groupPhases, testPlayers);
    // Provisional group leaders now populate round 1
    expect(updatedView.rounds[0].matches[0].player1_id).toBe('p1');
    expect(updatedView.rounds[0].matches[0].player2_id).toBe('p4');
    expect(updatedView.rounds[0].matches[1].player1_id).toBe('p3');
    expect(updatedView.rounds[0].matches[1].player2_id).toBe('p2');
    // Group stage still doesn't crown a bracket finalMatch
    expect(updatedView.finalMatch).toBeUndefined();
  });

  it('projects visible elimination rounds on TV scoreboard before tournament start', () => {
    const singlePhases = [createTournamentPhase('single_elimination', 8, 0)];
    const p1 = playerRow('p1');
    const p2 = playerRow('p2');

    const view = deriveTvBoardView([], [], singlePhases, [p1, p2], {
      maxPlayers: 8,
      tournamentId: 't-pre-start',
    });

    expect(view.rounds).toHaveLength(3);
    expect(view.visibleRounds).toHaveLength(3);
    expect(view.rounds.map((r) => r.title?.kind)).toEqual(['quarterfinals', 'semifinals', 'final']);
    // Seed 1 populated, others pending/TBD
    expect(view.rounds[0].matches[0].player1_id).toBe('p1');
    expect(view.rounds[0].matches[0].player2_id).toBeNull();
  });
});

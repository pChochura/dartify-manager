import { describe, expect, it } from 'vitest';
import { planBoardAllocations } from './board-allocation';
import {
  evaluatePhaseProgress,
  evaluatePhaseRollbackEligibility,
  getChampionId,
  getEliminationPhaseWinnerId,
  orderPlayersBySeed,
  resolvePhaseGroupCount,
  shuffleAndSeedPlayers,
} from './phase-progression';
import { createTournamentPhase } from './phases';
import { boardRow, matchRow, playerRow } from './test-fixtures';

describe('planBoardAllocations', () => {
  it('returns nothing without idle boards or playable matches', () => {
    expect(planBoardAllocations([], [matchRow({ player1_id: 'a', player2_id: 'b' })])).toEqual([]);
    expect(planBoardAllocations([boardRow('b1', 1)], [matchRow({ player1_id: 'a' })])).toEqual([]);
  });

  it('assigns a playable match to an idle board', () => {
    const allocations = planBoardAllocations([boardRow('b1', 1)], [matchRow({ id: 'm1', player1_id: 'a', player2_id: 'b' })]);
    expect(allocations).toEqual([{ boardId: 'b1', matchId: 'm1' }]);
  });

  it('does not schedule players who are already on a board', () => {
    const matches = [
      matchRow({ id: 'live', status: 'in_progress', board_id: 'b9', player1_id: 'a', player2_id: 'b' }),
      matchRow({ id: 'next', player1_id: 'a', player2_id: 'c' }),
    ];
    expect(planBoardAllocations([boardRow('b1', 1)], matches)).toEqual([]);
  });
});

describe('seeding', () => {
  it('orders by seed then registration time, unseeded last', () => {
    const players = [
      playerRow('late', { created_at: '2026-01-02T00:00:00Z' }),
      playerRow('seed2', { seed_number: 2 }),
      playerRow('early', { created_at: '2026-01-01T00:00:00Z' }),
      playerRow('seed1', { seed_number: 1 }),
    ];
    expect(orderPlayersBySeed(players).map((p) => p.id)).toEqual(['seed1', 'seed2', 'early', 'late']);
  });

  it('shuffles deterministically with an injected random and reassigns seeds', () => {
    const players = ['a', 'b', 'c'].map((id) => playerRow(id));
    const result = shuffleAndSeedPlayers(players, () => 0);
    expect(result.players.map((p) => p.id)).toEqual(['b', 'c', 'a']);
    expect(result.seedUpdates).toEqual([
      { id: 'b', seed_number: 1 },
      { id: 'c', seed_number: 2 },
      { id: 'a', seed_number: 3 },
    ]);
    expect(players.map((p) => p.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('resolvePhaseGroupCount', () => {
  it('recomputes recommended group counts for the real field size', () => {
    const phase = createTournamentPhase('groups', 32, 0);
    expect(resolvePhaseGroupCount(phase, 32, 8).groupCount).toBe(2);
  });

  it('keeps manually chosen counts and non-group phases', () => {
    const custom = { ...createTournamentPhase('groups', 32, 0), groupCount: 3 };
    expect(resolvePhaseGroupCount(custom, 32, 8)).toBe(custom);
    const knockout = createTournamentPhase('single_elimination', 32, 0);
    expect(resolvePhaseGroupCount(knockout, 32, 8)).toBe(knockout);
  });

  it('forces a single group for round robin', () => {
    const phase = { ...createTournamentPhase('round_robin', 16, 0), groupCount: 4 };
    expect(resolvePhaseGroupCount(phase, 16, 6).groupCount).toBe(1);
  });
});

describe('phase progress', () => {
  const phases = [createTournamentPhase('groups', 8, 0), createTournamentPhase('single_elimination', 8, 1)];
  const single = [createTournamentPhase('single_elimination', 8, 0)];

  it('waits while matches are unresolved', () => {
    expect(evaluatePhaseProgress(phases, [matchRow({ status: 'in_progress' })])).toEqual({ status: 'in_progress' });
  });

  it('advances when the current phase is fully resolved and another follows', () => {
    const matches = [matchRow({ status: 'completed' })];
    expect(evaluatePhaseProgress(phases, matches)).toMatchObject({ status: 'advance', currentPhaseIndex: 0 });
  });

  it('completes the tournament only when a champion exists', () => {
    const final = matchRow({ status: 'completed', winner_id: 'p1' });
    expect(evaluatePhaseProgress(single, [final])).toEqual({ status: 'tournament_complete' });
    expect(evaluatePhaseProgress(single, [matchRow({ status: 'completed' })])).toEqual({ status: 'in_progress' });
  });

  it('keeps tournament in_progress when final is completed but 3rd place playoff is still active', () => {
    const final = matchRow({ round: 2, match_order: 1, status: 'completed', winner_id: 'p1' });
    const playoff = matchRow({ round: 2, match_order: 2, status: 'in_progress', winner_id: null });
    expect(evaluatePhaseProgress(single, [final, playoff])).toEqual({ status: 'in_progress' });
  });

  it('finds champions for both elimination formats', () => {
    expect(getChampionId(single[0], [matchRow({ winner_id: 'p1' })])).toBe('p1');
    const double = createTournamentPhase('double_elimination', 8, 0);
    const grandFinal = matchRow({ id: 'gf', round: 5, winner_id: 'gf-winner' });
    const reset = matchRow({ id: 'r', round: 6, status: 'completed', winner_id: 'reset-winner' });
    expect(getChampionId(double, [grandFinal, reset])).toBe('reset-winner');
    expect(getChampionId(double, [grandFinal, { ...reset, status: 'cancelled' }])).toBe('gf-winner');
  });

  it('safely handles missing or empty phase configurations without throwing', () => {
    expect(getChampionId(undefined, [matchRow({ winner_id: 'p1' })])).toBeNull();
    expect(getChampionId(null, [matchRow({ winner_id: 'p1' })])).toBeNull();

    const final = matchRow({ status: 'completed', winner_id: 'p1' });
    // Empty phases array with completed final match
    expect(evaluatePhaseProgress([], [final])).toEqual({ status: 'tournament_complete' });
    // Match with higher phase_index than configured phases
    const knockoutMatch = matchRow({ phase_index: 1, status: 'completed', winner_id: 'p1' });
    expect(evaluatePhaseProgress(single, [knockoutMatch])).toEqual({ status: 'tournament_complete' });
  });

  it('picks the last played match as elimination phase winner', () => {
    const matches = [
      matchRow({ id: 'r1', round: 1, status: 'completed', winner_id: 'x' }),
      matchRow({ id: 'r2', round: 2, status: 'completed', winner_id: 'champ' }),
      matchRow({ id: 'r3', round: 3, status: 'cancelled', winner_id: 'ignored' }),
    ];
    expect(getEliminationPhaseWinnerId(matches)).toBe('champ');
  });
});

describe('evaluatePhaseRollbackEligibility', () => {
  it('rejects rollback when there are no matches', () => {
    expect(evaluatePhaseRollbackEligibility([])).toEqual({
      canRollback: false,
      currentPhaseIndex: 0,
      reason: 'no_matches',
    });
  });

  it('rejects rollback when tournament is still on initial phase (phase 0)', () => {
    const matches = [
      matchRow({ id: 'm1', phase_index: 0, status: 'completed' }),
      matchRow({ id: 'm2', phase_index: 0, status: 'in_progress' }),
    ];
    expect(evaluatePhaseRollbackEligibility(matches)).toEqual({
      canRollback: false,
      currentPhaseIndex: 0,
      reason: 'initial_phase',
    });
  });

  it('allows rollback when latest phase has only pending or scheduled matches', () => {
    const matches = [
      matchRow({ id: 'g1', phase_index: 0, status: 'completed' }),
      matchRow({ id: 'k1', phase_index: 1, status: 'pending' }),
      matchRow({ id: 'k2', phase_index: 1, status: 'scheduled' }),
    ];
    expect(evaluatePhaseRollbackEligibility(matches)).toEqual({
      canRollback: true,
      currentPhaseIndex: 1,
    });
  });

  it('rejects rollback when latest phase has an active match in progress', () => {
    const matches = [
      matchRow({ id: 'g1', phase_index: 0, status: 'completed' }),
      matchRow({ id: 'k1', phase_index: 1, status: 'in_progress' }),
      matchRow({ id: 'k2', phase_index: 1, status: 'pending' }),
    ];
    expect(evaluatePhaseRollbackEligibility(matches)).toEqual({
      canRollback: false,
      currentPhaseIndex: 1,
      reason: 'phase_in_progress',
    });
  });

  it('rejects rollback when latest phase has any legs won or completed match', () => {
    const matches = [
      matchRow({ id: 'g1', phase_index: 0, status: 'completed' }),
      matchRow({ id: 'k1', phase_index: 1, status: 'pending', player1_legs_won: 1 }),
      matchRow({ id: 'k2', phase_index: 1, status: 'pending' }),
    ];
    expect(evaluatePhaseRollbackEligibility(matches)).toEqual({
      canRollback: false,
      currentPhaseIndex: 1,
      reason: 'phase_in_progress',
    });
  });
});


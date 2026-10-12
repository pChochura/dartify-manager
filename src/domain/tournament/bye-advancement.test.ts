import { describe, expect, it } from 'vitest';
import { planAutomaticByeAdvancement } from './bye-advancement';
import { matchRow } from './test-fixtures';

const NOW = '2026-01-01T00:00:00.000Z';

describe('planAutomaticByeAdvancement', () => {
  it('returns nothing when no match is resolvable', () => {
    const rows = [matchRow({ id: 'a', player1_id: 'p1', player2_id: 'p2' })];
    expect(planAutomaticByeAdvancement(rows, NOW)).toEqual([]);
  });

  it('moves a winner into the parent slot', () => {
    const rows = [
      matchRow({ id: 'a', status: 'completed', winner_id: 'p1', player1_id: 'p1', player2_id: 'p2', next_match_id: 'f', next_match_slot: 1 }),
      matchRow({ id: 'b', status: 'pending', player1_id: 'p3', player2_id: 'p4', next_match_id: 'f', next_match_slot: 2 }),
      matchRow({ id: 'f', round: 2 }),
    ];
    const updates = planAutomaticByeAdvancement(rows, NOW);
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({ id: 'f', player1_id: 'p1', player2_id: null, current_turn_player_id: 'p1' });
  });

  it('turns a match whose other feeder is a finished bye into a bye', () => {
    const rows = [
      matchRow({ id: 'a', status: 'bye', winner_id: 'p1', player1_id: 'p1', next_match_id: 'f', next_match_slot: 1 }),
      matchRow({ id: 'b', status: 'bye', winner_id: 'p2', player1_id: 'p2', next_match_id: 'f', next_match_slot: 2 }),
      matchRow({ id: 'f', round: 2 }),
    ];
    const [final] = planAutomaticByeAdvancement(rows, NOW);
    expect(final).toMatchObject({ id: 'f', status: 'pending', player1_id: 'p1', player2_id: 'p2', current_turn_player_id: 'p1' });
  });

  it('marks an empty fully-resolved match as cancelled and a single-player one as bye', () => {
    const rows = [
      matchRow({ id: 'empty', status: 'cancelled', next_match_id: 'f', next_match_slot: 1 }),
      matchRow({ id: 'solo', status: 'bye', winner_id: 'p1', player1_id: 'p1', next_match_id: 'f', next_match_slot: 2 }),
      matchRow({ id: 'f', round: 2 }),
    ];
    const updates = planAutomaticByeAdvancement(rows, NOW);
    expect(updates.find((m) => m.id === 'f')).toMatchObject({ status: 'bye', winner_id: 'p1', ended_at: NOW });
  });

  it('does not mutate its input', () => {
    const rows = [
      matchRow({ id: 'a', status: 'completed', winner_id: 'p1', player1_id: 'p1', player2_id: 'p2', next_match_id: 'f', next_match_slot: 1 }),
      matchRow({ id: 'f', round: 2 }),
    ];
    planAutomaticByeAdvancement(rows, NOW);
    expect(rows[1].player1_id).toBeNull();
  });
});

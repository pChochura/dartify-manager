import { describe, expect, it } from 'vitest';
import { buildBracketView } from './bracket-view';
import { createTournamentPhase } from './phases';
import { matchRow, playerRow } from './test-fixtures';

const players = ['a', 'b', 'c', 'd'].map((id) => playerRow(id));

describe('buildBracketView', () => {
  it('handles an empty tournament', () => {
    const view = buildBracketView([], players, []);
    expect(view).toEqual({ activePhaseIndex: 0, standings: [], columns: [], championId: null });
  });

  it('titles knockout rounds and finds the champion', () => {
    const phases = [createTournamentPhase('single_elimination', 4, 0)];
    const matches = [
      matchRow({ id: 's1', round: 1, match_order: 1, status: 'completed', winner_id: 'a' }),
      matchRow({ id: 's2', round: 1, match_order: 2, status: 'completed', winner_id: 'c' }),
      matchRow({ id: 'f', round: 2, match_order: 1, status: 'completed', winner_id: 'a' }),
    ];
    const view = buildBracketView(matches, players, phases);
    expect(view.columns.map((c) => c.title.kind)).toEqual(['semifinals', 'final']);
    expect(view.championId).toBe('a');
  });

  it('builds standings for group phases and marks completion', () => {
    const phases = [{ ...createTournamentPhase('groups', 4, 0), groupCount: 1 }, createTournamentPhase('single_elimination', 2, 1)];
    const matches = [
      matchRow({ id: 'g1', phase_index: 0, round: 1, player1_id: 'a', player2_id: 'b', status: 'completed', winner_id: 'a' }),
      matchRow({ id: 'k1', phase_index: 1, round: 1, status: 'pending' }),
    ];
    const view = buildBracketView(matches, players, phases);
    expect(view.activePhaseIndex).toBe(1);
    expect(view.standings).toHaveLength(1);
    expect(view.standings[0].isComplete).toBe(true);
    expect(view.columns[0].title).toEqual({ kind: 'round', round: 1 });
  });
});

import { describe, it, expect } from 'vitest';
import { computeTournamentPlayerStats } from './tournament-stats';
import { playerRow, matchRow, throwRow } from './test-fixtures';
import { createTournamentPhase } from './phases';

describe('computeTournamentPlayerStats', () => {
  it('returns empty stats when no players exist', () => {
    const result = computeTournamentPlayerStats([], []);
    expect(result.allPlayerStats).toEqual([]);
    expect(result.winnerStats).toBeNull();
    expect(result.podium.champion).toBeNull();
  });

  it('correctly aggregates matches, legs, win rates, and 3-dart averages', () => {
    const p1 = playerRow('p1', { nickname: 'Alice' });
    const p2 = playerRow('p2', { nickname: 'Bob' });
    const p3 = playerRow('p3', { nickname: 'Charlie' });
    const p4 = playerRow('p4', { nickname: 'Diana' });

    // Semifinals
    const m1 = matchRow({
      id: 'm1',
      round: 1,
      match_order: 1,
      player1_id: 'p1',
      player2_id: 'p3',
      winner_id: 'p1',
      player1_legs_won: 3,
      player2_legs_won: 1,
      player1_average: 65.0,
      player2_average: 55.0,
      status: 'completed',
    });
    const m2 = matchRow({
      id: 'm2',
      round: 1,
      match_order: 2,
      player1_id: 'p2',
      player2_id: 'p4',
      winner_id: 'p2',
      player1_legs_won: 3,
      player2_legs_won: 2,
      player1_average: 70.0,
      player2_average: 68.0,
      status: 'completed',
    });
    // Final
    const mFinal = matchRow({
      id: 'm4',
      round: 2,
      match_order: 1,
      player1_id: 'p1',
      player2_id: 'p2',
      winner_id: 'p1',
      player1_legs_won: 3,
      player2_legs_won: 2,
      player1_average: 80.0,
      player2_average: 75.0,
      status: 'completed',
    });
    // 3rd place playoff
    const mPlayoff = matchRow({
      id: 'm3',
      round: 2,
      match_order: 2,
      player1_id: 'p3',
      player2_id: 'p4',
      winner_id: 'p3',
      player1_legs_won: 3,
      player2_legs_won: 0,
      player1_average: 60.0,
      player2_average: 50.0,
      status: 'completed',
    });

    const phases = [createTournamentPhase('single_elimination', 4, 0)];
    const mockThrows = [
      throwRow({ player_id: 'p1', points_scored: 180 }),
      throwRow({ player_id: 'p1', points_scored: 140 }),
      throwRow({ player_id: 'p1', points_scored: 100 }),
      throwRow({ player_id: 'p1', points_scored: 60 }), // Below 100, excluded
      throwRow({ player_id: 'p1', points_scored: 100, is_bust: true }), // Bust, excluded
      throwRow({ player_id: 'p2', points_scored: 180 }),
      throwRow({ player_id: 'p2', points_scored: 125 }),
    ];

    const result = computeTournamentPlayerStats(
      [m1, m2, mPlayoff, mFinal],
      [p1, p2, p3, p4],
      phases,
      mockThrows
    );

    // Champion is Alice
    expect(result.winnerStats).toBeDefined();
    expect(result.winnerStats?.player.id).toBe('p1');
    expect(result.winnerStats?.rank).toBe(1);
    expect(result.winnerStats?.matchesPlayed).toBe(2);
    expect(result.winnerStats?.matchesWon).toBe(2);
    expect(result.winnerStats?.winRate).toBe(100);
    expect(result.winnerStats?.legsWon).toBe(6);
    expect(result.winnerStats?.legsLost).toBe(3);
    expect(result.winnerStats?.legDiff).toBe(3);
    // Alice averages: 65.0 in semies, 80.0 in final -> mean 72.5, highest 80.0
    expect(result.winnerStats?.average).toBe(72.5);
    expect(result.winnerStats?.highestAverage).toBe(80.0);
    // Alice high throws: 180, 140, 100
    expect(result.winnerStats?.highThrows).toEqual([180, 140, 100]);
    expect(result.winnerStats?.maxes).toBe(1);
    expect(result.winnerStats?.highTons).toBe(1);
    expect(result.winnerStats?.tons).toBe(1);

    // Runner up is Bob
    const bobStats = result.allPlayerStats.find((s) => s.player.id === 'p2');
    expect(bobStats?.rank).toBe(2);
    expect(bobStats?.matchesWon).toBe(1);
    expect(bobStats?.matchesLost).toBe(1);
    expect(bobStats?.legsWon).toBe(5);
    expect(bobStats?.legsLost).toBe(5);
    expect(bobStats?.average).toBe(72.5);
    expect(bobStats?.highestAverage).toBe(75.0);
    expect(bobStats?.highThrows).toEqual([180, 125]);
    expect(bobStats?.maxes).toBe(1);
    expect(bobStats?.highTons).toBe(0);
    expect(bobStats?.tons).toBe(1);

    // 3rd place is Charlie
    const charlieStats = result.allPlayerStats.find((s) => s.player.id === 'p3');
    expect(charlieStats?.rank).toBe(3);
    expect(charlieStats?.matchesWon).toBe(1);
    expect(charlieStats?.matchesLost).toBe(1);
  });
});

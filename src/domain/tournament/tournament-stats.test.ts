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

    // 4th place is Dave (playoff loser)
    const daveStats = result.allPlayerStats.find((s) => s.player.id === 'p4');
    expect(daveStats?.rank).toBe(4);
    expect(daveStats?.matchesWon).toBe(0);
    expect(daveStats?.matchesLost).toBe(2);
  });

  it('calculates doubles hit, attempts, and double percentage from throws', () => {
    const p1 = playerRow('p1', { nickname: 'Alice' });
    const p2 = playerRow('p2', { nickname: 'Bob' });
    const m1 = matchRow({
      id: 'm1',
      player1_id: 'p1',
      player2_id: 'p2',
      winner_id: 'p1',
      player1_legs_won: 2,
      player2_legs_won: 0,
      status: 'completed',
    });

    const throws = [
      // Alice: Checkout on score_before 40 -> score_after 0 (hit 1, att 1)
      throwRow({ player_id: 'p1', score_before: 40, score_after: 0, points_scored: 40 }),
      // Alice: Missed checkout from score_before 32 -> score_after 16 (att 2)
      throwRow({ player_id: 'p1', score_before: 32, score_after: 16, points_scored: 16 }),
      // Alice: Checkout from 16 -> 0 (hit 2, att 3) -> 2/3 = 66.7%
      throwRow({ player_id: 'p1', score_before: 16, score_after: 0, points_scored: 16 }),
      // Alice: Regular score from 180 (not a checkout attempt)
      throwRow({ player_id: 'p1', score_before: 180, score_after: 80, points_scored: 100 }),

      // Bob: Missed checkout from score_before 50 -> bust (att 1, hit 0)
      throwRow({ player_id: 'p2', score_before: 50, score_after: 50, points_scored: 0, is_bust: true }),
    ];

    const result = computeTournamentPlayerStats([m1], [p1, p2], [], throws);
    const alice = result.allPlayerStats.find((s) => s.player.id === 'p1');
    const bob = result.allPlayerStats.find((s) => s.player.id === 'p2');

    expect(alice?.doublesHit).toBe(2);
    expect(alice?.doublesAttempts).toBe(3);
    expect(alice?.doublePercentage).toBe(66.7);

    expect(bob?.doublesHit).toBe(0);
    expect(bob?.doublesAttempts).toBe(1);
    expect(bob?.doublePercentage).toBe(0);
  });

  it('respects explicit darts_at_double when present on tournament throws', () => {
    const p1 = playerRow('p1', { nickname: 'Alice' });
    const p2 = playerRow('p2', { nickname: 'Bob' });
    const m1 = matchRow({
      id: 'm1',
      player1_id: 'p1',
      player2_id: 'p2',
      winner_id: 'p1',
      player1_legs_won: 1,
      player2_legs_won: 0,
      status: 'completed',
    });

    const throws = [
      // Alice: 2 missed darts at double before checking out on 3rd dart (darts_at_double = 3, hit = 1)
      throwRow({ player_id: 'p1', score_before: 40, score_after: 0, points_scored: 40, darts_at_double: 3 }),
      // Bob: Visit with score_before 40, but player explicitly set up with 0 darts at double
      throwRow({ player_id: 'p2', score_before: 40, score_after: 20, points_scored: 20, darts_at_double: 0 }),
    ];

    const result = computeTournamentPlayerStats([m1], [p1, p2], [], throws);
    const alice = result.allPlayerStats.find((s) => s.player.id === 'p1');
    const bob = result.allPlayerStats.find((s) => s.player.id === 'p2');

    expect(alice?.doublesHit).toBe(1);
    expect(alice?.doublesAttempts).toBe(3);
    expect(alice?.doublePercentage).toBe(33.3);

    // Bob had 0 double attempts because darts_at_double was explicitly 0
    expect(bob?.doublesHit).toBe(0);
    expect(bob?.doublesAttempts).toBe(0);
    expect(bob?.doublePercentage).toBeNull();
  });

  it('returns null double percentage when a player had zero double attempts', () => {
    const p1 = playerRow('p1', { nickname: 'Alice' });
    const result = computeTournamentPlayerStats([], [p1], [], []);
    expect(result.allPlayerStats[0].doublePercentage).toBeNull();
    expect(result.allPlayerStats[0].doublesAttempts).toBe(0);
  });

  it('computes fastest leg darts using exact checkout darts_thrown (19-darter instead of 21)', () => {
    const p1 = playerRow('p1', { nickname: 'Alice' });
    const p2 = playerRow('p2', { nickname: 'Bob' });
    const m1 = matchRow({
      id: 'm1',
      player1_id: 'p1',
      player2_id: 'p2',
      winner_id: 'p1',
      player1_legs_won: 2,
      player2_legs_won: 1,
      status: 'completed',
    });

    const throws = [
      // Alice Leg 1: 6 visits * 3 darts + 1 dart checkout = 19 darts (not 21)
      throwRow({ id: 'a1', match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 1, score_before: 501, points_scored: 85, score_after: 416 }),
      throwRow({ id: 'a2', match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 2, score_before: 416, points_scored: 85, score_after: 331 }),
      throwRow({ id: 'a3', match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 3, score_before: 331, points_scored: 85, score_after: 246 }),
      throwRow({ id: 'a4', match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 4, score_before: 246, points_scored: 85, score_after: 161 }),
      throwRow({ id: 'a5', match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 5, score_before: 161, points_scored: 61, score_after: 100 }),
      throwRow({ id: 'a6', match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 6, score_before: 100, points_scored: 60, score_after: 40 }),
      throwRow({ id: 'a7', match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 7, score_before: 40, points_scored: 40, score_after: 0, darts_thrown: 1 }),

      // Alice Leg 3: 7 visits * 3 darts (darts_thrown omitted -> 21 darts)
      throwRow({ id: 'a8', match_id: 'm1', player_id: 'p1', leg_number: 3, round_number: 1, score_before: 501, points_scored: 100, score_after: 401 }),
      throwRow({ id: 'a9', match_id: 'm1', player_id: 'p1', leg_number: 3, round_number: 2, score_before: 401, points_scored: 100, score_after: 301 }),
      throwRow({ id: 'a10', match_id: 'm1', player_id: 'p1', leg_number: 3, round_number: 3, score_before: 301, points_scored: 100, score_after: 201 }),
      throwRow({ id: 'a11', match_id: 'm1', player_id: 'p1', leg_number: 3, round_number: 4, score_before: 201, points_scored: 61, score_after: 140 }),
      throwRow({ id: 'a12', match_id: 'm1', player_id: 'p1', leg_number: 3, round_number: 5, score_before: 140, points_scored: 60, score_after: 80 }),
      throwRow({ id: 'a13', match_id: 'm1', player_id: 'p1', leg_number: 3, round_number: 6, score_before: 80, points_scored: 40, score_after: 40 }),
      throwRow({ id: 'a14', match_id: 'm1', player_id: 'p1', leg_number: 3, round_number: 7, score_before: 40, points_scored: 40, score_after: 0 }),

      // Bob Leg 2: 6 visits * 3 darts + 2 dart checkout = 20 darts
      throwRow({ id: 'b1', match_id: 'm1', player_id: 'p2', leg_number: 2, round_number: 1, score_before: 501, points_scored: 100, score_after: 401 }),
      throwRow({ id: 'b2', match_id: 'm1', player_id: 'p2', leg_number: 2, round_number: 2, score_before: 401, points_scored: 85, score_after: 316 }),
      throwRow({ id: 'b3', match_id: 'm1', player_id: 'p2', leg_number: 2, round_number: 3, score_before: 316, points_scored: 85, score_after: 231 }),
      throwRow({ id: 'b4', match_id: 'm1', player_id: 'p2', leg_number: 2, round_number: 4, score_before: 231, points_scored: 85, score_after: 146 }),
      throwRow({ id: 'b5', match_id: 'm1', player_id: 'p2', leg_number: 2, round_number: 5, score_before: 146, points_scored: 60, score_after: 86 }),
      throwRow({ id: 'b6', match_id: 'm1', player_id: 'p2', leg_number: 2, round_number: 6, score_before: 86, points_scored: 46, score_after: 40 }),
      throwRow({ id: 'b7', match_id: 'm1', player_id: 'p2', leg_number: 2, round_number: 7, score_before: 40, points_scored: 40, score_after: 0, darts_thrown: 2 }),
    ];

    const result = computeTournamentPlayerStats([m1], [p1, p2], [], throws);
    const alice = result.allPlayerStats.find((s) => s.player.id === 'p1');
    const bob = result.allPlayerStats.find((s) => s.player.id === 'p2');

    expect(alice?.bestLegDarts).toBe(19);
    expect(bob?.bestLegDarts).toBe(20);
  });
});

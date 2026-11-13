import { describe, it, expect } from 'vitest';
import {
  computeTournamentPlayerStats,
  computeTournamentSummaryMetrics,
} from './tournament-stats';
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

  describe('computeTournamentSummaryMetrics', () => {
    it('computes metrics matching player profile from throws', () => {
      const p1 = playerRow('p1', { nickname: 'Alice' });
      const p2 = playerRow('p2', { nickname: 'Bob' });

      const m1 = matchRow({
        id: 'm1',
        player1_id: 'p1',
        player2_id: 'p2',
        winner_id: 'p1',
        player1_legs_won: 3,
        player2_legs_won: 1,
        status: 'completed',
      });

      const throws = [
        // Round 1 (First 9)
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 1, points_scored: 180, score_before: 501, score_after: 321 }),
        throwRow({ match_id: 'm1', player_id: 'p2', leg_number: 1, round_number: 1, points_scored: 140, score_before: 501, score_after: 361 }),
        // Round 2 (First 9)
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 2, points_scored: 100, score_before: 321, score_after: 221 }),
        throwRow({ match_id: 'm1', player_id: 'p2', leg_number: 1, round_number: 2, points_scored: 60, score_before: 361, score_after: 301 }),
        // Round 3 (First 9)
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 3, points_scored: 81, score_before: 221, score_after: 140 }),
        throwRow({ match_id: 'm1', player_id: 'p2', leg_number: 1, round_number: 3, points_scored: 60, score_before: 301, score_after: 241 }),
        // Round 4 (Beyond first 9) - Alice 140 checkout (3 darts)
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 4, points_scored: 140, score_before: 140, score_after: 0, darts_thrown: 3, darts_at_double: 1 }),
      ];

      const result = computeTournamentPlayerStats([m1], [p1, p2], [], throws);
      const summary = result.summaryMetrics;

      expect(summary.leader?.player.id).toBe('p1');
      expect(summary.total180s).toBe(1);
      expect(summary.total140Plus).toBe(2); // p2: 140, p1: 140
      expect(summary.total100Plus).toBe(1); // p1: 100
      expect(summary.totalHighVisits).toBe(4);
      expect(summary.highestCheckout).toBe(140);
      expect(summary.highestCheckoutPlayer?.id).toBe('p1');
      expect(summary.doublePercentage).toBe(100);
      expect(summary.totalDoublesHit).toBe(1);
      expect(summary.totalDoublesAttempts).toBe(1);

      // Total points: 180 + 140 + 100 + 60 + 81 + 60 + 140 = 761
      // Total darts: 7 visits * 3 darts = 21 darts
      // 3-Dart Avg: (761 / 21) * 3 = 108.7
      expect(summary.threeDartAvg).toBe(108.7);

      // First 9 points: 180 + 140 + 100 + 60 + 81 + 60 = 621
      // First 9 darts: 6 visits * 3 darts = 18 darts
      // F9 Avg: (621 / 18) * 3 = 103.5
      expect(summary.firstNineAvg).toBe(103.5);
    });

    it('falls back gracefully when throws are missing', () => {
      const p1 = playerRow('p1', { nickname: 'Alice' });
      const p2 = playerRow('p2', { nickname: 'Bob' });

      const m1 = matchRow({
        id: 'm1',
        player1_id: 'p1',
        player2_id: 'p2',
        winner_id: 'p1',
        player1_legs_won: 3,
        player2_legs_won: 1,
        player1_average: 75.4,
        player2_average: 65.2,
        status: 'completed',
      });

      const result = computeTournamentPlayerStats([m1], [p1, p2], [], []);
      const summary = result.summaryMetrics;

      // 3-dart average should fall back to mean of player match averages (75.4 + 65.2) / 2 = 70.3
      expect(summary.threeDartAvg).toBe(70.3);
      // First 9 cannot be computed without throws
      expect(summary.firstNineAvg).toBeNull();
      // No checkouts recorded
      expect(summary.highestCheckout).toBeNull();
      expect(summary.highestCheckoutPlayer).toBeNull();
      // Leader is Alice
      expect(summary.leader?.player.id).toBe('p1');
      // No double attempts recorded
      expect(summary.doublePercentage).toBeNull();
      expect(summary.total180s).toBe(0);
      expect(summary.totalCompletedMatches).toBe(1);
    });

    it('handles bust visits properly by counting darts and ignoring points', () => {
      const throws = [
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 1, points_scored: 100, is_bust: false }),
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 2, points_scored: 80, is_bust: true }), // Bust
      ];

      const summary = computeTournamentSummaryMetrics([], [], throws);

      // Total points: 100 (bust ignored)
      // Total darts: 3 + 3 = 6
      // 3-Dart Avg: (100 / 6) * 3 = 50.0
      expect(summary.threeDartAvg).toBe(50.0);
      expect(summary.firstNineAvg).toBe(50.0);
      // Bust does not count as 100+ or high throw
      expect(summary.total100Plus).toBe(1);
    });

    it('returns nulls and zeros for completely empty tournament', () => {
      const summary = computeTournamentSummaryMetrics([]);
      expect(summary.threeDartAvg).toBeNull();
      expect(summary.firstNineAvg).toBeNull();
      expect(summary.doublePercentage).toBeNull();
      expect(summary.total180s).toBe(0);
      expect(summary.total171s).toBe(0);
      expect(summary.highestCheckout).toBeNull();
      expect(summary.bestLegDarts).toBeNull();
      expect(summary.leader).toBeNull();
      expect(summary.totalCompletedMatches).toBe(0);
    });

    it('correctly categorizes 171 as golden maximum separately from 180 and 140+', () => {
      const throws = [
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 1, points_scored: 180 }),
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 1, points_scored: 171 }), // Golden maximum (3x T19)
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 1, points_scored: 140 }),
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 1, points_scored: 100 }),
      ];

      const summary = computeTournamentSummaryMetrics([], [], throws);
      expect(summary.total180s).toBe(1);
      expect(summary.total171s).toBe(1);
      expect(summary.total140Plus).toBe(1);
      expect(summary.total100Plus).toBe(1);
      expect(summary.totalHighVisits).toBe(4);
    });

    it('enforces sub-21 dart threshold for bestLegDarts', () => {
      const p1 = playerRow('p1', { nickname: 'FastDarter' });
      const p2 = playerRow('p2', { nickname: 'Opponent' });
      const m1 = matchRow({ id: 'm1', player1_id: 'p1', player2_id: 'p2', status: 'completed' });

      // Leg 1: 5 visits of 100 + 1 checkout = 6 visits * 3 = 18 darts (checkout resolved) -> under 21 darts!
      const fastThrows = [
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 1, points_scored: 100, score_before: 501, score_after: 401 }),
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 2, points_scored: 100, score_before: 401, score_after: 301 }),
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 3, points_scored: 100, score_before: 301, score_after: 201 }),
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 4, points_scored: 100, score_before: 201, score_after: 101 }),
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 1, round_number: 5, points_scored: 101, score_before: 101, score_after: 0, darts_thrown: 3 }),
      ];

      const resultFast = computeTournamentPlayerStats([m1], [p1, p2], [], fastThrows);
      expect(resultFast.allPlayerStats[0].bestLegDarts).toBe(15);
      expect(resultFast.summaryMetrics.bestLegDarts).toBe(15);

      // Leg 2: 7 visits of 60 + 1 visit of 81 = 8 visits = 24 darts (>= 21 darts) -> should be null
      const slowThrows = [
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 2, round_number: 1, points_scored: 60, score_before: 501, score_after: 441 }),
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 2, round_number: 2, points_scored: 60, score_before: 441, score_after: 381 }),
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 2, round_number: 3, points_scored: 60, score_before: 381, score_after: 321 }),
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 2, round_number: 4, points_scored: 60, score_before: 321, score_after: 261 }),
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 2, round_number: 5, points_scored: 60, score_before: 261, score_after: 201 }),
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 2, round_number: 6, points_scored: 60, score_before: 201, score_after: 141 }),
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 2, round_number: 7, score_before: 141, points_scored: 60, score_after: 81 }),
        throwRow({ match_id: 'm1', player_id: 'p1', leg_number: 2, round_number: 8, score_before: 81, points_scored: 81, score_after: 0, darts_thrown: 3 }),
      ];

      const resultSlow = computeTournamentPlayerStats([m1], [p1, p2], [], slowThrows);
      expect(resultSlow.allPlayerStats[0].bestLegDarts).toBeNull();
      expect(resultSlow.summaryMetrics.bestLegDarts).toBeNull();
    });
  });
});

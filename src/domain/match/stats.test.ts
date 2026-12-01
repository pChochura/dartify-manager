import { describe, expect, it } from 'vitest';
import {
  calculatePlayerLiveStats,
  calculateMatchLiveStats,
  EMPTY_PLAYER_STATS,
  resolveVisitDarts,
  type RawOrDomainThrow,
} from './stats';

describe('Match Live Stats Domain', () => {
  it('returns empty stats for null player or empty throws', () => {
    expect(calculatePlayerLiveStats(null, [])).toEqual(EMPTY_PLAYER_STATS);
    expect(calculatePlayerLiveStats('p1', [])).toEqual(EMPTY_PLAYER_STATS);
    expect(calculatePlayerLiveStats('p1', null as unknown as RawOrDomainThrow[])).toEqual(EMPTY_PLAYER_STATS);
    expect(calculatePlayerLiveStats('p1', undefined as unknown as RawOrDomainThrow[])).toEqual(EMPTY_PLAYER_STATS);
  });

  it('safely handles undefined, null, or empty throws in calculateMatchLiveStats without throwing', () => {
    expect(calculateMatchLiveStats('p1', 'p2', undefined as unknown as RawOrDomainThrow[])).toEqual({
      player1: EMPTY_PLAYER_STATS,
      player2: EMPTY_PLAYER_STATS,
    });
    expect(calculateMatchLiveStats('p1', 'p2', null as unknown as RawOrDomainThrow[])).toEqual({
      player1: EMPTY_PLAYER_STATS,
      player2: EMPTY_PLAYER_STATS,
    });
    expect(calculateMatchLiveStats('p1', 'p2', [])).toEqual({
      player1: EMPTY_PLAYER_STATS,
      player2: EMPTY_PLAYER_STATS,
    });
  });

  it('calculates accurate single player stats across visits', () => {
    const throws = [
      {
        player_id: 'p1',
        points_scored: 100,
        score_after: 401,
        leg_number: 1,
        is_bust: false,
      },
      {
        player_id: 'p1',
        points_scored: 140,
        score_after: 261,
        leg_number: 1,
        is_bust: false,
      },
      {
        player_id: 'p1',
        points_scored: 180,
        score_after: 81,
        leg_number: 1,
        is_bust: false,
      },
      {
        player_id: 'p1',
        points_scored: 81,
        score_after: 0,
        leg_number: 1,
        is_bust: false,
      },
    ];

    const stats = calculatePlayerLiveStats('p1', throws, 1);

    expect(stats.dartsThrown).toBe(12); // 4 visits * 3 darts
    expect(stats.currentLegDarts).toBe(12);
    // (100 + 140 + 180 + 81) / 4 = 501 / 4 = 125.25 -> 125.3
    expect(stats.threeDartAvg).toBe(125.3);
    expect(stats.currentLegAvg).toBe(125.3);
    expect(stats.tons).toBe(1);
    expect(stats.highTons).toBe(1);
    expect(stats.maxes).toBe(1);
    expect(stats.highestCheckout).toBe(81);
    expect(stats.bestLegDarts).toBe(12);
  });

  it('handles bust throws correctly without attributing checkout', () => {
    const throws = [
      {
        playerId: 'p1',
        pointsScored: 0,
        scoreAfter: 32,
        legNumber: 1,
        isBust: true,
      },
      {
        playerId: 'p1',
        pointsScored: 32,
        scoreAfter: 0,
        legNumber: 1,
        isBust: false,
      },
    ];

    const stats = calculatePlayerLiveStats('p1', throws, 1);

    expect(stats.dartsThrown).toBe(6);
    expect(stats.threeDartAvg).toBe(16); // 32 / 2 visits = 16.0
    expect(stats.highestCheckout).toBe(32);
    expect(stats.bestLegDarts).toBe(6);
  });

  it('correctly tracks stats across multiple legs and calculates best leg', () => {
    const throws = [
      // Leg 1: p1 wins in 5 visits (15 darts)
      { player_id: 'p1', points_scored: 100, score_after: 401, leg_number: 1 },
      { player_id: 'p1', points_scored: 100, score_after: 301, leg_number: 1 },
      { player_id: 'p1', points_scored: 100, score_after: 201, leg_number: 1 },
      { player_id: 'p1', points_scored: 101, score_after: 100, leg_number: 1 },
      { player_id: 'p1', points_scored: 100, score_after: 0, leg_number: 1 },

      // Leg 2: p2 wins, p1 had 4 visits
      { player_id: 'p1', points_scored: 60, score_after: 441, leg_number: 2 },
      { player_id: 'p2', points_scored: 180, score_after: 321, leg_number: 2 },
      { player_id: 'p1', points_scored: 60, score_after: 381, leg_number: 2 },
      { player_id: 'p2', points_scored: 180, score_after: 141, leg_number: 2 },
      { player_id: 'p1', points_scored: 60, score_after: 321, leg_number: 2 },
      { player_id: 'p2', points_scored: 141, score_after: 0, leg_number: 2 },

      // Leg 3: currently in progress (leg 3)
      { player_id: 'p1', points_scored: 140, score_after: 361, leg_number: 3 },
      { player_id: 'p2', points_scored: 100, score_after: 401, leg_number: 3 },
    ];

    const matchStats = calculateMatchLiveStats('p1', 'p2', throws, 3);

    // P1 checks
    expect(matchStats.player1.dartsThrown).toBe(27); // (5 + 3 + 1) * 3 = 9 visits * 3 = 27
    expect(matchStats.player1.currentLegDarts).toBe(3); // 1 visit in leg 3
    expect(matchStats.player1.currentLegAvg).toBe(140);
    expect(matchStats.player1.bestLegDarts).toBe(15);
    expect(matchStats.player1.highestCheckout).toBe(100);
    expect(matchStats.player1.highFinishes).toEqual([100]);
    expect(matchStats.player1.legAverages[1]).toBe(100.2); // (100+100+100+101+100)/5 = 501/5 = 100.2

    // P2 checks
    expect(matchStats.player2.dartsThrown).toBe(12); // (3 + 1) visits * 3 = 12
    expect(matchStats.player2.currentLegDarts).toBe(3);
    expect(matchStats.player2.maxes).toBe(2);
    expect(matchStats.player2.highestCheckout).toBe(141);
    expect(matchStats.player2.highFinishes).toEqual([141]);
    expect(matchStats.player2.bestLegDarts).toBe(9); // 3 visits to win Leg 2!
    expect(matchStats.player2.legAverages[2]).toBe(167); // (180+180+141)/3 = 501/3 = 167.0
  });

  it('calculates individual doubles member statistics for Slot 1 and Slot 2', () => {
    const throws = [
      // Team 1 Member A (Slot 1) throws 100
      { player_id: 't1', points_scored: 100, score_after: 401, leg_number: 1, thrower_slot: 1 },
      // Team 2 Member A (Slot 1) throws 60
      { player_id: 't2', points_scored: 60, score_after: 441, leg_number: 1, thrower_slot: 1 },
      // Team 1 Member B (Slot 2) throws 140
      { player_id: 't1', points_scored: 140, score_after: 261, leg_number: 1, thrower_slot: 2 },
      // Team 2 Member B (Slot 2) throws 180
      { player_id: 't2', points_scored: 180, score_after: 261, leg_number: 1, thrower_slot: 2 },
    ];

    const matchStats = calculateMatchLiveStats('t1', 't2', throws, 1);

    // Combined team stats
    expect(matchStats.player1.threeDartAvg).toBe(120); // (100 + 140) / 2
    expect(matchStats.player2.threeDartAvg).toBe(120); // (60 + 180) / 2

    // Individual member stats
    expect(matchStats.player1A?.threeDartAvg).toBe(100);
    expect(matchStats.player1B?.threeDartAvg).toBe(140);
    expect(matchStats.player2A?.threeDartAvg).toBe(60);
    expect(matchStats.player2B?.threeDartAvg).toBe(180);
    expect(matchStats.player2B?.maxes).toBe(1);
  });

  it('calculates doubles checkout percentage accurately with explicit darts at double and scoreBefore fallbacks', () => {
    const throws: RawOrDomainThrow[] = [
      // P1 visits 40, misses 2 doubles, scores 20, leaves 20
      { playerId: 'p1', scoreBefore: 40, pointsScored: 20, scoreAfter: 20, legNumber: 1, dartsAtDouble: 2 },
      // P1 checks out 20 with D10 on 1st dart
      { playerId: 'p1', scoreBefore: 20, pointsScored: 20, scoreAfter: 0, legNumber: 1, dartsAtDouble: 1 },
      // P2 checks out from 40 with default 1 attempt
      { playerId: 'p2', scoreBefore: 40, pointsScored: 40, scoreAfter: 0, legNumber: 2 },
    ];

    const statsP1 = calculatePlayerLiveStats('p1', throws, 1);
    expect(statsP1.doublesHit).toBe(1);
    expect(statsP1.doublesAttempts).toBe(3); // 2 + 1
    expect(statsP1.doublePercentage).toBe(33.3); // (1 / 3) * 100

    const statsP2 = calculatePlayerLiveStats('p2', throws, 2);
    expect(statsP2.doublesHit).toBe(1);
    expect(statsP2.doublesAttempts).toBe(1);
    expect(statsP2.doublePercentage).toBe(100.0);
  });

  it('estimates double attempts on unrecorded visits from scoreBefore/scoreAfter/dartsThrown', () => {
    const throws: RawOrDomainThrow[] = [
      // Missed all 3 darts at D16 (32 -> 0 scored) => 3 attempts
      { playerId: 'p1', scoreBefore: 32, pointsScored: 0, scoreAfter: 32, legNumber: 1 },
      // Split 32 -> 16 (missed D16, hit S16, aimed D8) => 2 attempts
      { playerId: 'p1', scoreBefore: 32, pointsScored: 16, scoreAfter: 16, legNumber: 1 },
      // Setup from 45 -> 32 => 1 attempt
      { playerId: 'p1', scoreBefore: 45, pointsScored: 13, scoreAfter: 32, legNumber: 1 },
      // Checked out 16 on 2nd dart => 2 attempts, 1 hit
      { playerId: 'p1', scoreBefore: 16, pointsScored: 16, scoreAfter: 0, legNumber: 1, dartsThrown: 2 },
    ];

    const statsP1 = calculatePlayerLiveStats('p1', throws, 1);
    expect(statsP1.doublesHit).toBe(1);
    expect(statsP1.doublesAttempts).toBe(8); // 3 + 2 + 1 + 2
    expect(statsP1.doublePercentage).toBe(12.5); // (1 / 8) * 100
  });

  it('tracks exact 19-dart best leg and total darts without assuming 3 darts on finishing visit', () => {
    const throws: RawOrDomainThrow[] = [
      { playerId: 'p1', legNumber: 1, roundNumber: 1, scoreBefore: 501, pointsScored: 100, scoreAfter: 401 },
      { playerId: 'p1', legNumber: 1, roundNumber: 2, scoreBefore: 401, pointsScored: 100, scoreAfter: 301 },
      { playerId: 'p1', legNumber: 1, roundNumber: 3, scoreBefore: 301, pointsScored: 100, scoreAfter: 201 },
      { playerId: 'p1', legNumber: 1, roundNumber: 4, scoreBefore: 201, pointsScored: 81, scoreAfter: 120 },
      { playerId: 'p1', legNumber: 1, roundNumber: 5, scoreBefore: 120, pointsScored: 60, scoreAfter: 60 },
      // Missed double attempt inside a non-checkout visit still counts all 3 darts thrown
      { playerId: 'p1', legNumber: 1, roundNumber: 6, scoreBefore: 40, pointsScored: 20, scoreAfter: 20, dartsAtDouble: 1 },
      // Checked out 20 on 1st dart -> 19th dart of the leg
      { playerId: 'p1', legNumber: 1, roundNumber: 7, scoreBefore: 20, pointsScored: 40, scoreAfter: 0, dartsThrown: 1 },
    ];

    const stats = calculatePlayerLiveStats('p1', throws, 1);
    expect(stats.bestLegDarts).toBe(19);
    expect(stats.dartsThrown).toBe(19);
    expect(stats.currentLegDarts).toBe(19);
    expect(stats.threeDartAvg).toBe(79.1);
    expect(stats.legAverages[1]).toBe(79.1);

    // resolveVisitDarts validates checkout impossible 1-dart counts against scoreBefore
    expect(resolveVisitDarts({ scoreBefore: 59, scoreAfter: 0, dartsAtDouble: 1 })).toBe(3);
    expect(resolveVisitDarts({ scoreBefore: 59, scoreAfter: 0, dartsThrown: 2, dartsAtDouble: 1 })).toBe(2);
  });
});

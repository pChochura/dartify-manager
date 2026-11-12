import { describe, expect, it } from 'vitest';
import {
  aggregateExtendedStats,
  buildTrendSeries,
  calculateStatDeltas,
  combineHeroCareerStats,
  computeDartifyMatchTelemetry,
  convertDartifyMatchToExtended,
  convertNakkaListToExtended,
  filterExtendedMatches,
  getPreviousPeriodMatches,
  resolveTrendRangeIndices,
  scoreToBandIndex,
  summarizeTrendRange,
  type ExtendedStatsFilter,
  type NakkaRawOnlineMatch,
  type TrendPoint,
} from './extended-stats';
import type { NakkaProfileSnapshot, PlayerCareerStats, PlayerMatchRecord, ThrowSummary } from './stats';

const DEFAULT_FILTER: ExtendedStatsFilter = {
  origin: 'all',
  format: 'all',
  period: 'all',
  startingScore: 'all',
  context: 'all',
  opponent: 'all',
  bucketRange: null,
};

describe('scoreToBandIndex', () => {
  it('maps point values to all 10 Nakka bands', () => {
    expect(scoreToBandIndex(0)).toBe(0);
    expect(scoreToBandIndex(39)).toBe(0);
    expect(scoreToBandIndex(40)).toBe(1);
    expect(scoreToBandIndex(59)).toBe(1);
    expect(scoreToBandIndex(60)).toBe(2);
    expect(scoreToBandIndex(80)).toBe(3);
    expect(scoreToBandIndex(100)).toBe(4);
    expect(scoreToBandIndex(120)).toBe(5);
    expect(scoreToBandIndex(140)).toBe(6);
    expect(scoreToBandIndex(160)).toBe(7);
    expect(scoreToBandIndex(170)).toBe(8);
    expect(scoreToBandIndex(177)).toBe(8);
    expect(scoreToBandIndex(180)).toBe(9);
  });
});

describe('computeDartifyMatchTelemetry', () => {
  it('computes leg breakdown, first 9 avg, score bands, and doubles stats from throws', () => {
    const throws: ThrowSummary[] = [
      // Leg 1 (15 darts won in 5 visits = 501, starter is player)
      { legNumber: 1, pointsScored: 180, isBust: false, scoreBefore: 501, scoreAfter: 321 },
      { legNumber: 1, pointsScored: 140, isBust: false, scoreBefore: 321, scoreAfter: 181 },
      { legNumber: 1, pointsScored: 100, isBust: false, scoreBefore: 181, scoreAfter: 81 },
      { legNumber: 1, pointsScored: 41, isBust: false, scoreBefore: 81, scoreAfter: 40 },
      { legNumber: 1, pointsScored: 40, isBust: false, scoreBefore: 40, scoreAfter: 0 },
      // Leg 2 (lost, opponent threw first)
      { legNumber: 2, pointsScored: 60, isBust: false, scoreBefore: 501, scoreAfter: 441 },
      { legNumber: 2, pointsScored: 85, isBust: false, scoreBefore: 441, scoreAfter: 356 },
      { legNumber: 2, pointsScored: 100, isBust: false, scoreBefore: 356, scoreAfter: 256 },
      { legNumber: 2, pointsScored: 0, isBust: true, scoreBefore: 25, scoreAfter: 25 },
    ];

    const telemetry = computeDartifyMatchTelemetry(throws, {
      startingScore: 501,
      playerLegsWon: 1,
      opponentLegsWon: 1,
      starterIsPlayer: true,
    });

    expect(telemetry.totalScore).toBe(501 + 245); // 746
    expect(telemetry.totalDarts).toBe(27);
    expect(telemetry.f9Score).toBe((180 + 140 + 100) + (60 + 85 + 100)); // 420 + 245 = 665
    expect(telemetry.f9Darts).toBe(18);
    expect(telemetry.scoreBands[9]).toBe(1); // one 180
    expect(telemetry.scoreBands[6]).toBe(1); // one 140
    expect(telemetry.scoreBands[4]).toBe(2); // two 100s
    expect(telemetry.scoreBands[3]).toBe(1); // one 85
    expect(telemetry.scoreBands[2]).toBe(1); // one 60
    expect(telemetry.scoreBands[1]).toBe(2); // 41 & 40
    expect(telemetry.scoreBands[0]).toBe(1); // bust

    expect(telemetry.legs).toHaveLength(2);
    expect(telemetry.legs[0].startedFirst).toBe(true);
    expect(telemetry.legs[0].isWinner).toBe(true);
    expect(telemetry.legs[0].dartsThrown).toBe(15);
    expect(telemetry.legs[0].finishingScore).toBe(40);
    expect(telemetry.legs[0].doublesHit).toBe(1);

    expect(telemetry.legs[1].startedFirst).toBe(false);
    expect(telemetry.legs[1].isWinner).toBe(false);
    expect(telemetry.legs[1].doublesAttempts).toBe(1);
    expect(telemetry.legs[1].doublesHit).toBe(0);
  });

  it('respects checkout dartsThrown when computing 19-dart leg telemetry and bestLegDarts', () => {
    const throws: ThrowSummary[] = [
      { legNumber: 1, pointsScored: 100, isBust: false, scoreBefore: 501, scoreAfter: 401 },
      { legNumber: 1, pointsScored: 100, isBust: false, scoreBefore: 401, scoreAfter: 301 },
      { legNumber: 1, pointsScored: 100, isBust: false, scoreBefore: 301, scoreAfter: 201 },
      { legNumber: 1, pointsScored: 81, isBust: false, scoreBefore: 201, scoreAfter: 120 },
      { legNumber: 1, pointsScored: 60, isBust: false, scoreBefore: 120, scoreAfter: 60 },
      { legNumber: 1, pointsScored: 20, isBust: false, scoreBefore: 60, scoreAfter: 40 },
      { legNumber: 1, pointsScored: 40, isBust: false, scoreBefore: 40, scoreAfter: 0, dartsThrown: 1 },
    ];

    const telemetry = computeDartifyMatchTelemetry(throws, {
      startingScore: 501,
      playerLegsWon: 1,
      opponentLegsWon: 0,
      starterIsPlayer: true,
    });

    expect(telemetry.totalDarts).toBe(19);
    expect(telemetry.legs[0].dartsThrown).toBe(19);
    expect(telemetry.legs[0].threeDartAvg).toBe(79.11);

    const record = convertDartifyMatchToExtended(
      {
        id: 'm-19',
        tournamentId: 't1',
        tournamentName: 'Open',
        tournamentStatus: 'completed',
        createdAt: '2026-11-11T10:00:00.000Z',
        isWinner: true,
        playerScore: 1,
        opponentScore: 0,
        opponentName: 'Rival',
        throwsCount: 7,
        threeDartAvg: 79.11,
        highestCheckout: 40,
        count100Plus: 3,
        count140Plus: 0,
        count180: 0,
        startingScore: 501,
        totalScore: telemetry.totalScore,
        totalDarts: telemetry.totalDarts,
        f9Score: telemetry.f9Score,
        f9Darts: telemetry.f9Darts,
        scoreBands: telemetry.scoreBands,
        legs: telemetry.legs,
      }
    );

    const aggregated = aggregateExtendedStats([record], 'all');
    expect(aggregated.bestLegDarts).toBe(19);
  });
});

describe('convertNakkaListToExtended', () => {
  it('filters substring false-positives when exact me.n matches exist and normalizes Nakka fields', () => {
    const raw: NakkaRawOnlineMatch[] = [
      {
        m: 'match_exact',
        t: 1700000000,
        g: 0,
        sr: 1,
        ll: 3,
        r: 1,
        wl: 3,
        ol: 2,
        me: { n: 'JanKowalski' },
        op: { n: 'OpponentA' },
        ti: 'Open Cup',
        ss: 501,
        s: 2300,
        d: 87,
        os_: 2100,
        od: 90,
        f9: [900, 30],
        h: [4, 6, 5, 4, 3, 2, 1, 1, 1, 2],
        legs: [
          [1, 1, 15, 112, [[112, 0, 112]], 501],
          [0, 0, 18, 0, [[40, 40, 0]], 501],
          [1, 1, 12, 170, [[170, 0, 170]], 501],
          [0, 0, 21, 0, [], 501],
          [1, 1, 18, 40, [[40, 40, 0], [40, 0, 40]], 501],
        ],
      },
      {
        m: 'match_substring_noise',
        t: 1700000500,
        g: 0,
        sr: 0,
        r: 0,
        wl: 0,
        ol: 2,
        me: { n: 'JanKowalski2' },
        op: { n: 'Someone' },
        ss: 501,
        s: 500,
        d: 30,
      },
    ];

    const normalized = convertNakkaListToExtended(raw, 'jankowalski');
    expect(normalized).toHaveLength(1);

    const m = normalized[0];
    expect(m.id).toBe('nakka:match_exact');
    expect(m.origin).toBe('nakka');
    expect(m.sourceType).toBe('tournament');
    expect(m.isWinner).toBe(true);
    expect(m.highestCheckout).toBe(170);
    expect(m.count100Plus).toBe(5); // 3 + 2
    expect(m.count140Plus).toBe(3); // 1 + 1 + 1 (140+, 160+, 170+)
    expect(m.count180).toBe(2);
    expect(m.firstNineAvg).toBe(90);
    expect(m.doublesHit).toBe(3);
    expect(m.doublesAttempts).toBe(5);
    expect(m.legs[4].isDecidingLeg).toBe(true);
  });
});

describe('filterExtendedMatches & getPreviousPeriodMatches', () => {
  const baseTime = Date.UTC(2026, 4, 10, 12, 0, 0);

  const sampleDartify: PlayerMatchRecord = {
    id: 'd1',
    tournamentId: 't1',
    tournamentName: 'Spring League',
    tournamentStatus: 'completed',
    opponentName: 'Adam',
    isWinner: true,
    playerScore: 3,
    opponentScore: 1,
    threeDartAvg: 75.5,
    throwsCount: 24,
    count100Plus: 3,
    count140Plus: 1,
    count180: 0,
    highestCheckout: 88,
    doublesHit: 3,
    doublesAttempts: 6,
    doublePercentage: 50,
    teamFormat: 'singles',
    gameMode: '501',
    startingScore: 501,
    createdAt: new Date(baseTime - 2 * 86400000).toISOString(),
  };

  const olderDartify: PlayerMatchRecord = {
    ...sampleDartify,
    id: 'd2',
    opponentName: 'Piotr',
    teamFormat: 'doubles',
    isWinner: false,
    playerScore: 1,
    opponentScore: 3,
    createdAt: new Date(baseTime - 10 * 86400000).toISOString(),
  };

  const nakkaRaw: NakkaRawOnlineMatch[] = [
    {
      m: 'n1',
      t: Math.floor((baseTime - 1 * 86400000) / 1000),
      g: 1, // cricket
      sr: 0,
      r: 1,
      wl: 2,
      ol: 0,
      me: { n: 'Hero' },
      op: { n: 'Adam' },
      ss: 200,
      s: 400,
      d: 30,
    },
  ];

  const allMatches = [
    convertDartifyMatchToExtended(sampleDartify),
    convertDartifyMatchToExtended(olderDartify),
    ...convertNakkaListToExtended(nakkaRaw, 'Hero'),
  ];

  it('filters by origin, format, opponent, and time period', () => {
    expect(filterExtendedMatches(allMatches, { ...DEFAULT_FILTER, origin: 'nakka' }, baseTime)).toHaveLength(1);
    expect(filterExtendedMatches(allMatches, { ...DEFAULT_FILTER, format: 'cricket' }, baseTime)).toHaveLength(1);
    expect(filterExtendedMatches(allMatches, { ...DEFAULT_FILTER, format: 'doubles' }, baseTime)).toHaveLength(1);
    expect(filterExtendedMatches(allMatches, { ...DEFAULT_FILTER, opponent: 'adam' }, baseTime)).toHaveLength(2);
    expect(filterExtendedMatches(allMatches, { ...DEFAULT_FILTER, period: '7d' }, baseTime)).toHaveLength(2);
  });

  it('extracts preceding window for 7d period-over-period delta calculation', () => {
    const prev7d = getPreviousPeriodMatches(allMatches, { ...DEFAULT_FILTER, period: '7d' }, baseTime);
    expect(prev7d).toHaveLength(1);
    expect(prev7d[0].id).toBe('d2');
  });
});

describe('aggregateExtendedStats & calculateStatDeltas', () => {
  it('computes leg speed distribution, hold/break, finishing matrix, records, milestones, and H2H opponents', () => {
    const match1 = convertNakkaListToExtended(
      [
        {
          m: 'm1',
          t: 1700000000,
          g: 0,
          sr: 1,
          ll: 3,
          r: 1,
          wl: 3,
          ol: 2,
          me: { n: 'Me' },
          op: { n: 'Rival' },
          ss: 501,
          s: 2505,
          d: 90,
          os_: 2200,
          od: 90,
          f9: [900, 30],
          h: [5, 5, 5, 5, 4, 2, 2, 0, 1, 1],
          legs: [
            [1, 1, 12, 170, [[170, 0, 170]], 501], // hold + 9-12 bin + 170 finish
            [0, 0, 18, 0, [], 501],
            [1, 1, 15, 110, [[110, 0, 110]], 501], // hold + 13-15 bin + 100+ finish
            [0, 0, 21, 0, [], 501],
            [1, 1, 19, 36, [[36, 0, 36]], 501], // deciding + hold + 19-21 bin
          ],
        },
        {
          m: 'm2',
          t: 1700086400,
          g: 0,
          sr: 0,
          ll: 2,
          r: 0,
          wl: 1,
          ol: 2,
          me: { n: 'Me' },
          op: { n: 'Rival' },
          ss: 501,
          s: 1200,
          d: 60,
          f9: [400, 20],
          h: [2, 4, 6, 4, 2, 0, 0, 0, 0, 0],
          legs: [
            [1, 0, 24, 0, [], 501],
            [0, 1, 22, 64, [[64, 0, 64]], 501], // break + 22-24 bin
            [1, 0, 21, 0, [], 501], // deciding loss
          ],
        },
      ],
      'Me'
    );

    const stats = aggregateExtendedStats(match1, 'all');

    expect(stats.matchesCount).toBe(2);
    expect(stats.wins).toBe(1);
    expect(stats.losses).toBe(1);
    expect(stats.matchWinRate).toBe(50);
    expect(stats.legsWon).toBe(4);
    expect(stats.legsLost).toBe(4);
    expect(stats.bestLegDarts).toBe(12);
    expect(stats.worstLegDarts).toBe(22);
    expect(stats.legSpeedBrackets[0]).toBe(1); // 9-12 (12 darts)
    expect(stats.legSpeedBrackets[1]).toBe(1); // 13-15 (15 darts)
    expect(stats.legSpeedBrackets[3]).toBe(1); // 19-21 (19 darts)
    expect(stats.legSpeedBrackets[4]).toBe(1); // 22-24 (22 darts)

    expect(stats.holdRate).toBe(60); // 3 won of 5 first-throw legs
    expect(stats.breakRate).toBe(33.3); // 1 won of 3 second-throw legs
    expect(stats.decidingLegsPlayed).toBe(2);
    expect(stats.decidingLegsWon).toBe(1);
    expect(stats.decidingLegWinRate).toBe(50);

    expect(stats.highestFinish).toBe(170);
    expect(stats.finishRanges).toEqual({ r2_40: 1, r41_80: 1, r81_120: 1, r121_170: 1 });
    expect(stats.tonPlusFinishesCount).toBe(2);
    expect(stats.highFinishesLog[0].value).toBe(170);

    expect(stats.milestones.find((ms) => ms.key === 'first_170')?.achieved).toBe(true);
    expect(stats.milestones.find((ms) => ms.key === 'first_12_darter')?.numericValue).toBe(12);

    expect(stats.opponents).toHaveLength(1);
    expect(stats.opponents[0].name).toBe('Rival');
    expect(stats.opponents[0].matches).toBe(2);

    // match1 is sorted newest-first: match1[0] is m2 (loss), match1[1] is m1 (win)
    const deltas = calculateStatDeltas(
      aggregateExtendedStats([match1[0]], 'all'),
      aggregateExtendedStats([match1[1]], 'all')
    );
    expect(deltas.threeDartAvg).not.toBeNull();
    expect(deltas.matchWinRate).toBe(-100);
  });
});

describe('buildTrendSeries', () => {
  it('supports match, leg, and day resolutions with weighted 5-period moving average', () => {
    const matches = convertNakkaListToExtended(
      [
        {
          m: 't1',
          t: 1700000000,
          g: 0,
          sr: 0,
          r: 1,
          wl: 2,
          ol: 0,
          me: { n: 'Me' },
          op: { n: 'Opp1' },
          ss: 501,
          s: 1002,
          d: 45,
          legs: [
            [1, 1, 21, 40, [], 501],
            [0, 1, 24, 32, [], 501],
          ],
        },
        {
          m: 't2',
          t: 1700100000,
          g: 0,
          sr: 0,
          r: 1,
          wl: 1,
          ol: 0,
          me: { n: 'Me' },
          op: { n: 'Opp2' },
          ss: 501,
          s: 501,
          d: 18,
          legs: [[1, 1, 18, 60, [], 501]],
        },
      ],
      'Me'
    );

    const byMatch = buildTrendSeries(matches, 'match', 'avg');
    expect(byMatch.points).toHaveLength(2);
    expect(byMatch.points[0].movingAvg).toBe(byMatch.points[0].value);
    expect(byMatch.points[1].value).toBe(83.5);

    const byLeg = buildTrendSeries(matches, 'leg', 'dpl');
    expect(byLeg.points).toHaveLength(3);
    expect(byLeg.points.map((p) => p.value)).toEqual([21, 24, 18]);

    const byDay = buildTrendSeries(matches, 'day', 'avg');
    expect(byDay.points).toHaveLength(2);
    expect(byDay.points[0].matchesInBucket).toBe(1);
  });
});

describe('combineHeroCareerStats', () => {
  const emptyStats: PlayerCareerStats = {
    totalTournaments: 0,
    tournamentsWon: 0,
    podiumsCount: 0,
    totalMatches: 0,
    matchesWon: 0,
    matchesLost: 0,
    matchWinRate: 0,
    totalLegsWon: 0,
    totalLegsLost: 0,
    legWinRate: 0,
    overallThreeDartAvg: 0,
    total180s: 0,
    total140Plus: 0,
    total100Plus: 0,
    highestCheckout: 0,
    doublePercentage: 0,
  };

  it('uses persisted Nakka snapshot metrics on initial render when Dartify and synced Nakka matches are empty', () => {
    const snapshot: NakkaProfileSnapshot = {
      nakkaId: 'Dominik Gaweł',
      name: 'Dominik Gaweł',
      threeDartAvg: 48.77,
      firstNineAvg: 54.1,
      highestFinish: 120,
      oneEighties: 3,
      oneForties: 14,
      oneHundreds: 42,
      totalLegsWon: 35,
      totalMatchesWon: 12,
      importedAt: '2026-11-11T10:00:00Z',
    };

    const combined = combineHeroCareerStats(emptyStats, [], [], snapshot);
    expect(combined.overallThreeDartAvg).toBe(48.77);
    expect(combined.total180s).toBe(3);
    expect(combined.highestCheckout).toBe(120);
    expect(combined.totalLegsWon).toBe(35);
    expect(combined.matchWinRate).toBe(0);
  });

  it('weights Dartify matches and synced Nakka matches accurately while preserving tournamentsWon', () => {
    const dartifyStats: PlayerCareerStats = {
      ...emptyStats,
      totalTournaments: 2,
      tournamentsWon: 1,
      podiumsCount: 1,
      totalMatches: 1,
      matchesWon: 1,
      matchesLost: 0,
      matchWinRate: 100,
      totalLegsWon: 2,
      totalLegsLost: 0,
      legWinRate: 100,
      overallThreeDartAvg: 75,
    };

    const dartifyMatches: PlayerMatchRecord[] = [
      {
        id: 'd-1',
        tournamentId: 't-1',
        tournamentName: 'Open',
        tournamentStatus: 'completed',
        createdAt: '2026-11-10T12:00:00Z',
        isWinner: true,
        playerScore: 2,
        opponentScore: 0,
        opponentName: 'Local',
        throwsCount: 10,
        threeDartAvg: 75,
        totalScore: 750,
        totalDarts: 30,
        highestCheckout: 80,
        count100Plus: 2,
        count140Plus: 1,
        count180: 0,
      },
    ];

    const nakkaMatches = convertNakkaListToExtended(
      [
        {
          m: 'n-1',
          t: 1762776000,
          g: 0,
          sr: 0,
          r: 0,
          wl: 1,
          ol: 2,
          me: { n: 'Dominik Gaweł' },
          op: { n: 'Online Opp' },
          ss: 501,
          s: 1500,
          d: 90, // 50.00 avg
          h: [0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
          legs: [[1, 1, 21, 110, [], 501]],
        },
      ],
      'Dominik Gaweł'
    );

    const combined = combineHeroCareerStats(dartifyStats, dartifyMatches, nakkaMatches);
    // Weighted avg: (750 + 1500) / (30 + 90) * 3 = 2250 / 120 * 3 = 56.25
    expect(combined.overallThreeDartAvg).toBe(56.25);
    expect(combined.totalMatches).toBe(2);
    expect(combined.matchesWon).toBe(1);
    expect(combined.matchesLost).toBe(1);
    expect(combined.matchWinRate).toBe(50);
    expect(combined.total180s).toBe(1);
    expect(combined.highestCheckout).toBe(110);
    expect(combined.tournamentsWon).toBe(1);
  });
});

describe('summarizeTrendRange & resolveTrendRangeIndices', () => {
  const samplePoints: TrendPoint[] = [
    {
      id: 'p1',
      label: '10/1',
      value: 50,
      movingAvg: 50,
      sampleCount: 30,
      startTimestamp: 1000,
      endTimestamp: 1001,
      matchId: 'm1',
    },
    {
      id: 'p2',
      label: '10/5',
      value: 60,
      movingAvg: 55,
      sampleCount: 60,
      startTimestamp: 2000,
      endTimestamp: 2001,
      matchId: 'm1', // Same match (e.g. leg mode)
    },
    {
      id: 'p3',
      label: '10/10',
      value: 75,
      movingAvg: 63.64,
      sampleCount: 30,
      startTimestamp: 3000,
      endTimestamp: 3001,
      matchId: 'm2',
    },
  ];

  it('normalizes reverse drag bounds and computes weighted avg, extrema, and distinct matches', () => {
    const summary = summarizeTrendRange(samplePoints, 2, 0);
    expect(summary).not.toBeNull();
    // Weighted: (50*30 + 60*60 + 75*30) / (30 + 60 + 30) = (1500 + 3600 + 2250) / 120 = 61.25
    expect(summary?.avg).toBe(61.25);
    expect(summary?.min).toBe(50);
    expect(summary?.max).toBe(75);
    expect(summary?.startIdx).toBe(0);
    expect(summary?.endIdx).toBe(2);
    expect(summary?.pointCount).toBe(3);
    expect(summary?.matchCount).toBe(2);
    expect(summary?.startTimestamp).toBe(1000);
    expect(summary?.endTimestamp).toBe(3001);
    expect(summary?.rangeLabel).toBe('10/1 – 10/10');
  });

  it('sums matchesInBucket for bucketed series and resolves [start, end) back to indices', () => {
    const bucketed: TrendPoint[] = [
      {
        id: 'b1',
        label: 'W40',
        matchesInBucket: 4,
        value: 52,
        movingAvg: 52,
        sampleCount: 120,
        startTimestamp: 10000,
        endTimestamp: 20000,
      },
      {
        id: 'b2',
        label: 'W41',
        matchesInBucket: 6,
        value: 58,
        movingAvg: 55.6,
        sampleCount: 180,
        startTimestamp: 20000,
        endTimestamp: 30000,
      },
    ];

    const summary = summarizeTrendRange(bucketed, 0, 1);
    expect(summary?.matchCount).toBe(10);
    expect(summary?.avg).toBe(55.6);

    const indices = resolveTrendRangeIndices(bucketed, 10000, 30000);
    expect(indices).toEqual({ startIdx: 0, endIdx: 1 });
    expect(resolveTrendRangeIndices(bucketed, 50000, 60000)).toBeNull();
  });
});

// Pure TypeScript domain analytics engine for Dartify + Nakka extended player stats.
// Zero imports from React, Next.js, or Supabase.

import { resolveVisitDarts } from '@/domain/match/stats';
import { isCricketMode } from '@/domain/match/cricket-engine';
import type {
  NakkaProfileSnapshot,
  PlayerCareerStats,
  PlayerMatchLegSummary,
  PlayerMatchRecord,
  ScoreBandsTuple,
  ThrowSummary,
} from './stats';

export type StatsOrigin = 'all' | 'dartify' | 'nakka';
export type StatsFormat = 'all' | 'singles' | 'doubles' | 'cricket';
export type StatsPeriod = 'all' | 'last10' | 'last30' | 'last100' | '7d' | '30d' | '90d' | '1y';
export type StatsStartScoreFilter = 'all' | '501' | '301' | '701';
export type StatsContextFilter =
  | 'all'
  | 'deciding'
  | 'with_throw'
  | 'against_throw'
  | 'wins'
  | 'losses';

export type TrendResolution = 'match' | 'leg' | 'day' | 'week' | 'month';
export type TrendMetricKey = 'avg' | 'f9' | 'co' | 'dpl' | 't80' | 'legwin';

export interface NakkaRawOnlineMatch {
  m?: string;
  t?: number; // unix seconds
  g?: number; // 0 = 01 games, 1 = cricket
  sr?: number; // 0 = online, 1 = tournament, 2 = league
  ll?: number; // legs limit (legs to win)
  r?: number; // 1 = win, 0 = loss, else draw
  wl?: number;
  ol?: number;
  me?: { n?: string; c?: string };
  op?: { n?: string; c?: string };
  td?: string;
  ti?: string;
  ss?: number; // starting score
  s?: number; // player total score
  d?: number; // player total darts
  os_?: number; // opponent total score
  od?: number; // opponent total darts
  f9?: [number, number]; // [f9Score, f9Darts]
  h?: number[]; // 10 bands: 0-39, 40+, 60+, 80+, 100+, 120+, 140+, 160+, 170+, 180
  legs?: Array<[number, number, number, number, Array<[number, number, number]>, number]>;
}

export interface ExtendedLegRecord extends PlayerMatchLegSummary {
  matchId: string;
  timestamp: number;
  opponentName: string;
  origin: 'dartify' | 'nakka';
  isDecidingLeg: boolean;
}

export interface ExtendedMatchRecord {
  id: string;
  origin: 'dartify' | 'nakka';
  sourceType: 'tournament' | 'league' | 'online' | 'adhoc';
  tournamentId?: string | null;
  tournamentName?: string | null;
  tournamentSlug?: string | null;
  gameMode: string;
  startingScore: number;
  teamFormat: 'singles' | 'doubles';
  createdAt: string;
  timestamp: number; // unix ms
  isWinner: boolean | null; // null if draw
  isDraw: boolean;
  playerScore: number;
  opponentScore: number;
  opponentName: string;
  opponentId?: string | null;
  opponentUserId?: string | null;
  opponentAvatarUrl?: string | null;
  totalScore: number;
  totalDarts: number;
  threeDartAvg: number;
  opponentThreeDartAvg: number | null;
  f9Score: number;
  f9Darts: number;
  firstNineAvg: number | null;
  highestCheckout: number;
  scoreBands: ScoreBandsTuple;
  count100Plus: number;
  count140Plus: number;
  count180: number;
  doublesHit: number;
  doublesAttempts: number;
  doublePercentage: number;
  legs: ExtendedLegRecord[];
}

export interface ExtendedStatsFilter {
  origin: StatsOrigin;
  format: StatsFormat;
  period: StatsPeriod;
  startingScore: StatsStartScoreFilter;
  context: StatsContextFilter;
  opponent: string; // 'all' or normalized lowercase opponent name
  bucketRange?: { start: number; end: number; label: string } | null;
}

export interface FinishEvent {
  value: number;
  timestamp: number;
  createdAt: string;
  matchId: string;
  opponentName: string;
  tournamentName: string | null;
  origin: 'dartify' | 'nakka';
}

export interface OpponentStatRecord {
  key: string;
  name: string;
  avatarUrl: string | null;
  matches: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  legsWon: number;
  legsLost: number;
  myAvg: number | null;
  oppAvg: number | null;
  highestFinish: number;
  lastPlayedTimestamp: number;
}

export interface PersonalRecordEntry<T = number> {
  value: T;
  timestamp?: number;
  opponentName?: string;
  detail?: string;
  matchId?: string;
}

export interface MilestoneEntry {
  key: 'first_match' | 'first_180' | 'first_ton_finish' | 'first_170' | 'first_12_darter';
  achieved: boolean;
  timestamp?: number;
  matchesIntoCareer?: number;
  opponentName?: string;
  numericValue?: number;
}

export interface AggregatedExtendedStats {
  matchesCount: number;
  wins: number;
  losses: number;
  draws: number;
  matchWinRate: number;
  legsWon: number;
  legsLost: number;
  totalLegs: number;
  legWinRate: number;
  totalScore: number;
  totalDarts: number;
  totalVisits: number;
  threeDartAvg: number;
  oneDartAvg: number;
  f9Score: number;
  f9Darts: number;
  firstNineAvg: number | null;
  scoringVsFinishingDelta: number | null;
  opponentAvg: number | null;
  doublesHit: number;
  doublesAttempts: number;
  checkoutRate: number;
  highestFinish: number;
  tonPlusFinishesCount: number;
  finishRanges: {
    r2_40: number;
    r41_80: number;
    r81_120: number;
    r121_170: number;
  };
  highFinishesLog: FinishEvent[];
  winning501LegsCount: number;
  averageWinningDarts: number | null;
  bestLegDarts: number | null;
  worstLegDarts: number | null;
  // 9 brackets: 9-12, 13-15, 16-18, 19-21, 22-24, 25-27, 28-30, 31-33, 34+
  legSpeedBrackets: [number, number, number, number, number, number, number, number, number];
  // 10 bands: 0-39, 40+, 60+, 80+, 100+, 120+, 140+, 160+, 170+, 180
  scoreBands: ScoreBandsTuple;
  oneHundredsCount: number; // 100-139
  oneFortiesCount: number; // 140-179
  oneEightiesCount: number; // 180
  // Situational
  firstThrowLegs: number;
  firstThrowWon: number;
  holdRate: number | null;
  secondThrowLegs: number;
  secondThrowWon: number;
  breakRate: number | null;
  decidingLegsPlayed: number;
  decidingLegsWon: number;
  decidingLegWinRate: number | null;
  // Origin comparison
  dartifyMatchesCount: number;
  dartifyAvg: number | null;
  nakkaMatchesCount: number;
  nakkaAvg: number | null;
  // Records & streaks
  records: {
    bestMatchAvg: PersonalRecordEntry<number> | null;
    bestMatchF9: PersonalRecordEntry<number> | null;
    bestLegDarts: PersonalRecordEntry<number> | null;
    highestFinish: PersonalRecordEntry<number> | null;
    most180sInMatch: PersonalRecordEntry<number> | null;
    longestMatchWinStreak: number;
    currentStreakType: 'W' | 'L' | null;
    currentStreakCount: number;
    longestLegWinStreak: number;
  };
  milestones: MilestoneEntry[];
  opponents: OpponentStatRecord[];
}

export interface TrendPoint {
  id: string;
  label: string;
  opponentName?: string;
  scoreDisplay?: string;
  isWinner?: boolean | null;
  matchesInBucket?: number;
  value: number;
  movingAvg: number | null;
  sampleCount: number;
  startTimestamp: number;
  endTimestamp: number;
  matchId?: string;
}

export interface TrendRangeSummary {
  startIdx: number;
  endIdx: number;
  pointCount: number;
  matchCount: number;
  avg: number;
  min: number;
  max: number;
  startTimestamp: number;
  endTimestamp: number;
  startLabel: string;
  endLabel: string;
  rangeLabel: string;
}

export interface TrendSeriesResult {
  points: TrendPoint[];
  overallAvg: number | null;
  minVal: number;
  maxVal: number;
}

export interface StatDeltas {
  threeDartAvg: number | null;
  firstNineAvg: number | null;
  matchWinRate: number | null;
  checkoutRate: number | null;
  averageWinningDarts: number | null;
  oneEightiesPerMatch: number | null;
}

export function createEmptyScoreBands(): ScoreBandsTuple {
  return [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
}

export function scoreToBandIndex(pts: number): number {
  if (pts >= 180) return 9;
  if (pts >= 170) return 8;
  if (pts >= 160) return 7;
  if (pts >= 140) return 6;
  if (pts >= 120) return 5;
  if (pts >= 100) return 4;
  if (pts >= 80) return 3;
  if (pts >= 60) return 2;
  if (pts >= 40) return 1;
  return 0;
}

/**
 * Computes full per-match and per-leg telemetry from raw Dartify throws.
 */
export function computeDartifyMatchTelemetry(
  throws: ThrowSummary[],
  opts: {
    startingScore: number;
    playerLegsWon: number;
    opponentLegsWon: number;
    starterIsPlayer?: boolean | null;
  }
): {
  totalScore: number;
  totalDarts: number;
  f9Score: number;
  f9Darts: number;
  scoreBands: ScoreBandsTuple;
  legs: PlayerMatchLegSummary[];
} {
  const scoreBands = createEmptyScoreBands();
  const legMap = new Map<number, ThrowSummary[]>();

  let totalScore = 0;
  let totalDarts = 0;

  for (const th of throws) {
    const pts = th.isBust ? 0 : (th.pointsScored || 0);
    const visitDarts = resolveVisitDarts(th);
    totalScore += pts;
    totalDarts += visitDarts;
    scoreBands[scoreToBandIndex(pts)]++;

    const legNum = th.legNumber ?? 1;
    const arr = legMap.get(legNum) ?? [];
    arr.push(th);
    legMap.set(legNum, arr);
  }

  let f9Score = 0;
  let f9Darts = 0;
  const legs: PlayerMatchLegSummary[] = [];

  const totalRecordedLegs = Math.max(
    opts.playerLegsWon + opts.opponentLegsWon,
    legMap.size
  );

  let inferredWonCount = 0;
  const sortedLegNums = Array.from(legMap.keys()).sort((a, b) => a - b);

  for (const legNum of sortedLegNums) {
    const legThrows = legMap.get(legNum) ?? [];
    let legScore = 0;
    let legDarts = 0;
    let legF9Score = 0;
    let legF9Darts = 0;
    let legWon = false;
    let finishingScore = 0;
    let legDoublesHit = 0;
    let legDoublesAttempts = 0;

    legThrows.forEach((th, idx) => {
      const pts = th.isBust ? 0 : (th.pointsScored || 0);
      const visitDarts = resolveVisitDarts(th);
      legScore += pts;
      legDarts += visitDarts;

      if (idx < 3) {
        legF9Score += pts;
        legF9Darts += visitDarts;
      }

      if (th.scoreAfter === 0 && !th.isBust) {
        legWon = true;
        finishingScore = pts;
        legDoublesHit++;
        legDoublesAttempts++;
      } else if (th.scoreBefore !== undefined && th.scoreBefore !== null && th.scoreBefore <= 50) {
        legDoublesAttempts++;
      }
    });

    if (legWon) inferredWonCount++;

    f9Score += legF9Score;
    f9Darts += legF9Darts;

    const startedFirst =
      opts.starterIsPlayer === null || opts.starterIsPlayer === undefined
        ? null
        : legNum % 2 === 1
        ? opts.starterIsPlayer
        : !opts.starterIsPlayer;

    legs.push({
      legNumber: legNum,
      startedFirst,
      isWinner: legWon,
      dartsThrown: legDarts,
      totalScore: legScore,
      threeDartAvg: legDarts > 0 ? Number(((legScore / legDarts) * 3).toFixed(2)) : 0,
      firstNineAvg: legF9Darts > 0 ? Number(((legF9Score / legF9Darts) * 3).toFixed(2)) : null,
      finishingScore,
      startingScore: opts.startingScore,
      doublesHit: legDoublesHit,
      doublesAttempts: legDoublesAttempts,
    });
  }

  // Fallback if throws lacked leg_number separation or fewer won legs detected than score indicates
  if (legs.length === 0 && totalRecordedLegs > 0) {
    const avg = totalDarts > 0 ? Number(((totalScore / totalDarts) * 3).toFixed(2)) : 0;
    for (let i = 1; i <= totalRecordedLegs; i++) {
      const isWinner = i <= opts.playerLegsWon && inferredWonCount === 0;
      const startedFirst =
        opts.starterIsPlayer === null || opts.starterIsPlayer === undefined
          ? null
          : i % 2 === 1
          ? opts.starterIsPlayer
          : !opts.starterIsPlayer;
      legs.push({
        legNumber: i,
        startedFirst,
        isWinner,
        dartsThrown: 0,
        totalScore: 0,
        threeDartAvg: avg,
        firstNineAvg: null,
        finishingScore: 0,
        startingScore: opts.startingScore,
        doublesHit: isWinner ? 1 : 0,
        doublesAttempts: isWinner ? 1 : 0,
      });
    }
  }

  return {
    totalScore,
    totalDarts,
    f9Score,
    f9Darts,
    scoreBands,
    legs,
  };
}

/**
 * Normalizes a Dartify PlayerMatchRecord into ExtendedMatchRecord.
 */
export function convertDartifyMatchToExtended(match: PlayerMatchRecord): ExtendedMatchRecord {
  const startingScore = match.startingScore ?? (match.gameMode === '301' ? 301 : match.gameMode === '701' ? 701 : 501);
  const gameMode = match.gameMode || String(startingScore);
  const totalDarts = match.totalDarts ?? match.throwsCount * 3;
  const totalScore = match.totalScore ?? Math.round((match.threeDartAvg / 3) * totalDarts);
  const f9Score = match.f9Score ?? 0;
  const f9Darts = match.f9Darts ?? 0;
  const timestamp = Date.parse(match.createdAt) || Date.now();

  let scoreBands: ScoreBandsTuple;
  if (match.scoreBands) {
    scoreBands = [...match.scoreBands] as ScoreBandsTuple;
  } else {
    scoreBands = createEmptyScoreBands();
    scoreBands[4] = match.count100Plus || 0;
    scoreBands[6] = match.count140Plus || 0;
    scoreBands[9] = match.count180 || 0;
    const accounted = scoreBands[4] + scoreBands[6] + scoreBands[9];
    scoreBands[2] = Math.max(0, (match.throwsCount || 0) - accounted);
  }

  const totalMatchLegs = match.playerScore + match.opponentScore;
  const isCloseDeciderMatch =
    totalMatchLegs >= 3 &&
    match.playerScore > 0 &&
    match.opponentScore > 0 &&
    Math.abs(match.playerScore - match.opponentScore) === 1;

  const rawLegs = match.legs ?? [];
  const legs: ExtendedLegRecord[] = rawLegs.map((l, idx) => ({
    ...l,
    matchId: match.id,
    timestamp,
    opponentName: match.opponentName,
    origin: 'dartify',
    isDecidingLeg: isCloseDeciderMatch && idx === rawLegs.length - 1,
  }));

  const isDraw = !match.isWinner && match.playerScore === match.opponentScore;

  return {
    id: match.id,
    origin: 'dartify',
    sourceType: match.sourceType ?? 'tournament',
    tournamentId: match.tournamentId,
    tournamentName: match.tournamentName,
    tournamentSlug: match.tournamentSlug ?? null,
    gameMode,
    startingScore,
    teamFormat: match.teamFormat ?? 'singles',
    createdAt: match.createdAt,
    timestamp,
    isWinner: isDraw ? null : match.isWinner,
    isDraw,
    playerScore: match.playerScore,
    opponentScore: match.opponentScore,
    opponentName: match.opponentName,
    opponentId: match.opponentId ?? null,
    opponentUserId: match.opponentUserId ?? null,
    opponentAvatarUrl: match.opponentAvatarUrl ?? null,
    totalScore,
    totalDarts,
    threeDartAvg: match.threeDartAvg,
    opponentThreeDartAvg: match.opponentThreeDartAvg ?? null,
    f9Score,
    f9Darts,
    firstNineAvg: f9Darts > 0 ? Number(((f9Score / f9Darts) * 3).toFixed(2)) : null,
    highestCheckout: match.highestCheckout,
    scoreBands,
    count100Plus: scoreBands[4] + scoreBands[5],
    count140Plus: scoreBands[6] + scoreBands[7] + scoreBands[8],
    count180: scoreBands[9],
    doublesHit: match.doublesHit ?? 0,
    doublesAttempts: match.doublesAttempts ?? 0,
    doublePercentage: match.doublePercentage ?? 0,
    legs,
  };
}

/**
 * Normalizes Nakka online match array from `n01_pstats.php?cmd=list` into ExtendedMatchRecord[].
 */
export function convertNakkaListToExtended(
  rawMatches: NakkaRawOnlineMatch[],
  queriedName?: string
): ExtendedMatchRecord[] {
  if (!Array.isArray(rawMatches) || rawMatches.length === 0) return [];

  // When searching by name, Nakka sometimes includes matches where queriedName matched an opponent or partial substring.
  // If we find exact case-insensitive matches for `me.n`, keep strictly those for analytical purity.
  let filteredRaw = rawMatches;
  if (queriedName) {
    const cleanQuery = queriedName.trim().toLowerCase();
    const exactMatches = rawMatches.filter(
      (rec) => rec.me?.n && rec.me.n.trim().toLowerCase() === cleanQuery
    );
    if (exactMatches.length > 0) {
      filteredRaw = exactMatches;
    }
  }

  const out: ExtendedMatchRecord[] = [];

  for (let idx = 0; idx < filteredRaw.length; idx++) {
    const rec = filteredRaw[idx];
    const timestamp = (rec.t ? rec.t * 1000 : Date.now() - idx * 60000);
    const createdAt = new Date(timestamp).toISOString();
    const matchId = rec.m ? `nakka:${rec.m}` : `nakka_${timestamp}_${idx}`;
    const startingScore = rec.ss && rec.ss > 0 ? rec.ss : 501;
    const isCricket = rec.g === 1;
    const gameMode = isCricket ? 'cricket' : String(startingScore);

    const meName = rec.me?.n?.trim() || '';
    const opName = rec.op?.n?.trim() || 'Online Player';
    const isDoubles = meName.includes('/') || opName.includes('/');

    const sourceType: ExtendedMatchRecord['sourceType'] =
      rec.sr === 1 ? 'tournament' : rec.sr === 2 ? 'league' : 'online';

    const wl = rec.wl ?? 0;
    const ol = rec.ol ?? 0;
    const isWinner = rec.r === 1 ? true : rec.r === 0 ? false : null;
    const isDraw = rec.r !== 1 && rec.r !== 0;

    const totalScore = rec.s ?? 0;
    const totalDarts = rec.d ?? 0;
    const threeDartAvg = totalDarts > 0 ? Number(((totalScore / totalDarts) * 3).toFixed(2)) : 0;

    const oppScore = rec.os_ ?? 0;
    const oppDarts = rec.od ?? 0;
    const opponentThreeDartAvg = oppDarts > 0 ? Number(((oppScore / oppDarts) * 3).toFixed(2)) : null;

    const f9Score = Array.isArray(rec.f9) ? (rec.f9[0] ?? 0) : 0;
    const f9Darts = Array.isArray(rec.f9) ? (rec.f9[1] ?? 0) : 0;
    const firstNineAvg = f9Darts > 0 ? Number(((f9Score / f9Darts) * 3).toFixed(2)) : null;

    const scoreBands: ScoreBandsTuple = createEmptyScoreBands();
    if (Array.isArray(rec.h)) {
      for (let i = 0; i < 10; i++) {
        scoreBands[i] = Number(rec.h[i] || 0);
      }
    }

    const totalMatchLegs = wl + ol;
    const legsLimit = rec.ll ?? 0;
    const isFullDistance =
      (legsLimit > 0 && totalMatchLegs === legsLimit * 2 - 1) ||
      (totalMatchLegs >= 3 && wl > 0 && ol > 0 && Math.abs(wl - ol) === 1);

    const legs: ExtendedLegRecord[] = [];
    let highestCheckout = 0;
    let matchDoublesHit = 0;
    let matchDoublesAttempts = 0;

    const rawLegs = Array.isArray(rec.legs) ? rec.legs : [];
    rawLegs.forEach((legArr, legIdx) => {
      const startedFirst = legArr[0] === 1 ? true : legArr[0] === 0 ? false : null;
      const legWon = legArr[1] === 1;
      const legDarts = Number(legArr[2] || 0);
      const finishScore = legWon ? Number(legArr[3] || 0) : 0;
      const visitsInRange = Array.isArray(legArr[4]) ? legArr[4] : [];
      const legStartingScore = Number(legArr[5] || startingScore);

      if (finishScore > highestCheckout) {
        highestCheckout = finishScore;
      }

      const legDoublesHit = legWon ? 1 : 0;
      let legDoublesAttempts = 0;

      for (const v of visitsInRange) {
        const before = Number(v[0] || 0);
        const after = Number(v[1] || 0);
        if (after === 0 && legWon) {
          legDoublesAttempts++;
        } else if (before <= 50 && before >= 2) {
          legDoublesAttempts++;
        }
      }
      if (legWon && legDoublesAttempts === 0) {
        legDoublesAttempts = 1;
      }

      matchDoublesHit += legDoublesHit;
      matchDoublesAttempts += legDoublesAttempts;

      // Approximate leg score: if won, entire legStartingScore; else legStartingScore - remaining end score
      let legTotalScore = 0;
      if (!isCricket) {
        if (legWon) {
          legTotalScore = legStartingScore;
        } else if (visitsInRange.length > 0) {
          const lastVisit = visitsInRange[visitsInRange.length - 1];
          const remaining = Number(lastVisit[1] ?? legStartingScore);
          legTotalScore = Math.max(0, legStartingScore - remaining);
        } else if (threeDartAvg > 0 && legDarts > 0) {
          legTotalScore = Math.round((threeDartAvg / 3) * legDarts);
        }
      }

      const legAvg = legDarts > 0 ? Number(((legTotalScore / legDarts) * 3).toFixed(2)) : threeDartAvg;

      legs.push({
        legNumber: legIdx + 1,
        matchId,
        timestamp,
        opponentName: opName,
        origin: 'nakka',
        startedFirst,
        isWinner: legWon,
        dartsThrown: legDarts,
        totalScore: legTotalScore,
        threeDartAvg: legAvg,
        firstNineAvg: null,
        finishingScore: finishScore,
        startingScore: legStartingScore,
        doublesHit: legDoublesHit,
        doublesAttempts: legDoublesAttempts,
        isDecidingLeg: isFullDistance && legIdx === rawLegs.length - 1,
      });
    });

    const doublePercentage =
      matchDoublesAttempts > 0
        ? Math.round((matchDoublesHit / matchDoublesAttempts) * 1000) / 10
        : 0;

    out.push({
      id: matchId,
      origin: 'nakka',
      sourceType,
      tournamentId: rec.td ?? null,
      tournamentName: rec.ti || (sourceType === 'online' ? 'n01 Online' : 'Nakka'),
      tournamentSlug: null,
      gameMode,
      startingScore,
      teamFormat: isDoubles ? 'doubles' : 'singles',
      createdAt,
      timestamp,
      isWinner,
      isDraw,
      playerScore: wl,
      opponentScore: ol,
      opponentName: opName,
      opponentId: null,
      opponentUserId: null,
      opponentAvatarUrl: null,
      totalScore,
      totalDarts,
      threeDartAvg,
      opponentThreeDartAvg,
      f9Score,
      f9Darts,
      firstNineAvg,
      highestCheckout,
      scoreBands,
      count100Plus: scoreBands[4] + scoreBands[5],
      count140Plus: scoreBands[6] + scoreBands[7] + scoreBands[8],
      count180: scoreBands[9],
      doublesHit: matchDoublesHit,
      doublesAttempts: matchDoublesAttempts,
      doublePercentage,
      legs,
    });
  }

  return out.sort((a, b) => b.timestamp - a.timestamp);
}

/**
 * Applies multi-dimensional filtering to normalized matches (sorted descending by timestamp).
 */
export function filterExtendedMatches(
  allMatches: ExtendedMatchRecord[],
  filter: ExtendedStatsFilter,
  nowMs: number = Date.now()
): ExtendedMatchRecord[] {
  const sorted = [...allMatches].sort((a, b) => b.timestamp - a.timestamp);

  // 1. Structural & categorical filters
  let filtered = sorted.filter((m) => {
    if (filter.origin !== 'all' && m.origin !== filter.origin) return false;

    if (filter.format === 'singles' && (m.teamFormat !== 'singles' || isCricketMode(m.gameMode))) {
      return false;
    }
    if (filter.format === 'doubles' && m.teamFormat !== 'doubles') {
      return false;
    }
    if (filter.format === 'cricket' && !isCricketMode(m.gameMode)) {
      return false;
    }

    if (filter.startingScore !== 'all') {
      const targetScore = Number(filter.startingScore);
      if (m.startingScore !== targetScore) return false;
    }

    if (filter.opponent !== 'all') {
      if (m.opponentName.trim().toLowerCase() !== filter.opponent.trim().toLowerCase()) {
        return false;
      }
    }

    if (filter.context === 'wins' && m.isWinner !== true) return false;
    if (filter.context === 'losses' && m.isWinner !== false) return false;

    // For leg-level context filters, ensure match actually contains at least one matching leg
    if (
      filter.context === 'deciding' ||
      filter.context === 'with_throw' ||
      filter.context === 'against_throw'
    ) {
      const hasMatchingLeg = m.legs.some((l) => legMatchesContext(l, filter.context));
      if (!hasMatchingLeg) return false;
    }

    // Time boundary filters
    if (filter.period === '7d' && nowMs - m.timestamp > 7 * 86400000) return false;
    if (filter.period === '30d' && nowMs - m.timestamp > 30 * 86400000) return false;
    if (filter.period === '90d' && nowMs - m.timestamp > 90 * 86400000) return false;
    if (filter.period === '1y') {
      const currentYear = new Date(nowMs).getFullYear();
      if (new Date(m.timestamp).getFullYear() !== currentYear) return false;
    }

    if (filter.bucketRange) {
      if (m.timestamp < filter.bucketRange.start || m.timestamp >= filter.bucketRange.end) {
        return false;
      }
    }

    return true;
  });

  // 2. Count-based sliding windows (always slice the newest N matching matches)
  if (filter.period === 'last10') filtered = filtered.slice(0, 10);
  else if (filter.period === 'last30') filtered = filtered.slice(0, 30);
  else if (filter.period === 'last100') filtered = filtered.slice(0, 100);

  return filtered;
}

/**
 * Returns the comparison match slice from the preceding window for period-over-period delta badges.
 */
export function getPreviousPeriodMatches(
  allMatches: ExtendedMatchRecord[],
  filter: ExtendedStatsFilter,
  nowMs: number = Date.now()
): ExtendedMatchRecord[] {
  if (filter.period === 'all' || filter.bucketRange) return [];

  // Reapply non-time filters first
  const base = filterExtendedMatches(
    allMatches,
    { ...filter, period: 'all', bucketRange: null },
    nowMs
  );

  if (filter.period === 'last10') return base.slice(10, 20);
  if (filter.period === 'last30') return base.slice(30, 60);
  if (filter.period === 'last100') return base.slice(100, 200);

  const dayMap: Record<string, number> = {
    '7d': 7 * 86400000,
    '30d': 30 * 86400000,
    '90d': 90 * 86400000,
  };

  if (filter.period in dayMap) {
    const span = dayMap[filter.period];
    const startPrev = nowMs - 2 * span;
    const endPrev = nowMs - span;
    return base.filter((m) => m.timestamp >= startPrev && m.timestamp < endPrev);
  }

  if (filter.period === '1y') {
    const prevYear = new Date(nowMs).getFullYear() - 1;
    return base.filter((m) => new Date(m.timestamp).getFullYear() === prevYear);
  }

  return [];
}

export function legMatchesContext(leg: ExtendedLegRecord, context: StatsContextFilter): boolean {
  if (context === 'deciding') return leg.isDecidingLeg;
  if (context === 'with_throw') return leg.startedFirst === true;
  if (context === 'against_throw') return leg.startedFirst === false;
  return true;
}

/**
 * Aggregates complete analytics over the supplied matches and contextual leg filter.
 */
export function aggregateExtendedStats(
  matches: ExtendedMatchRecord[],
  context: StatsContextFilter = 'all'
): AggregatedExtendedStats {
  const chrono = [...matches].sort((a, b) => a.timestamp - b.timestamp);
  const isLegScopedContext =
    context === 'deciding' || context === 'with_throw' || context === 'against_throw';

  let wins = 0;
  let losses = 0;
  let draws = 0;
  let legsWon = 0;
  let legsLost = 0;
  let totalScore = 0;
  let totalDarts = 0;
  let f9Score = 0;
  let f9Darts = 0;
  let oppWeightedScore = 0;
  let oppWeightedMatches = 0;
  let doublesHit = 0;
  let doublesAttempts = 0;
  let highestFinish = 0;
  let tonPlusFinishesCount = 0;

  const finishRanges = { r2_40: 0, r41_80: 0, r81_120: 0, r121_170: 0 };
  const highFinishesLog: FinishEvent[] = [];

  let winning501LegsCount = 0;
  let winning501Darts = 0;
  let bestLegDarts: number | null = null;
  let worstLegDarts: number | null = null;
  const legSpeedBrackets: [number, number, number, number, number, number, number, number, number] = [
    0, 0, 0, 0, 0, 0, 0, 0, 0,
  ];
  const scoreBands = createEmptyScoreBands();

  let firstThrowLegs = 0;
  let firstThrowWon = 0;
  let secondThrowLegs = 0;
  let secondThrowWon = 0;
  let decidingLegsPlayed = 0;
  let decidingLegsWon = 0;

  let dartifyMatchesCount = 0;
  let dartifyScoreSum = 0;
  let dartifyDartsSum = 0;
  let nakkaMatchesCount = 0;
  let nakkaScoreSum = 0;
  let nakkaDartsSum = 0;

  // Records & Streaks
  let bestMatchAvg: PersonalRecordEntry<number> | null = null;
  let bestMatchF9: PersonalRecordEntry<number> | null = null;
  let bestLegRecord: PersonalRecordEntry<number> | null = null;
  let highestFinishRecord: PersonalRecordEntry<number> | null = null;
  let most180sInMatch: PersonalRecordEntry<number> | null = null;

  let longestMatchWinStreak = 0;
  let runningMatchWinStreak = 0;
  let currentStreakType: 'W' | 'L' | null = null;
  let currentStreakCount = 0;
  let longestLegWinStreak = 0;
  let runningLegWinStreak = 0;

  let firstMatchMilestone: MilestoneEntry = { key: 'first_match', achieved: false };
  let first180Milestone: MilestoneEntry = { key: 'first_180', achieved: false };
  let firstTonFinishMilestone: MilestoneEntry = { key: 'first_ton_finish', achieved: false };
  let first170Milestone: MilestoneEntry = { key: 'first_170', achieved: false };
  let first12DarterMilestone: MilestoneEntry = { key: 'first_12_darter', achieved: false };

  const opponentMap = new Map<
    string,
    {
      name: string;
      avatarUrl: string | null;
      matches: number;
      wins: number;
      losses: number;
      draws: number;
      legsWon: number;
      legsLost: number;
      myScore: number;
      myDarts: number;
      oppAvgSum: number;
      oppAvgCount: number;
      highestFinish: number;
      lastPlayedTimestamp: number;
    }
  >();

  chrono.forEach((m, matchIdx) => {
    const matchIndexHuman = matchIdx + 1;

    if (!firstMatchMilestone.achieved) {
      firstMatchMilestone = {
        key: 'first_match',
        achieved: true,
        timestamp: m.timestamp,
        matchesIntoCareer: 1,
        opponentName: m.opponentName,
      };
    }

    if (m.isWinner === true) {
      wins++;
      runningMatchWinStreak++;
      if (runningMatchWinStreak > longestMatchWinStreak) {
        longestMatchWinStreak = runningMatchWinStreak;
      }
      if (currentStreakType === 'W') currentStreakCount++;
      else {
        currentStreakType = 'W';
        currentStreakCount = 1;
      }
    } else if (m.isWinner === false) {
      losses++;
      runningMatchWinStreak = 0;
      if (currentStreakType === 'L') currentStreakCount++;
      else {
        currentStreakType = 'L';
        currentStreakCount = 1;
      }
    } else {
      draws++;
      runningMatchWinStreak = 0;
    }

    const matchingLegs = isLegScopedContext
      ? m.legs.filter((l) => legMatchesContext(l, context))
      : m.legs;

    if (!isLegScopedContext) {
      legsWon += m.playerScore;
      legsLost += m.opponentScore;
      totalScore += m.totalScore;
      totalDarts += m.totalDarts;
      f9Score += m.f9Score;
      f9Darts += m.f9Darts;
      doublesHit += m.doublesHit;
      doublesAttempts += m.doublesAttempts;

      for (let i = 0; i < 10; i++) {
        scoreBands[i] += m.scoreBands[i] || 0;
      }

      if (m.origin === 'dartify') {
        dartifyMatchesCount++;
        dartifyScoreSum += m.totalScore;
        dartifyDartsSum += m.totalDarts;
      } else {
        nakkaMatchesCount++;
        nakkaScoreSum += m.totalScore;
        nakkaDartsSum += m.totalDarts;
      }
    } else {
      for (const leg of matchingLegs) {
        if (leg.isWinner) legsWon++;
        else legsLost++;
        totalScore += leg.totalScore;
        totalDarts += leg.dartsThrown;
        doublesHit += leg.doublesHit;
        doublesAttempts += leg.doublesAttempts;
        if (m.origin === 'dartify') {
          dartifyScoreSum += leg.totalScore;
          dartifyDartsSum += leg.dartsThrown;
        } else {
          nakkaScoreSum += leg.totalScore;
          nakkaDartsSum += leg.dartsThrown;
        }
      }
      if (m.origin === 'dartify') dartifyMatchesCount++;
      else nakkaMatchesCount++;
    }

    if (m.opponentThreeDartAvg !== null && m.opponentThreeDartAvg > 0) {
      oppWeightedScore += m.opponentThreeDartAvg;
      oppWeightedMatches++;
    }

    // Match-level records
    if (m.threeDartAvg > 0 && (!bestMatchAvg || m.threeDartAvg > bestMatchAvg.value)) {
      bestMatchAvg = {
        value: m.threeDartAvg,
        timestamp: m.timestamp,
        opponentName: m.opponentName,
        matchId: m.id,
      };
    }
    if (m.firstNineAvg !== null && m.firstNineAvg > 0 && (!bestMatchF9 || m.firstNineAvg > bestMatchF9.value)) {
      bestMatchF9 = {
        value: m.firstNineAvg,
        timestamp: m.timestamp,
        opponentName: m.opponentName,
        matchId: m.id,
      };
    }
    if (m.count180 > 0) {
      if (!first180Milestone.achieved) {
        first180Milestone = {
          key: 'first_180',
          achieved: true,
          timestamp: m.timestamp,
          matchesIntoCareer: matchIndexHuman,
          opponentName: m.opponentName,
        };
      }
      if (!most180sInMatch || m.count180 > most180sInMatch.value) {
        most180sInMatch = {
          value: m.count180,
          timestamp: m.timestamp,
          opponentName: m.opponentName,
          matchId: m.id,
        };
      }
    }

    // Leg loop
    for (const leg of matchingLegs) {
      if (leg.startedFirst === true) {
        firstThrowLegs++;
        if (leg.isWinner) firstThrowWon++;
      } else if (leg.startedFirst === false) {
        secondThrowLegs++;
        if (leg.isWinner) secondThrowWon++;
      }

      if (leg.isDecidingLeg) {
        decidingLegsPlayed++;
        if (leg.isWinner) decidingLegsWon++;
      }

      if (leg.isWinner) {
        runningLegWinStreak++;
        if (runningLegWinStreak > longestLegWinStreak) {
          longestLegWinStreak = runningLegWinStreak;
        }

        if (leg.startingScore === 501 && leg.dartsThrown > 0) {
          winning501LegsCount++;
          winning501Darts += leg.dartsThrown;

          if (bestLegDarts === null || leg.dartsThrown < bestLegDarts) {
            bestLegDarts = leg.dartsThrown;
            bestLegRecord = {
              value: leg.dartsThrown,
              timestamp: m.timestamp,
              opponentName: m.opponentName,
              matchId: m.id,
            };
          }
          if (worstLegDarts === null || leg.dartsThrown > worstLegDarts) {
            worstLegDarts = leg.dartsThrown;
          }

          if (leg.dartsThrown <= 12 && !first12DarterMilestone.achieved) {
            first12DarterMilestone = {
              key: 'first_12_darter',
              achieved: true,
              timestamp: m.timestamp,
              matchesIntoCareer: matchIndexHuman,
              opponentName: m.opponentName,
              numericValue: leg.dartsThrown,
            };
          }

          const binIdx = leg.dartsThrown <= 12 ? 0 : Math.min(Math.floor((leg.dartsThrown - 10) / 3), 8);
          legSpeedBrackets[binIdx]++;
        }

        const fin = leg.finishingScore;
        if (fin > 0) {
          if (fin > highestFinish) {
            highestFinish = fin;
            highestFinishRecord = {
              value: fin,
              timestamp: m.timestamp,
              opponentName: m.opponentName,
              matchId: m.id,
            };
          }
          if (fin >= 100) {
            tonPlusFinishesCount++;
            if (!firstTonFinishMilestone.achieved) {
              firstTonFinishMilestone = {
                key: 'first_ton_finish',
                achieved: true,
                timestamp: m.timestamp,
                matchesIntoCareer: matchIndexHuman,
                opponentName: m.opponentName,
                numericValue: fin,
              };
            }
          }
          if (fin === 170 && !first170Milestone.achieved) {
            first170Milestone = {
              key: 'first_170',
              achieved: true,
              timestamp: m.timestamp,
              matchesIntoCareer: matchIndexHuman,
              opponentName: m.opponentName,
              numericValue: 170,
            };
          }

          if (fin <= 40) finishRanges.r2_40++;
          else if (fin <= 80) finishRanges.r41_80++;
          else if (fin <= 120) finishRanges.r81_120++;
          else finishRanges.r121_170++;

          highFinishesLog.push({
            value: fin,
            timestamp: m.timestamp,
            createdAt: m.createdAt,
            matchId: m.id,
            opponentName: m.opponentName,
            tournamentName: m.tournamentName ?? null,
            origin: m.origin,
          });
        }
      } else {
        runningLegWinStreak = 0;
      }
    }

    // Fallback checkout check when match lacked granular winning leg array
    if (m.highestCheckout > highestFinish) {
      highestFinish = m.highestCheckout;
      highestFinishRecord = {
        value: m.highestCheckout,
        timestamp: m.timestamp,
        opponentName: m.opponentName,
        matchId: m.id,
      };
    }

    // Opponent aggregation
    const oppKey = m.opponentName.trim().toLowerCase();
    if (oppKey && oppKey !== 'bye') {
      const existing = opponentMap.get(oppKey) ?? {
        name: m.opponentName,
        avatarUrl: m.opponentAvatarUrl ?? null,
        matches: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        legsWon: 0,
        legsLost: 0,
        myScore: 0,
        myDarts: 0,
        oppAvgSum: 0,
        oppAvgCount: 0,
        highestFinish: 0,
        lastPlayedTimestamp: 0,
      };

      existing.matches++;
      if (m.isWinner === true) existing.wins++;
      else if (m.isWinner === false) existing.losses++;
      else existing.draws++;
      existing.legsWon += m.playerScore;
      existing.legsLost += m.opponentScore;
      existing.myScore += m.totalScore;
      existing.myDarts += m.totalDarts;
      if (m.opponentThreeDartAvg !== null && m.opponentThreeDartAvg > 0) {
        existing.oppAvgSum += m.opponentThreeDartAvg;
        existing.oppAvgCount++;
      }
      if (m.highestCheckout > existing.highestFinish) {
        existing.highestFinish = m.highestCheckout;
      }
      if (m.timestamp > existing.lastPlayedTimestamp) {
        existing.lastPlayedTimestamp = m.timestamp;
      }
      if (!existing.avatarUrl && m.opponentAvatarUrl) {
        existing.avatarUrl = m.opponentAvatarUrl;
      }

      opponentMap.set(oppKey, existing);
    }
  });

  const decidedMatches = wins + losses;
  const totalLegs = legsWon + legsLost;
  const threeDartAvg = totalDarts > 0 ? Number(((totalScore / totalDarts) * 3).toFixed(2)) : 0;
  const oneDartAvg = totalDarts > 0 ? Number((totalScore / totalDarts).toFixed(2)) : 0;
  const firstNineAvg = f9Darts > 0 ? Number(((f9Score / f9Darts) * 3).toFixed(2)) : null;

  const opponents: OpponentStatRecord[] = Array.from(opponentMap.entries())
    .map(([key, o]) => {
      const oppDecided = o.wins + o.losses;
      return {
        key,
        name: o.name,
        avatarUrl: o.avatarUrl,
        matches: o.matches,
        wins: o.wins,
        losses: o.losses,
        draws: o.draws,
        winRate: oppDecided > 0 ? Math.round((o.wins / oppDecided) * 1000) / 10 : 0,
        legsWon: o.legsWon,
        legsLost: o.legsLost,
        myAvg: o.myDarts > 0 ? Number(((o.myScore / o.myDarts) * 3).toFixed(2)) : null,
        oppAvg: o.oppAvgCount > 0 ? Number((o.oppAvgSum / o.oppAvgCount).toFixed(2)) : null,
        highestFinish: o.highestFinish,
        lastPlayedTimestamp: o.lastPlayedTimestamp,
      };
    })
    .sort((a, b) => b.matches - a.matches || b.lastPlayedTimestamp - a.lastPlayedTimestamp);

  return {
    matchesCount: chrono.length,
    wins,
    losses,
    draws,
    matchWinRate: decidedMatches > 0 ? Math.round((wins / decidedMatches) * 1000) / 10 : 0,
    legsWon,
    legsLost,
    totalLegs,
    legWinRate: totalLegs > 0 ? Math.round((legsWon / totalLegs) * 1000) / 10 : 0,
    totalScore,
    totalDarts,
    totalVisits: scoreBands.reduce((acc, v) => acc + v, 0),
    threeDartAvg,
    oneDartAvg,
    f9Score,
    f9Darts,
    firstNineAvg,
    scoringVsFinishingDelta:
      firstNineAvg !== null && threeDartAvg > 0
        ? Number((firstNineAvg - threeDartAvg).toFixed(2))
        : null,
    opponentAvg:
      oppWeightedMatches > 0 ? Number((oppWeightedScore / oppWeightedMatches).toFixed(2)) : null,
    doublesHit,
    doublesAttempts,
    checkoutRate:
      doublesAttempts > 0 ? Math.round((doublesHit / doublesAttempts) * 1000) / 10 : 0,
    highestFinish,
    tonPlusFinishesCount,
    finishRanges,
    highFinishesLog: highFinishesLog.sort((a, b) => b.value - a.value || b.timestamp - a.timestamp),
    winning501LegsCount,
    averageWinningDarts:
      winning501LegsCount > 0 ? Number((winning501Darts / winning501LegsCount).toFixed(1)) : null,
    bestLegDarts,
    worstLegDarts,
    legSpeedBrackets,
    scoreBands,
    oneHundredsCount: scoreBands[4] + scoreBands[5],
    oneFortiesCount: scoreBands[6] + scoreBands[7] + scoreBands[8],
    oneEightiesCount: scoreBands[9],
    firstThrowLegs,
    firstThrowWon,
    holdRate:
      firstThrowLegs > 0 ? Math.round((firstThrowWon / firstThrowLegs) * 1000) / 10 : null,
    secondThrowLegs,
    secondThrowWon,
    breakRate:
      secondThrowLegs > 0 ? Math.round((secondThrowWon / secondThrowLegs) * 1000) / 10 : null,
    decidingLegsPlayed,
    decidingLegsWon,
    decidingLegWinRate:
      decidingLegsPlayed > 0 ? Math.round((decidingLegsWon / decidingLegsPlayed) * 1000) / 10 : null,
    dartifyMatchesCount,
    dartifyAvg: dartifyDartsSum > 0 ? Number(((dartifyScoreSum / dartifyDartsSum) * 3).toFixed(2)) : null,
    nakkaMatchesCount,
    nakkaAvg: nakkaDartsSum > 0 ? Number(((nakkaScoreSum / nakkaDartsSum) * 3).toFixed(2)) : null,
    records: {
      bestMatchAvg,
      bestMatchF9,
      bestLegDarts: bestLegRecord,
      highestFinish: highestFinishRecord,
      most180sInMatch,
      longestMatchWinStreak,
      currentStreakType,
      currentStreakCount,
      longestLegWinStreak,
    },
    milestones: [
      firstMatchMilestone,
      first180Milestone,
      firstTonFinishMilestone,
      first170Milestone,
      first12DarterMilestone,
    ],
    opponents,
  };
}

export function calculateStatDeltas(
  current: AggregatedExtendedStats,
  previous: AggregatedExtendedStats | null
): StatDeltas {
  if (!previous || previous.matchesCount === 0) {
    return {
      threeDartAvg: null,
      firstNineAvg: null,
      matchWinRate: null,
      checkoutRate: null,
      averageWinningDarts: null,
      oneEightiesPerMatch: null,
    };
  }

  const cur180Rate = current.matchesCount > 0 ? current.oneEightiesCount / current.matchesCount : 0;
  const prev180Rate = previous.matchesCount > 0 ? previous.oneEightiesCount / previous.matchesCount : 0;

  return {
    threeDartAvg:
      current.totalDarts > 0 && previous.totalDarts > 0
        ? Number((current.threeDartAvg - previous.threeDartAvg).toFixed(2))
        : null,
    firstNineAvg:
      current.firstNineAvg !== null && previous.firstNineAvg !== null
        ? Number((current.firstNineAvg - previous.firstNineAvg).toFixed(2))
        : null,
    matchWinRate: Number((current.matchWinRate - previous.matchWinRate).toFixed(1)),
    checkoutRate:
      current.doublesAttempts > 0 && previous.doublesAttempts > 0
        ? Number((current.checkoutRate - previous.checkoutRate).toFixed(1))
        : null,
    averageWinningDarts:
      current.averageWinningDarts !== null && previous.averageWinningDarts !== null
        ? Number((current.averageWinningDarts - previous.averageWinningDarts).toFixed(1))
        : null,
    oneEightiesPerMatch: Number((cur180Rate - prev180Rate).toFixed(2)),
  };
}

/**
 * Generates trend data points supporting Match, Leg, Day, Week, and Month granularity.
 */
export function buildTrendSeries(
  matches: ExtendedMatchRecord[],
  resolution: TrendResolution,
  metric: TrendMetricKey,
  context: StatsContextFilter = 'all'
): TrendSeriesResult {
  const chrono = [...matches].sort((a, b) => a.timestamp - b.timestamp);
  if (chrono.length === 0) {
    return { points: [], overallAvg: null, minVal: 0, maxVal: 100 };
  }

  const rawPoints: Array<{
    id: string;
    label: string;
    opponentName?: string;
    scoreDisplay?: string;
    isWinner?: boolean | null;
    matchesInBucket?: number;
    value: number;
    weight: number;
    startTimestamp: number;
    endTimestamp: number;
    matchId?: string;
  }> = [];

  if (resolution === 'leg') {
    for (const m of chrono) {
      const legs = m.legs.filter((l) => legMatchesContext(l, context));
      for (const l of legs) {
        let val: number | null = null;
        if (metric === 'avg') val = l.threeDartAvg > 0 ? l.threeDartAvg : null;
        else if (metric === 'f9') val = l.firstNineAvg;
        else if (metric === 'co') {
          val = l.doublesAttempts > 0 ? Math.round((l.doublesHit / l.doublesAttempts) * 1000) / 10 : null;
        } else if (metric === 'dpl') {
          val = l.isWinner && l.startingScore === 501 && l.dartsThrown > 0 ? l.dartsThrown : null;
        } else if (metric === 'legwin') {
          val = l.isWinner ? 100 : 0;
        } else if (metric === 't80') {
          val = null;
        }

        if (val !== null) {
          rawPoints.push({
            id: `${m.id}_l${l.legNumber}`,
            label: `L${l.legNumber}`,
            opponentName: m.opponentName,
            isWinner: l.isWinner,
            value: Number(val.toFixed(2)),
            weight: l.dartsThrown || 15,
            startTimestamp: m.timestamp,
            endTimestamp: m.timestamp + 1,
            matchId: m.id,
          });
        }
      }
    }
  } else if (resolution === 'match') {
    for (const m of chrono) {
      let val: number | null = null;
      if (metric === 'avg') val = m.totalDarts > 0 ? m.threeDartAvg : m.threeDartAvg > 0 ? m.threeDartAvg : null;
      else if (metric === 'f9') val = m.firstNineAvg;
      else if (metric === 'co') {
        val = m.doublesAttempts > 0 ? Math.round((m.doublesHit / m.doublesAttempts) * 1000) / 10 : null;
      } else if (metric === 'dpl') {
        const win501 = m.legs.filter((l) => l.isWinner && l.startingScore === 501 && l.dartsThrown > 0);
        if (win501.length > 0) {
          val = win501.reduce((acc, l) => acc + l.dartsThrown, 0) / win501.length;
        }
      } else if (metric === 't80') {
        val = m.count180;
      } else if (metric === 'legwin') {
        const tot = m.playerScore + m.opponentScore;
        val = tot > 0 ? (m.playerScore / tot) * 100 : null;
      }

      if (val !== null) {
        const d = new Date(m.timestamp);
        rawPoints.push({
          id: m.id,
          label: `${d.getMonth() + 1}/${d.getDate()}`,
          opponentName: m.opponentName,
          scoreDisplay: `${m.playerScore}-${m.opponentScore}`,
          isWinner: m.isWinner,
          value: Number(val.toFixed(2)),
          weight: m.totalDarts || 30,
          startTimestamp: m.timestamp,
          endTimestamp: m.timestamp + 1,
          matchId: m.id,
        });
      }
    }
  } else {
    // Time-bucketed grouping: day, week, or month
    const bucketMap = new Map<
      number,
      {
        start: number;
        end: number;
        label: string;
        matches: ExtendedMatchRecord[];
      }
    >();

    for (const m of chrono) {
      const d = new Date(m.timestamp);
      d.setHours(0, 0, 0, 0);
      let start: number;
      let end: number;
      let label: string;

      if (resolution === 'month') {
        const sDate = new Date(d.getFullYear(), d.getMonth(), 1);
        const eDate = new Date(d.getFullYear(), d.getMonth() + 1, 1);
        start = sDate.getTime();
        end = eDate.getTime();
        label = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      } else if (resolution === 'week') {
        const day = (d.getDay() + 6) % 7;
        const sDate = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
        const eDate = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate() + 7);
        start = sDate.getTime();
        end = eDate.getTime();
        label = `${sDate.getMonth() + 1}/${sDate.getDate()}`;
      } else {
        start = d.getTime();
        end = start + 86400000;
        label = `${d.getMonth() + 1}/${d.getDate()}`;
      }

      const b = bucketMap.get(start) ?? { start, end, label, matches: [] };
      b.matches.push(m);
      bucketMap.set(start, b);
    }

    for (const bucket of Array.from(bucketMap.values()).sort((a, b) => a.start - b.start)) {
      const agg = aggregateExtendedStats(bucket.matches, context);
      let val: number | null = null;

      if (metric === 'avg') val = agg.totalDarts > 0 ? agg.threeDartAvg : null;
      else if (metric === 'f9') val = agg.firstNineAvg;
      else if (metric === 'co') val = agg.doublesAttempts > 0 ? agg.checkoutRate : null;
      else if (metric === 'dpl') val = agg.averageWinningDarts;
      else if (metric === 't80') val = agg.matchesCount > 0 ? agg.oneEightiesCount / agg.matchesCount : null;
      else if (metric === 'legwin') val = agg.totalLegs > 0 ? agg.legWinRate : null;

      if (val !== null) {
        rawPoints.push({
          id: `b_${bucket.start}`,
          label: bucket.label,
          matchesInBucket: bucket.matches.length,
          value: Number(val.toFixed(2)),
          weight: agg.totalDarts || agg.matchesCount * 30,
          startTimestamp: bucket.start,
          endTimestamp: bucket.end,
        });
      }
    }
  }

  // Calculate 5-period moving average & series bounds
  const points: TrendPoint[] = rawPoints.map((pt, idx) => {
    const startIdx = Math.max(0, idx - 4);
    let weightedSum = 0;
    let weightTotal = 0;
    for (let j = startIdx; j <= idx; j++) {
      weightedSum += rawPoints[j].value * rawPoints[j].weight;
      weightTotal += rawPoints[j].weight;
    }
    return {
      id: pt.id,
      label: pt.label,
      opponentName: pt.opponentName,
      scoreDisplay: pt.scoreDisplay,
      isWinner: pt.isWinner,
      matchesInBucket: pt.matchesInBucket,
      value: pt.value,
      movingAvg: weightTotal > 0 ? Number((weightedSum / weightTotal).toFixed(2)) : null,
      sampleCount: pt.weight,
      startTimestamp: pt.startTimestamp,
      endTimestamp: pt.endTimestamp,
      matchId: pt.matchId,
    };
  });

  if (points.length === 0) {
    return { points: [], overallAvg: null, minVal: 0, maxVal: 100 };
  }

  let totalSum = 0;
  let totalWeight = 0;
  let minVal = Infinity;
  let maxVal = -Infinity;

  for (let i = 0; i < rawPoints.length; i++) {
    const val = rawPoints[i].value;
    const ma = points[i].movingAvg;
    totalSum += val * rawPoints[i].weight;
    totalWeight += rawPoints[i].weight;
    if (val < minVal) minVal = val;
    if (val > maxVal) maxVal = val;
    if (ma !== null) {
      if (ma < minVal) minVal = ma;
      if (ma > maxVal) maxVal = ma;
    }
  }

  const overallAvg = totalWeight > 0 ? Number((totalSum / totalWeight).toFixed(2)) : null;

  // Pad chart Y-bounds by 10% for breathing room
  const span = Math.max(5, maxVal - minVal);
  const paddedMin = Math.max(0, Math.floor(minVal - span * 0.15));
  const paddedMax = Math.ceil(maxVal + span * 0.15);

  return {
    points,
    overallAvg,
    minVal: paddedMin,
    maxVal: paddedMax,
  };
}

/**
 * Combines Dartify tournament career stats with synced Nakka match history (or persisted Nakka snapshot
 * while online history is loading/unavailable) so Hero Card metrics stay accurate across profiles.
 */
export function combineHeroCareerStats(
  dartifyStats: PlayerCareerStats,
  dartifyMatches: PlayerMatchRecord[],
  nakkaMatches: ExtendedMatchRecord[],
  nakkaStats?: NakkaProfileSnapshot | null
): PlayerCareerStats {
  if (nakkaMatches.length === 0) {
    if (dartifyMatches.length === 0 && nakkaStats) {
      return {
        ...dartifyStats,
        overallThreeDartAvg:
          nakkaStats.threeDartAvg > 0
            ? Number(nakkaStats.threeDartAvg.toFixed(2))
            : dartifyStats.overallThreeDartAvg,
        total180s: nakkaStats.oneEighties ?? dartifyStats.total180s,
        total140Plus: nakkaStats.oneForties ?? dartifyStats.total140Plus,
        total100Plus: nakkaStats.oneHundreds ?? dartifyStats.total100Plus,
        highestCheckout: nakkaStats.highestFinish ?? dartifyStats.highestCheckout,
        totalLegsWon: nakkaStats.totalLegsWon ?? dartifyStats.totalLegsWon,
      };
    }
    return dartifyStats;
  }

  const dartifyExtended = dartifyMatches.map((m) => convertDartifyMatchToExtended(m));
  const combined = aggregateExtendedStats([...dartifyExtended, ...nakkaMatches], 'all');

  return {
    ...dartifyStats,
    totalMatches: combined.matchesCount,
    matchesWon: combined.wins,
    matchesLost: combined.losses,
    matchWinRate: combined.matchWinRate,
    totalLegsWon: combined.legsWon,
    totalLegsLost: combined.legsLost,
    legWinRate: combined.legWinRate,
    overallThreeDartAvg: combined.threeDartAvg,
    total180s: combined.oneEightiesCount,
    total140Plus: combined.oneFortiesCount,
    total100Plus: combined.oneHundredsCount,
    highestCheckout: combined.highestFinish,
    doublePercentage: combined.checkoutRate,
  };
}

/**
 * Summarizes an inclusive index slice [startIdx, endIdx] of trend points into weighted
 * averages, extrema, match count, and half-open [startTimestamp, endTimestamp) bounds.
 */
export function summarizeTrendRange(
  points: TrendPoint[],
  startIdx: number,
  endIdx: number
): TrendRangeSummary | null {
  if (points.length === 0) return null;

  const lo = Math.max(0, Math.min(startIdx, endIdx));
  const hi = Math.min(points.length - 1, Math.max(startIdx, endIdx));
  if (lo > hi) return null;

  const slice = points.slice(lo, hi + 1);
  if (slice.length === 0) return null;

  let weightedSum = 0;
  let weightTotal = 0;
  let unweightedSum = 0;
  let min = Infinity;
  let max = -Infinity;
  let startTimestamp = Infinity;
  let endTimestamp = -Infinity;
  let bucketMatches = 0;
  const distinctMatchIds = new Set<string>();
  let unbucketedPointsWithoutMatchId = 0;

  for (const pt of slice) {
    const w = Math.max(0, pt.sampleCount);
    weightedSum += pt.value * w;
    weightTotal += w;
    unweightedSum += pt.value;

    if (pt.value < min) min = pt.value;
    if (pt.value > max) max = pt.value;
    if (pt.startTimestamp < startTimestamp) startTimestamp = pt.startTimestamp;
    if (pt.endTimestamp > endTimestamp) endTimestamp = pt.endTimestamp;

    if (pt.matchesInBucket !== undefined) {
      bucketMatches += pt.matchesInBucket;
    } else if (pt.matchId) {
      distinctMatchIds.add(pt.matchId);
    } else {
      unbucketedPointsWithoutMatchId += 1;
    }
  }

  const avg =
    weightTotal > 0
      ? Number((weightedSum / weightTotal).toFixed(2))
      : Number((unweightedSum / slice.length).toFixed(2));

  const startLabel = slice[0].label;
  const endLabel = slice[slice.length - 1].label;

  return {
    startIdx: lo,
    endIdx: hi,
    pointCount: slice.length,
    matchCount: bucketMatches + distinctMatchIds.size + unbucketedPointsWithoutMatchId,
    avg,
    min: Number(min.toFixed(2)),
    max: Number(max.toFixed(2)),
    startTimestamp,
    endTimestamp,
    startLabel,
    endLabel,
    rangeLabel: startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`,
  };
}

/**
 * Resolves a half-open [start, end) timestamp range back to matching point indices on the chart.
 */
export function resolveTrendRangeIndices(
  points: TrendPoint[],
  start: number,
  end: number
): { startIdx: number; endIdx: number } | null {
  if (points.length === 0 || end <= start) return null;

  let firstIdx = -1;
  let lastIdx = -1;
  for (let i = 0; i < points.length; i++) {
    const ts = points[i].startTimestamp;
    if (ts >= start && ts < end) {
      if (firstIdx === -1) firstIdx = i;
      lastIdx = i;
    }
  }

  if (firstIdx === -1 || lastIdx === -1) return null;
  return { startIdx: firstIdx, endIdx: lastIdx };
}

// Pure TypeScript domain logic for live match calculations & player statistics.
// ZERO imports from React, Next.js, or Supabase.

import { getPossibleCheckoutDarts } from '@/domain/tournament/checkouts';

export interface RawOrDomainThrow {
  id?: string;
  playerId?: string | null;
  player_id?: string | null;
  pointsScored?: number | null;
  points_scored?: number | null;
  scoreAfter?: number | null;
  score_after?: number | null;
  scoreBefore?: number | null;
  score_before?: number | null;
  isBust?: boolean | null;
  is_bust?: boolean | null;
  legNumber?: number | null;
  leg_number?: number | null;
  roundNumber?: number | null;
  round_number?: number | null;
  throwerSlot?: number | null;
  thrower_slot?: number | null;
  dartsAtDouble?: number | null;
  darts_at_double?: number | null;
  dartsThrown?: number | null;
  darts_thrown?: number | null;
}

/**
 * Resolves exact darts thrown in a single visit (1-3 on winning checkouts, 3 otherwise).
 * Uses `dartsThrown` / `darts_thrown` when recorded (e.g. Nakka -1/-2/-3 or Dartify checkout picker),
 * falling back to `dartsAtDouble` on checkout turns when valid for the remaining score, or 3 by default.
 */
export function resolveVisitDarts(th: RawOrDomainThrow): number {
  const explicit = th.dartsThrown ?? th.darts_thrown;
  if (explicit === 1 || explicit === 2 || explicit === 3) {
    return explicit;
  }

  const scoreAfter = th.scoreAfter ?? th.score_after;
  const isBust = Boolean(th.isBust ?? th.is_bust ?? false);
  if (scoreAfter === 0 && !isBust) {
    const dad = th.dartsAtDouble ?? th.darts_at_double;
    if (dad === 1 || dad === 2 || dad === 3) {
      const scoreBefore = th.scoreBefore ?? th.score_before;
      if (scoreBefore == null || getPossibleCheckoutDarts(scoreBefore).includes(dad)) {
        return dad;
      }
    }
  }

  return 3;
}

function isDirectSingleDartFinish(score: number): boolean {
  return score === 50 || (score > 0 && score <= 40 && score % 2 === 0);
}

/**
 * Resolves or estimates darts thrown at a double for a single visit.
 * Uses explicit `dartsAtDouble` when recorded; otherwise estimates from
 * `scoreBefore`, `scoreAfter`, `pointsScored`, and explicit `dartsThrown`.
 */
export function estimateVisitDoubleAttempts(input: {
  scoreBefore: number | null;
  scoreAfter: number | null;
  pointsScored: number;
  isBust: boolean;
  dartsAtDouble: number | null;
  explicitDartsThrown?: number | null;
}): number {
  const { scoreBefore, scoreAfter, pointsScored, isBust, dartsAtDouble, explicitDartsThrown } = input;

  if (dartsAtDouble != null) {
    if (scoreAfter === 0 && !isBust) {
      return dartsAtDouble > 0 ? dartsAtDouble : 1;
    }
    return Math.max(0, dartsAtDouble);
  }

  if (scoreAfter === 0 && !isBust) {
    if (
      scoreBefore != null &&
      isDirectSingleDartFinish(scoreBefore) &&
      (explicitDartsThrown === 2 || explicitDartsThrown === 3)
    ) {
      return explicitDartsThrown;
    }
    return 1;
  }

  if (scoreBefore == null || scoreBefore > 50 || scoreBefore < 2) {
    return 0;
  }

  if (isDirectSingleDartFinish(scoreBefore)) {
    if (pointsScored === 0 || isBust) {
      return 3;
    }
    if (scoreAfter != null && scoreAfter > 0 && scoreAfter % 2 === 0) {
      return 2;
    }
    return 1;
  }

  return 1;
}

export interface HighCheckoutDetail {
  finish: number;
  legNumber: number;
}

export interface PlayerLiveStats {
  threeDartAvg: number;
  dartsThrown: number;
  currentLegDarts: number;
  currentLegAvg: number;
  tons: number; // 100 - 139
  highTons: number; // 140 - 179
  maxes: number; // 180
  highestCheckout: number;
  highFinishes: number[]; // checkouts >= 100
  highCheckoutDetails: HighCheckoutDetail[];
  firstNineAvg: number | null;
  allCheckouts: number[];
  legAverages: Record<number, number>;
  bestLegDarts: number | null;
  doublesHit: number;
  doublesAttempts: number;
  doublePercentage: number | null; // e.g. 33.3 (%)
}

export const EMPTY_PLAYER_STATS: PlayerLiveStats = {
  threeDartAvg: 0,
  dartsThrown: 0,
  currentLegDarts: 0,
  currentLegAvg: 0,
  tons: 0,
  highTons: 0,
  maxes: 0,
  highestCheckout: 0,
  highFinishes: [],
  highCheckoutDetails: [],
  firstNineAvg: null,
  allCheckouts: [],
  legAverages: {},
  bestLegDarts: null,
  doublesHit: 0,
  doublesAttempts: 0,
  doublePercentage: null,
};

/**
 * Normalizes a throw entry from either domain Throw or database ThrowRow.
 */
function normalizeThrow(th: RawOrDomainThrow) {
  const explicitDartsThrown = th.dartsThrown ?? th.darts_thrown ?? null;
  return {
    playerId: th.playerId ?? th.player_id ?? '',
    pointsScored: th.pointsScored ?? th.points_scored ?? 0,
    scoreAfter: th.scoreAfter ?? th.score_after ?? 0,
    scoreBefore: th.scoreBefore ?? th.score_before ?? null,
    isBust: Boolean(th.isBust ?? th.is_bust ?? false),
    legNumber: th.legNumber ?? th.leg_number ?? 1,
    roundNumber: th.roundNumber ?? th.round_number ?? 1,
    throwerSlot: th.throwerSlot ?? th.thrower_slot ?? null,
    dartsAtDouble: th.dartsAtDouble ?? th.darts_at_double ?? null,
    explicitDartsThrown:
      explicitDartsThrown === 1 || explicitDartsThrown === 2 || explicitDartsThrown === 3
        ? explicitDartsThrown
        : null,
    dartsThrown: resolveVisitDarts(th),
  };
}

/**
 * Calculates live match and leg statistics for a specific player (or doubles member) based on recorded throws.
 */
export function calculatePlayerLiveStats(
  playerId: string | null | undefined,
  throws: RawOrDomainThrow[],
  currentLegNumber: number = 1,
  throwerSlot?: number | null
): PlayerLiveStats {
  if (!playerId || !throws || throws.length === 0) {
    return { ...EMPTY_PLAYER_STATS };
  }

  const normalized = throws.map(normalizeThrow);
  const playerThrows = normalized.filter(
    (t) => t.playerId === playerId && (throwerSlot == null || t.throwerSlot === throwerSlot)
  );

  if (playerThrows.length === 0) {
    return { ...EMPTY_PLAYER_STATS };
  }

  let totalPoints = 0;
  let tons = 0;
  let highTons = 0;
  let maxes = 0;
  let highestCheckout = 0;
  let doublesHit = 0;
  let doublesAttempts = 0;
  const highFinishes: number[] = [];
  const highCheckoutDetails: HighCheckoutDetail[] = [];
  const allCheckouts: number[] = [];

  // Track points, visits, and darts per leg to compute leg averages & best leg
  const legPoints: Record<number, number> = {};
  const legDarts: Record<number, number> = {};
  const legsWon: number[] = [];
  let totalDarts = 0;

  for (const th of playerThrows) {
    const pts = th.pointsScored;
    totalPoints += pts;

    // Milestones
    if (pts === 180) {
      maxes++;
    } else if (pts >= 140) {
      highTons++;
    } else if (pts >= 100) {
      tons++;
    }

    // Checkout & double attempts detection
    doublesAttempts += estimateVisitDoubleAttempts({
      scoreBefore: th.scoreBefore,
      scoreAfter: th.scoreAfter,
      pointsScored: pts,
      isBust: th.isBust,
      dartsAtDouble: th.dartsAtDouble,
      explicitDartsThrown: th.explicitDartsThrown,
    });
    if (th.scoreAfter === 0 && !th.isBust) {
      doublesHit++;
      if (pts > highestCheckout) {
        highestCheckout = pts;
      }
      allCheckouts.push(pts);
      if (pts >= 100) {
        highFinishes.push(pts);
        highCheckoutDetails.push({ finish: pts, legNumber: th.legNumber });
      }
      legsWon.push(th.legNumber);
    }

    legPoints[th.legNumber] = (legPoints[th.legNumber] || 0) + pts;
    legDarts[th.legNumber] = (legDarts[th.legNumber] || 0) + th.dartsThrown;
    totalDarts += th.dartsThrown;
  }

  // Sort high finishes descending
  highFinishes.sort((a, b) => b - a);
  highCheckoutDetails.sort((a, b) => b.finish - a.finish);

  // First 9 average (visits with roundNumber <= 3 across all legs)
  const firstNineThrows = playerThrows.filter((t) => t.roundNumber <= 3);
  const firstNinePoints = firstNineThrows.reduce((sum, t) => sum + t.pointsScored, 0);
  const firstNineDarts = firstNineThrows.reduce((sum, t) => sum + t.dartsThrown, 0);
  const firstNineAvg =
    firstNineDarts > 0
      ? Math.round(((firstNinePoints / firstNineDarts) * 3) * 10) / 10
      : null;

  // Calculate double percentage
  const doublePercentage =
    doublesAttempts > 0
      ? Math.round((doublesHit / doublesAttempts) * 1000) / 10
      : null;

  // Calculate leg averages
  const legAverages: Record<number, number> = {};
  for (const legStr of Object.keys(legDarts)) {
    const legNum = Number(legStr);
    const darts = legDarts[legNum] || 0;
    const pts = legPoints[legNum] || 0;
    legAverages[legNum] = darts > 0 ? Math.round(((pts / darts) * 3) * 10) / 10 : 0;
  }

  const dartsThrown = totalDarts;
  const threeDartAvg =
    dartsThrown > 0
      ? Math.round(((totalPoints / dartsThrown) * 3) * 10) / 10
      : 0;

  // Current leg stats
  const currentLegThrows = playerThrows.filter(
    (t) => t.legNumber === currentLegNumber
  );
  const currentLegDarts = currentLegThrows.reduce((sum, t) => sum + t.dartsThrown, 0);
  const currentLegPoints = currentLegThrows.reduce(
    (sum, t) => sum + t.pointsScored,
    0
  );
  const currentLegAvg =
    currentLegDarts > 0
      ? Math.round(((currentLegPoints / currentLegDarts) * 3) * 10) / 10
      : 0;

  // Best leg (fewest darts thrown to win a leg)
  let bestLegDarts: number | null = null;
  for (const wonLeg of legsWon) {
    const darts = legDarts[wonLeg] || 0;
    if (darts > 0) {
      if (bestLegDarts === null || darts < bestLegDarts) {
        bestLegDarts = darts;
      }
    }
  }

  return {
    threeDartAvg,
    dartsThrown,
    currentLegDarts,
    currentLegAvg,
    tons,
    highTons,
    maxes,
    highestCheckout,
    highFinishes,
    highCheckoutDetails,
    firstNineAvg,
    allCheckouts,
    legAverages,
    bestLegDarts,
    doublesHit,
    doublesAttempts,
    doublePercentage,
  };
}

export interface MatchLiveStats {
  player1: PlayerLiveStats;
  player2: PlayerLiveStats;
  player1A?: PlayerLiveStats;
  player1B?: PlayerLiveStats;
  player2A?: PlayerLiveStats;
  player2B?: PlayerLiveStats;
}

/**
 * Calculates live stats for both players (and individual doubles teammates) in a match.
 */
export function calculateMatchLiveStats(
  player1Id: string | null | undefined,
  player2Id: string | null | undefined,
  throws: RawOrDomainThrow[] | null | undefined,
  currentLegNumber: number = 1
): MatchLiveStats {
  const safeThrows = Array.isArray(throws) ? throws : [];
  const hasDoublesThrows = safeThrows.some((t) => (t.throwerSlot ?? t.thrower_slot) != null);

  let p1Stats = calculatePlayerLiveStats(player1Id, safeThrows, currentLegNumber);
  let p2Stats = calculatePlayerLiveStats(player2Id, safeThrows, currentLegNumber);

  // Fallback: If no throws matched by playerId but throws exist, attribute by slot or 'p1'/'p2'
  if (p1Stats.dartsThrown === 0 && p2Stats.dartsThrown === 0 && safeThrows.length > 0) {
    const fallbackThrows = safeThrows.map((t) => {
      const slot = t.throwerSlot ?? t.thrower_slot;
      const pid = t.playerId ?? t.player_id;
      if (slot === 1 || pid === 'p1') {
        return { ...t, playerId: player1Id || 'p1', player_id: player1Id || 'p1' };
      }
      if (slot === 2 || pid === 'p2') {
        return { ...t, playerId: player2Id || 'p2', player_id: player2Id || 'p2' };
      }
      return t;
    });
    p1Stats = calculatePlayerLiveStats(player1Id || 'p1', fallbackThrows, currentLegNumber);
    p2Stats = calculatePlayerLiveStats(player2Id || 'p2', fallbackThrows, currentLegNumber);
  }

  return {
    player1: p1Stats,
    player2: p2Stats,
    ...(hasDoublesThrows
      ? {
          player1A: calculatePlayerLiveStats(player1Id, safeThrows, currentLegNumber, 1),
          player1B: calculatePlayerLiveStats(player1Id, safeThrows, currentLegNumber, 2),
          player2A: calculatePlayerLiveStats(player2Id, safeThrows, currentLegNumber, 1),
          player2B: calculatePlayerLiveStats(player2Id, safeThrows, currentLegNumber, 2),
        }
      : {}),
  };
}

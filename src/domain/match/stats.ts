// Pure TypeScript domain logic for live match calculations & player statistics.
// ZERO imports from React, Next.js, or Supabase.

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
  throwerSlot?: number | null;
  thrower_slot?: number | null;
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
  allCheckouts: number[];
  legAverages: Record<number, number>;
  bestLegDarts: number | null;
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
  allCheckouts: [],
  legAverages: {},
  bestLegDarts: null,
};

/**
 * Normalizes a throw entry from either domain Throw or database ThrowRow.
 */
function normalizeThrow(th: RawOrDomainThrow) {
  return {
    playerId: th.playerId ?? th.player_id ?? '',
    pointsScored: th.pointsScored ?? th.points_scored ?? 0,
    scoreAfter: th.scoreAfter ?? th.score_after ?? 0,
    isBust: Boolean(th.isBust ?? th.is_bust ?? false),
    legNumber: th.legNumber ?? th.leg_number ?? 1,
    throwerSlot: th.throwerSlot ?? th.thrower_slot ?? null,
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
  const highFinishes: number[] = [];
  const allCheckouts: number[] = [];

  // Track points and visits per leg to compute leg averages & best leg
  const legPoints: Record<number, number> = {};
  const legThrowsCount: Record<number, number> = {};
  const legsWon: number[] = [];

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

    // Checkout detection: leg finished with scoreAfter 0 and not busted
    if (th.scoreAfter === 0 && !th.isBust) {
      if (pts > highestCheckout) {
        highestCheckout = pts;
      }
      allCheckouts.push(pts);
      if (pts >= 100) {
        highFinishes.push(pts);
      }
      legsWon.push(th.legNumber);
    }

    legPoints[th.legNumber] = (legPoints[th.legNumber] || 0) + pts;
    legThrowsCount[th.legNumber] = (legThrowsCount[th.legNumber] || 0) + 1;
  }

  // Sort high finishes descending
  highFinishes.sort((a, b) => b - a);

  // Calculate leg averages
  const legAverages: Record<number, number> = {};
  for (const legStr of Object.keys(legThrowsCount)) {
    const legNum = Number(legStr);
    const visits = legThrowsCount[legNum] || 0;
    const pts = legPoints[legNum] || 0;
    legAverages[legNum] = visits > 0 ? Math.round((pts / visits) * 10) / 10 : 0;
  }

  const dartsThrown = playerThrows.length * 3;
  const threeDartAvg =
    playerThrows.length > 0
      ? Math.round((totalPoints / playerThrows.length) * 10) / 10
      : 0;

  // Current leg stats
  const currentLegThrows = playerThrows.filter(
    (t) => t.legNumber === currentLegNumber
  );
  const currentLegDarts = currentLegThrows.length * 3;
  const currentLegPoints = currentLegThrows.reduce(
    (sum, t) => sum + t.pointsScored,
    0
  );
  const currentLegAvg =
    currentLegThrows.length > 0
      ? Math.round((currentLegPoints / currentLegThrows.length) * 10) / 10
      : 0;

  // Best leg (fewest darts thrown to win a leg)
  let bestLegDarts: number | null = null;
  for (const wonLeg of legsWon) {
    const visits = legThrowsCount[wonLeg] || 0;
    if (visits > 0) {
      const darts = visits * 3;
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
    allCheckouts,
    legAverages,
    bestLegDarts,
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

  return {
    player1: calculatePlayerLiveStats(player1Id, safeThrows, currentLegNumber),
    player2: calculatePlayerLiveStats(player2Id, safeThrows, currentLegNumber),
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

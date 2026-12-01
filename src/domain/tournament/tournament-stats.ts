import type { MatchRow, PlayerRow, ThrowRow } from '@/types/rows';
import { estimateVisitDoubleAttempts, resolveVisitDarts, type RawOrDomainThrow } from '@/domain/match/stats';
import type { TournamentPhase } from './phases';
import { getTournamentPodium, type TournamentPodium } from './podium';

export interface PlayerTournamentStats {
  player: PlayerRow;
  rank: number;
  matchesPlayed: number;
  matchesWon: number;
  matchesLost: number;
  winRate: number; // e.g. 75.0 (%)
  legsWon: number;
  legsLost: number;
  legDiff: number;
  average: number | null; // Overall mean 3-dart average
  highestAverage: number | null; // Best match 3-dart average
  doublesHit: number;
  doublesAttempts: number;
  doublePercentage: number | null; // e.g. 38.5 (%) or null
  /** All recorded visits of 100+ points in descending order (e.g. [180, 180, 140, 125, 100]) */
  highThrows: number[];
  /** Breakdown counts of high visits */
  tons: number; // 100 - 139
  highTons: number; // 140 - 170 (and 174, 177 except 171)
  ton71s: number; // 171 (golden maximum: 3x T19)
  maxes: number; // 180
  highestCheckout?: number | null;
  highCheckouts?: number[];
  bestLegDarts?: number | null; // Strictly < 21 darts; null if >= 21
  firstNineAvg?: number | null;
}

export interface TournamentSummaryMetrics {
  /** Tournament-wide 3-dart average */
  threeDartAvg: number | null;
  /** Tournament-wide first-9 average (from throws with round_number <= 3) */
  firstNineAvg: number | null;
  /** Tournament-wide double percentage (total hit / total attempts) */
  doublePercentage: number | null;
  totalDoublesHit: number;
  totalDoublesAttempts: number;
  /** Total maximums (180s) across all tournament throws */
  total180s: number;
  /** Total 171 golden maximums (3x T19) across all tournament throws */
  total171s: number;
  /** Total 140-170 visits (excluding 171 and 180) */
  total140Plus: number;
  /** Total 100-139 visits */
  total100Plus: number;
  /** Total visits of 100+ points */
  totalHighVisits: number;
  /** Highest checkout finish value in the tournament */
  highestCheckout: number | null;
  /** Player who achieved the highest checkout */
  highestCheckoutPlayer: PlayerRow | null;
  /** Lowest dart count for a single won leg */
  bestLegDarts: number | null;
  /** Player who achieved the best leg */
  bestLegPlayer: PlayerRow | null;
  /** Tournament leader / champion */
  leader: PlayerTournamentStats | null;
  /** Player with the highest overall individual 3-dart average */
  bestAvgPlayer: PlayerTournamentStats | null;
  /** Highest individual 3-dart average */
  highestAvg: number | null;
  /** Player with the best individual double percentage */
  bestDoublesPlayer: PlayerTournamentStats | null;
  /** Highest individual double percentage */
  highestDoublePct: number | null;
  /** Total completed matches */
  totalCompletedMatches: number;
}

export interface TournamentCompletedSummary {
  podium: TournamentPodium;
  winnerStats: PlayerTournamentStats | null;
  allPlayerStats: PlayerTournamentStats[];
  summaryMetrics: TournamentSummaryMetrics;
}

/**
 * Computes comprehensive tournament player statistics and standings leaderboard
 * for finished tournaments.
 */
export function computeTournamentPlayerStats(
  matches: MatchRow[],
  players: PlayerRow[],
  phases: TournamentPhase[] = [],
  throws: ThrowRow[] = []
): TournamentCompletedSummary {
  const podium = getTournamentPodium(matches, players, phases);

  if (players.length === 0) {
    return {
      podium,
      winnerStats: null,
      allPlayerStats: [],
      summaryMetrics: computeTournamentSummaryMetrics([], matches, throws),
    };
  }

  // Pre-index podium player IDs
  const championId = podium.champion?.player.id ?? null;
  const runnerUpId = podium.runnerUp?.player.id ?? null;
  const thirdAId = podium.thirdA?.player.id ?? null;
  const thirdBId = podium.thirdB?.player.id ?? null;
  const hasPlayoff = Boolean(podium.hasPlayoff || (podium.thirdB && podium.thirdB.rank === 4));

  // Build raw stats for each player
  const rawStatsList = players.map((player) => {
    let matchesPlayed = 0;
    let matchesWon = 0;
    let legsWon = 0;
    let legsLost = 0;
    const matchAverages: number[] = [];

    for (const m of matches) {
      const isP1 = m.player1_id === player.id;
      const isP2 = m.player2_id === player.id;

      if (!isP1 && !isP2) continue;

      const isFinished = m.status === 'completed' || m.status === 'walkover' || Boolean(m.winner_id);
      if (!isFinished) continue;

      matchesPlayed += 1;
      if (m.winner_id === player.id) {
        matchesWon += 1;
      }

      if (isP1) {
        legsWon += m.player1_legs_won ?? 0;
        legsLost += m.player2_legs_won ?? 0;
        const avg = m.player1_average != null ? Number(m.player1_average) : null;
        if (avg != null && !isNaN(avg) && avg > 0) {
          matchAverages.push(avg);
        }
      } else {
        legsWon += m.player2_legs_won ?? 0;
        legsLost += m.player1_legs_won ?? 0;
        const avg = m.player2_average != null ? Number(m.player2_average) : null;
        if (avg != null && !isNaN(avg) && avg > 0) {
          matchAverages.push(avg);
        }
      }
    }

    // High throws calculation from throws (points_scored >= 100, not bust)
    const playerThrows = throws.filter((th) => th.player_id === player.id);
    const highThrows: number[] = [];
    const highCheckouts: number[] = [];
    let highestCheckout: number | null = null;
    let tons = 0;
    let highTons = 0;
    let ton71s = 0;
    let maxes = 0;
    let doublesHit = 0;
    let doublesAttempts = 0;

    // Track won leg dart counts to determine best leg darts accurately (1-3 on checkout, 3 otherwise)
    const legDartsWon: Record<string, number> = {};

    for (const th of playerThrows) {
      const isBust = Boolean(th.is_bust);
      const pts = Number(th.points_scored ?? 0);
      const scoreAfter = th.score_after != null ? Number(th.score_after) : null;
      const scoreBefore = th.score_before != null ? Number(th.score_before) : null;
      const dartsAtDouble =
        th.darts_at_double != null && !isNaN(Number(th.darts_at_double))
          ? Number(th.darts_at_double)
          : null;
      const matchLegKey = `${th.match_id}_${th.leg_number ?? 1}`;

      // Checkout attempt & hit detection
      const explicitDartsThrown =
        th.darts_thrown === 1 || th.darts_thrown === 2 || th.darts_thrown === 3
          ? th.darts_thrown
          : null;
      doublesAttempts += estimateVisitDoubleAttempts({
        scoreBefore,
        scoreAfter,
        pointsScored: pts,
        isBust,
        dartsAtDouble,
        explicitDartsThrown,
      });

      if (scoreAfter === 0 && !isBust) {
        doublesHit += 1;
        if (highestCheckout === null || pts > highestCheckout) {
          highestCheckout = pts;
        }
        if (pts >= 100) {
          highCheckouts.push(pts);
        }
        // Count total darts and points in this leg for this player
        const legThrows = playerThrows.filter(
          (t) => t.match_id === th.match_id && (t.leg_number ?? 1) === (th.leg_number ?? 1)
        );
        const playerLegVisits = legThrows.length;
        const totalPointsInLeg = legThrows.reduce((sum, t) => sum + Number(t.points_scored ?? 0), 0);
        // Only count complete legs: >= 2 visits (covers 6-dart 301 & 9+ dart 501)
        // and total points scored must reach at least 301 points to exclude partial fragments.
        // Notable fastest leg rule: only record if strictly below 21 darts (< 21).
        if (playerLegVisits >= 2 && totalPointsInLeg >= 301) {
          const totalLegDarts = legThrows.reduce((sum, t) => sum + resolveVisitDarts(t), 0);
          if (totalLegDarts < 21) {
            legDartsWon[matchLegKey] = totalLegDarts;
          }
        }
      }

      if (!isBust && pts >= 100) {
        highThrows.push(pts);
        if (pts === 180) {
          maxes += 1;
        } else if (pts === 171) {
          ton71s += 1;
        } else if (pts >= 140) {
          highTons += 1;
        } else {
          tons += 1;
        }
      }
    }
    highThrows.sort((a, b) => b - a);
    highCheckouts.sort((a, b) => b - a);

    let bestLegDarts: number | null = null;
    for (const darts of Object.values(legDartsWon)) {
      if (darts > 0 && darts < 21 && (bestLegDarts === null || darts < bestLegDarts)) {
        bestLegDarts = darts;
      }
    }

    const doublePercentage =
      doublesAttempts > 0
        ? Number(((doublesHit / doublesAttempts) * 100).toFixed(1))
        : null;

    const matchesLost = Math.max(0, matchesPlayed - matchesWon);
    const winRate = matchesPlayed > 0 ? Number(((matchesWon / matchesPlayed) * 100).toFixed(1)) : 0;
    const legDiff = legsWon - legsLost;
    const average =
      matchAverages.length > 0
        ? Number((matchAverages.reduce((sum, v) => sum + v, 0) / matchAverages.length).toFixed(1))
        : null;
    const highestAverage =
      matchAverages.length > 0 ? Number(Math.max(...matchAverages).toFixed(1)) : null;

    let playerF9Points = 0;
    let playerF9Darts = 0;
    for (const th of playerThrows) {
      const raw = th as RawOrDomainThrow;
      const roundNum = raw.round_number ?? raw.roundNumber ?? null;
      if (roundNum != null && roundNum >= 1 && roundNum <= 3) {
        const isBust = Boolean(raw.is_bust ?? raw.isBust);
        playerF9Points += isBust ? 0 : Number(raw.points_scored ?? raw.pointsScored ?? 0);
        playerF9Darts += resolveVisitDarts(raw);
      }
    }
    const firstNineAvg =
      playerF9Darts > 0
        ? Number(((playerF9Points / playerF9Darts) * 3).toFixed(1))
        : null;

    return {
      player,
      matchesPlayed,
      matchesWon,
      matchesLost,
      winRate,
      legsWon,
      legsLost,
      legDiff,
      average,
      highestAverage,
      doublesHit,
      doublesAttempts,
      doublePercentage,
      highThrows,
      tons,
      highTons,
      ton71s,
      maxes,
      highestCheckout,
      highCheckouts,
      bestLegDarts,
      firstNineAvg,
    };
  });

  // Sort players: podium first, then by match wins, win rate, leg difference, average
  const sorted = [...rawStatsList].sort((a, b) => {
    // 1. Champion
    if (championId && a.player.id === championId) return -1;
    if (championId && b.player.id === championId) return 1;

    // 2. Runner-Up
    if (runnerUpId && a.player.id === runnerUpId) return -1;
    if (runnerUpId && b.player.id === runnerUpId) return 1;

    // 3. 3rd Places / 4th Place
    if (hasPlayoff) {
      if (thirdAId && a.player.id === thirdAId) return -1;
      if (thirdAId && b.player.id === thirdAId) return 1;
      if (thirdBId && a.player.id === thirdBId) return -1;
      if (thirdBId && b.player.id === thirdBId) return 1;
    } else {
      const aIsThird = a.player.id === thirdAId || a.player.id === thirdBId;
      const bIsThird = b.player.id === thirdAId || b.player.id === thirdBId;
      if (aIsThird && !bIsThird) return -1;
      if (!aIsThird && bIsThird) return 1;
    }

    // 4. Matches won DESC
    if (b.matchesWon !== a.matchesWon) {
      return b.matchesWon - a.matchesWon;
    }

    // 5. Win Rate DESC
    if (b.winRate !== a.winRate) {
      return b.winRate - a.winRate;
    }

    // 6. Leg Diff DESC
    if (b.legDiff !== a.legDiff) {
      return b.legDiff - a.legDiff;
    }

    // 7. Legs Won DESC
    if (b.legsWon !== a.legsWon) {
      return b.legsWon - a.legsWon;
    }

    // 8. 3-Dart Average DESC
    const avgA = a.average ?? 0;
    const avgB = b.average ?? 0;
    if (avgB !== avgA) {
      return avgB - avgA;
    }

    // 9. Nickname fallback
    return (a.player.nickname || '').localeCompare(b.player.nickname || '');
  });

  // Assign ranks
  const allPlayerStats: PlayerTournamentStats[] = sorted.map((st, idx) => {
    let rank = idx + 1;
    if (championId && st.player.id === championId) {
      rank = 1;
    } else if (runnerUpId && st.player.id === runnerUpId) {
      rank = 2;
    } else if (hasPlayoff) {
      if (thirdAId && st.player.id === thirdAId) {
        rank = 3;
      } else if (thirdBId && st.player.id === thirdBId) {
        rank = 4;
      }
    } else if (st.player.id === thirdAId || st.player.id === thirdBId) {
      rank = 3;
    }
    return {
      ...st,
      rank,
    };
  });

  const winnerStats = championId
    ? allPlayerStats.find((st) => st.player.id === championId) ?? allPlayerStats[0] ?? null
    : allPlayerStats[0] ?? null;

  const summaryMetrics = computeTournamentSummaryMetrics(allPlayerStats, matches, throws);

  return {
    podium,
    winnerStats,
    allPlayerStats,
    summaryMetrics,
  };
}

/**
 * Pure calculation of aggregate tournament summary metrics matching the player profile:
 * - Tournament-wide 3-dart average
 * - First-9 average (from throws)
 * - Tournament 180s, 140+, 100+ counts
 * - Highest checkout with player info
 * - Best leg with player info
 * - Leader / champion
 * - Double percentage
 *
 * Robust against empty or missing throws by falling back cleanly to match & player records.
 */
export function computeTournamentSummaryMetrics(
  allPlayerStats: PlayerTournamentStats[],
  matches: MatchRow[] = [],
  throws: ThrowRow[] = []
): TournamentSummaryMetrics {
  let totalThrowsPoints = 0;
  let totalThrowsDarts = 0;
  let totalF9Points = 0;
  let totalF9Darts = 0;
  let throws180s = 0;
  let throws171s = 0;
  let throws140s = 0;
  let throws100s = 0;

  for (const th of throws) {
    const raw = th as RawOrDomainThrow;
    const isBust = Boolean(raw.is_bust ?? raw.isBust);
    const pts = isBust ? 0 : Number(raw.points_scored ?? raw.pointsScored ?? 0);
    const rawPts = Number(raw.points_scored ?? raw.pointsScored ?? 0);
    const darts = resolveVisitDarts(raw);

    totalThrowsPoints += pts;
    totalThrowsDarts += darts;

    const roundNum = raw.round_number ?? raw.roundNumber ?? null;
    if (roundNum != null && roundNum >= 1 && roundNum <= 3) {
      totalF9Points += pts;
      totalF9Darts += darts;
    }

    if (!isBust) {
      if (rawPts === 180) {
        throws180s += 1;
      } else if (rawPts === 171) {
        throws171s += 1;
      } else if (rawPts >= 140) {
        throws140s += 1;
      } else if (rawPts >= 100) {
        throws100s += 1;
      }
    }
  }

  // 1. Tournament-wide 3-Dart Average
  const validPlayerAvgs = allPlayerStats
    .map((s) => s.average)
    .filter((v): v is number => v != null && v > 0);

  const threeDartAvg =
    totalThrowsDarts > 0
      ? Number(((totalThrowsPoints / totalThrowsDarts) * 3).toFixed(1))
      : validPlayerAvgs.length > 0
      ? Number((validPlayerAvgs.reduce((sum, v) => sum + v, 0) / validPlayerAvgs.length).toFixed(1))
      : null;

  // 2. First-9 Average (from throws)
  const validPlayerF9s = allPlayerStats
    .map((s) => s.firstNineAvg)
    .filter((v): v is number => v != null && v > 0);

  const firstNineAvg =
    totalF9Darts > 0
      ? Number(((totalF9Points / totalF9Darts) * 3).toFixed(1))
      : validPlayerF9s.length > 0
      ? Number((validPlayerF9s.reduce((sum, v) => sum + v, 0) / validPlayerF9s.length).toFixed(1))
      : null;

  // 3. Tournament 180s / 171s / 140+ / 100+ counts
  const total180s =
    throws.length > 0
      ? throws180s
      : allPlayerStats.reduce((sum, s) => sum + (s.maxes || 0), 0);

  const total171s =
    throws.length > 0
      ? throws171s
      : allPlayerStats.reduce((sum, s) => sum + (s.ton71s || 0), 0);

  const total140Plus =
    throws.length > 0
      ? throws140s
      : allPlayerStats.reduce((sum, s) => sum + (s.highTons || 0), 0);

  const total100Plus =
    throws.length > 0
      ? throws100s
      : allPlayerStats.reduce((sum, s) => sum + (s.tons || 0), 0);

  const totalHighVisits = total180s + total171s + total140Plus + total100Plus;

  // 4. Highest Checkout with player info
  let highestCheckout: number | null = null;
  let highestCheckoutPlayer: PlayerRow | null = null;
  for (const s of allPlayerStats) {
    if (s.highestCheckout != null && s.highestCheckout > 0) {
      if (highestCheckout === null || s.highestCheckout > highestCheckout) {
        highestCheckout = s.highestCheckout;
        highestCheckoutPlayer = s.player;
      }
    }
  }

  // 5. Best Leg with player info (< 21 darts)
  let bestLegDarts: number | null = null;
  let bestLegPlayer: PlayerRow | null = null;
  for (const s of allPlayerStats) {
    if (s.bestLegDarts != null && s.bestLegDarts > 0 && s.bestLegDarts < 21) {
      if (bestLegDarts === null || s.bestLegDarts < bestLegDarts) {
        bestLegDarts = s.bestLegDarts;
        bestLegPlayer = s.player;
      }
    }
  }

  // 6. Leader
  const leader = allPlayerStats.find((s) => s.rank === 1) ?? allPlayerStats[0] ?? null;

  // 7. Double Percentage
  const totalDoublesHit = allPlayerStats.reduce((sum, s) => sum + (s.doublesHit || 0), 0);
  const totalDoublesAttempts = allPlayerStats.reduce((sum, s) => sum + (s.doublesAttempts || 0), 0);
  const doublePercentage =
    totalDoublesAttempts > 0
      ? Number(((totalDoublesHit / totalDoublesAttempts) * 100).toFixed(1))
      : null;

  // 8. Individual best performers
  let bestAvgPlayer: PlayerTournamentStats | null = null;
  let highestAvg: number | null = null;
  let bestDoublesPlayer: PlayerTournamentStats | null = null;
  let highestDoublePct: number | null = null;

  for (const s of allPlayerStats) {
    if (s.average != null && (highestAvg === null || s.average > highestAvg)) {
      highestAvg = s.average;
      bestAvgPlayer = s;
    }
    if (
      s.doublePercentage != null &&
      s.doublesAttempts >= 2 &&
      (highestDoublePct === null || s.doublePercentage > highestDoublePct)
    ) {
      highestDoublePct = s.doublePercentage;
      bestDoublesPlayer = s;
    }
  }

  // 9. Matches completed
  const totalCompletedMatches =
    matches.length > 0
      ? matches.filter((m) => m.status === 'completed' || m.status === 'walkover' || Boolean(m.winner_id)).length
      : allPlayerStats.reduce((sum, s) => sum + s.matchesWon, 0);

  return {
    threeDartAvg,
    firstNineAvg,
    doublePercentage,
    totalDoublesHit,
    totalDoublesAttempts,
    total180s,
    total171s,
    total140Plus,
    total100Plus,
    totalHighVisits,
    highestCheckout,
    highestCheckoutPlayer,
    bestLegDarts,
    bestLegPlayer,
    leader,
    bestAvgPlayer,
    highestAvg,
    bestDoublesPlayer,
    highestDoublePct,
    totalCompletedMatches,
  };
}

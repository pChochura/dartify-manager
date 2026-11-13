import type { MatchRow, PlayerRow, ThrowRow } from '@/types/rows';
import { resolveVisitDarts } from '@/domain/match/stats';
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
  highTons: number; // 140 - 179
  maxes: number; // 180
  highestCheckout?: number | null;
  highCheckouts?: number[];
  bestLegDarts?: number | null;
}

export interface TournamentCompletedSummary {
  podium: TournamentPodium;
  winnerStats: PlayerTournamentStats | null;
  allPlayerStats: PlayerTournamentStats[];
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
      if (scoreAfter === 0 && !isBust) {
        doublesHit += 1;
        if (dartsAtDouble != null && dartsAtDouble > 0) {
          doublesAttempts += dartsAtDouble;
        } else {
          doublesAttempts += 1;
        }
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
        if (playerLegVisits >= 2 && totalPointsInLeg >= 301) {
          const totalLegDarts = legThrows.reduce((sum, t) => sum + resolveVisitDarts(t), 0);
          legDartsWon[matchLegKey] = totalLegDarts;
        }
      } else if (dartsAtDouble != null && dartsAtDouble > 0) {
        doublesAttempts += dartsAtDouble;
      } else if (dartsAtDouble === null && scoreBefore !== null && scoreBefore <= 50) {
        doublesAttempts += 1;
      }

      if (!isBust && pts >= 100) {
        highThrows.push(pts);
        if (pts === 180) {
          maxes += 1;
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
      if (darts > 0 && (bestLegDarts === null || darts < bestLegDarts)) {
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
      maxes,
      highestCheckout,
      highCheckouts,
      bestLegDarts,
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

  return {
    podium,
    winnerStats,
    allPlayerStats,
  };
}

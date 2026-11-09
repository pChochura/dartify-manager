// Pure TypeScript season standings calculation engine for Dartify Leagues.
// Zero imports from React, Next.js, or Supabase.

import type {
  LeagueParticipant,
  LeagueParticipantStanding,
  ParticipantRoundPerformance,
  PointsScheme,
  TournamentRoundInput,
} from './types';
import { DEFAULT_POINTS_SCHEME } from './types';
import { calculateRoundPoints } from './points-engine';
import { applyDropRules } from './drop-rules';

export interface StandingsCalculationOptions {
  bestNRounds?: number | null;
  qualificationCutoff?: number | null;
  pointsScheme?: PointsScheme;
}

/**
 * Calculates complete season standings for a league from round inputs.
 */
export function calculateSeasonStandings(
  participants: LeagueParticipant[],
  rounds: TournamentRoundInput[],
  options: StandingsCalculationOptions = {}
): LeagueParticipantStanding[] {
  const scheme = options.pointsScheme || DEFAULT_POINTS_SCHEME;
  const bestNRounds = options.bestNRounds ?? null;
  const qualificationCutoff = options.qualificationCutoff ?? null;

  // 1. Map of participant performances by participantId
  const participantRoundsMap = new Map<string, ParticipantRoundPerformance[]>();

  for (const participant of participants) {
    participantRoundsMap.set(participant.id, []);
  }

  // 2. Process each round, identifying round-wide maximums (best avg, highest checkout)
  for (const round of rounds) {
    let roundBestAvg = 0;
    let roundHighestCheckout = 0;

    for (const res of round.results) {
      if (res.threeDartAvg && res.threeDartAvg > roundBestAvg) {
        roundBestAvg = res.threeDartAvg;
      }
      if (res.highestCheckout && res.highestCheckout > roundHighestCheckout) {
        roundHighestCheckout = res.highestCheckout;
      }
    }

    for (const res of round.results) {
      const isBestAvg = Boolean(roundBestAvg > 0 && res.threeDartAvg === roundBestAvg);
      const isHighestCheckoutOverall = Boolean(
        roundHighestCheckout > 0 && res.highestCheckout === roundHighestCheckout
      );

      const points = calculateRoundPoints(
        res.placementKey,
        {
          count180: res.count180,
          highestCheckout: res.highestCheckout,
          isBestAvg,
          isHighestCheckoutOverall,
          legsWon: res.legsWon,
          attended: true,
        },
        scheme
      );

      const performance: ParticipantRoundPerformance = {
        roundNumber: round.roundNumber,
        tournamentId: round.tournamentId,
        tournamentName: round.tournamentName,
        tournamentDate: round.tournamentDate ?? null,
        placementKey: res.placementKey,
        placeRank: res.placeRank,
        basePoints: points.basePoints,
        bonusPoints: points.bonusPoints,
        totalPoints: points.totalPoints,
        isDropped: false,
        legsWon: res.legsWon || 0,
        legsLost: res.legsLost || 0,
        threeDartAvg: res.threeDartAvg ?? null,
        highestCheckout: res.highestCheckout ?? null,
        count180: res.count180 ?? 0,
        doublesHit: res.doublesHit,
        doublesAttempts: res.doublesAttempts,
        doublePercentage: res.doublePercentage ?? null,
      };

      const existing = participantRoundsMap.get(res.participantId);
      if (existing) {
        existing.push(performance);
      } else {
        participantRoundsMap.set(res.participantId, [performance]);
      }
    }
  }

  // 3. Aggregate each participant's standing
  const unrankedStandings: LeagueParticipantStanding[] = [];

  for (const participant of participants) {
    const rawRounds = participantRoundsMap.get(participant.id) || [];
    
    // Sort chronological by roundNumber
    rawRounds.sort((a, b) => a.roundNumber - b.roundNumber);

    // Apply Best N Rounds drop rules
    const roundsWithDropFlags = applyDropRules(rawRounds, bestNRounds);

    let grossPoints = 0;
    let effectivePoints = 0;
    let tournamentsWon = 0;
    let podiumsCount = 0;
    let totalLegsWon = 0;
    let totalLegsLost = 0;
    let sumAvg = 0;
    let countAvgRounds = 0;
    let highestCheckout = 0;
    let total180s = 0;
    let totalDoublesHit = 0;
    let totalDoublesAttempts = 0;
    let sumDoublePct = 0;
    let countDoublePctRounds = 0;

    for (const r of roundsWithDropFlags) {
      grossPoints += r.totalPoints;
      if (!r.isDropped) {
        effectivePoints += r.totalPoints;
      }
      if (r.placementKey === 'winner') {
        tournamentsWon++;
        podiumsCount++;
      } else if (r.placementKey === 'runner_up' || r.placementKey === 'semifinals') {
        podiumsCount++;
      }

      totalLegsWon += r.legsWon;
      totalLegsLost += r.legsLost;

      if (r.threeDartAvg && r.threeDartAvg > 0) {
        sumAvg += r.threeDartAvg;
        countAvgRounds++;
      }

      if (r.highestCheckout && r.highestCheckout > highestCheckout) {
        highestCheckout = r.highestCheckout;
      }

      if (r.count180) {
        total180s += r.count180;
      }

      if (r.doublesAttempts != null && r.doublesAttempts > 0) {
        totalDoublesAttempts += r.doublesAttempts;
        totalDoublesHit += r.doublesHit ?? 0;
      } else if (r.doublePercentage != null && r.doublePercentage >= 0) {
        sumDoublePct += r.doublePercentage;
        countDoublePctRounds++;
      }
    }

    const overallThreeDartAvg =
      countAvgRounds > 0 ? Number((sumAvg / countAvgRounds).toFixed(2)) : 0;

    const overallDoublePercentage =
      totalDoublesAttempts > 0
        ? Number(((totalDoublesHit / totalDoublesAttempts) * 100).toFixed(1))
        : countDoublePctRounds > 0
        ? Number((sumDoublePct / countDoublePctRounds).toFixed(1))
        : null;

    unrankedStandings.push({
      participantId: participant.id,
      displayName: participant.displayName,
      userId: participant.userId,
      avatarUrl: participant.avatarUrl,
      teamPlayer1Id: participant.teamPlayer1Id,
      teamPlayer2Id: participant.teamPlayer2Id,
      teamPlayer1Name: participant.teamPlayer1Name,
      teamPlayer2Name: participant.teamPlayer2Name,
      rank: 0,
      isInQualificationZone: false,
      effectivePoints,
      grossPoints,
      roundsPlayed: roundsWithDropFlags.length,
      tournamentsWon,
      podiumsCount,
      totalLegsWon,
      totalLegsLost,
      legDifference: totalLegsWon - totalLegsLost,
      overallThreeDartAvg,
      highestCheckout,
      total180s,
      totalDoublesHit: totalDoublesAttempts > 0 ? totalDoublesHit : undefined,
      totalDoublesAttempts: totalDoublesAttempts > 0 ? totalDoublesAttempts : undefined,
      overallDoublePercentage,
      roundScores: roundsWithDropFlags,
    });
  }

  // 4. Sort with canonical tiebreakers:
  // 1. Effective points DESC
  // 2. Tournaments won DESC
  // 3. Podiums count DESC
  // 4. Leg difference DESC
  // 5. Overall 3-dart average DESC
  // 6. Display name ASC
  unrankedStandings.sort((a, b) => {
    if (b.effectivePoints !== a.effectivePoints) {
      return b.effectivePoints - a.effectivePoints;
    }
    if (b.tournamentsWon !== a.tournamentsWon) {
      return b.tournamentsWon - a.tournamentsWon;
    }
    if (b.podiumsCount !== a.podiumsCount) {
      return b.podiumsCount - a.podiumsCount;
    }
    if (b.legDifference !== a.legDifference) {
      return b.legDifference - a.legDifference;
    }
    if (b.overallThreeDartAvg !== a.overallThreeDartAvg) {
      return b.overallThreeDartAvg - a.overallThreeDartAvg;
    }
    return a.displayName.localeCompare(b.displayName);
  });

  // 5. Assign sequential ranks and qualification flag
  return unrankedStandings.map((st, idx) => {
    const rank = idx + 1;
    const isInQualificationZone =
      qualificationCutoff !== null && qualificationCutoff !== undefined && qualificationCutoff > 0
        ? rank <= qualificationCutoff
        : false;

    return {
      ...st,
      rank,
      isInQualificationZone,
    };
  });
}

// Pure TypeScript domain logic for player stats, tournament placements, and history calculations.
// Zero imports from React, Next.js, or Supabase.

import { estimateVisitDoubleAttempts } from '@/domain/match/stats';

export type PlacementKey =
  | 'winner'
  | 'runner_up'
  | 'semifinals'
  | 'quarterfinals'
  | 'round_of_16'
  | 'round_of_32'
  | 'group_stage'
  | 'participant';

export interface PlayerTournamentPlacement {
  tournamentId: string;
  placementKey: PlacementKey;
  placeRank?: number;
}

export interface ThrowSummary {
  pointsScored: number;
  isBust: boolean;
  scoreBefore: number;
  scoreAfter: number;
  legNumber?: number;
  roundNumber?: number;
  dartsThrown?: number | null;
  dartsAtDouble?: number | null;
}

export interface PlayerMatchLegSummary {
  legNumber: number;
  startedFirst: boolean | null;
  isWinner: boolean;
  dartsThrown: number;
  totalScore: number;
  threeDartAvg: number;
  firstNineAvg: number | null;
  finishingScore: number;
  startingScore: number;
  doublesHit: number;
  doublesAttempts: number;
}

export type ScoreBandsTuple = [
  number, // 0-39
  number, // 40-59
  number, // 60-79
  number, // 80-99
  number, // 100-119
  number, // 120-139
  number, // 140-159
  number, // 160-169
  number, // 170-179
  number  // 180
];

export interface PlayerMatchRecord {
  id: string;
  tournamentId: string;
  tournamentName: string;
  tournamentSlug?: string | null;
  tournamentStatus: string;
  createdAt: string;
  isWinner: boolean;
  playerScore: number;
  opponentScore: number;
  opponentName: string;
  opponentId?: string | null;
  opponentUserId?: string | null;
  opponentAvatarUrl?: string | null;
  teamFormat?: 'singles' | 'doubles';
  teamName?: string | null;
  partnerName?: string | null;
  partnerUserId?: string | null;
  opponentTeamName?: string | null;
  opponentPartnerName?: string | null;
  throwsCount: number;
  threeDartAvg: number;
  highestCheckout: number;
  count100Plus: number;
  count140Plus: number;
  count180: number;
  doublesHit?: number;
  doublesAttempts?: number;
  doublePercentage?: number;
  // Granular telemetry fields (optional for backward compatibility)
  gameMode?: string;
  startingScore?: number;
  sourceType?: 'tournament' | 'league' | 'adhoc';
  opponentThreeDartAvg?: number | null;
  totalScore?: number;
  totalDarts?: number;
  f9Score?: number;
  f9Darts?: number;
  scoreBands?: ScoreBandsTuple;
  legs?: PlayerMatchLegSummary[];
}

export interface PlayerCareerStats {
  totalTournaments: number;
  tournamentsWon: number;
  podiumsCount: number;
  totalMatches: number;
  matchesWon: number;
  matchesLost: number;
  matchWinRate: number; // 0 - 100 percentage
  totalLegsWon: number;
  totalLegsLost: number;
  legWinRate: number; // 0 - 100 percentage
  overallThreeDartAvg: number;
  total180s: number;
  total140Plus: number;
  total100Plus: number;
  highestCheckout: number;
  doublePercentage: number; // 0 - 100 percentage
}

export interface PlayerTournamentSummary {
  tournamentId: string;
  tournamentName: string;
  tournamentSlug: string;
  tournamentStatus: string;
  isPrivate: boolean;
  gameMode: string;
  teamFormat?: 'singles' | 'doubles';
  teamName?: string | null;
  partnerName?: string | null;
  partnerUserId?: string | null;
  venueName?: string | null;
  venueAddress?: string | null;
  clubName?: string | null;
  clubSlug?: string | null;
  playerCount?: number | null;
  maxPlayers?: number | null;
  startsAt?: string | null;
  joinedAt: string;
  checkInStatus: string;
  feePaid: boolean;
  placementKey: PlacementKey;
  matchesPlayed: number;
  matchesWon: number;
  legsWon: number;
  legsLost: number;
}

export interface PlayerLeagueRoundResult {
  roundNumber: number;
  tournamentId: string;
  tournamentName: string;
  tournamentDate?: string | null;
  placementKey: PlacementKey;
  placeRank?: number;
  basePoints: number;
  bonusPoints: number;
  totalPoints: number;
  isDropped: boolean;
}

export interface PlayerLeagueSeasonSummary {
  seasonId: string;
  seasonName: string;
  leagueId: string;
  leagueName: string;
  leagueSlug: string;
  clubName?: string | null;
  seasonStatus: 'draft' | 'in_progress' | 'completed' | 'archived';
  rank: number;
  totalParticipants: number;
  isInQualificationZone: boolean;
  qualificationCutoff?: number | null;
  effectivePoints: number;
  grossPoints: number;
  roundsPlayed: number;
  totalRounds: number;
  leagueThreeDartAvg: number;
  leagueHighestCheckout: number;
  league180s: number;
  rounds: PlayerLeagueRoundResult[];
}

export interface PlayerClubAffiliation {
  clubId: string;
  clubName: string;
  clubSlug: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface PlayerOrganizerApplication {
  id: string;
  venueName: string;
  city?: string | null;
  phone?: string | null;
  notes?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string | null;
  createdAt: string;
}

export interface NakkaProfileSnapshot {
  nakkaId: string;
  name: string;
  threeDartAvg: number;
  firstNineAvg?: number;
  highestFinish?: number;
  oneEighties: number;
  oneForties?: number;
  oneHundreds?: number;
  totalLegsWon?: number;
  totalMatchesWon?: number;
  importedAt: string;
}

export interface PlayerProfile {
  id: string;
  email: string;
  fullName: string | null;
  nickname: string | null;
  avatarUrl: string | null;
  phone: string | null;
  venueName?: string | null;
  address?: string | null;
  venueImageUrl?: string | null;
  venueDescription?: string | null;
  website?: string | null;
  role?: string | null;
  organizerStatus?: string | null;
  organizerApprovedAt?: string | null;
  organizerRequestedAt?: string | null;
  organizerRejectionReason?: string | null;
  organizerApplication?: PlayerOrganizerApplication | null;
  clubAffiliation?: PlayerClubAffiliation | null;
  nakkaPlayerId?: string | null;
  nakkaStats?: NakkaProfileSnapshot | null;
  createdAt: string | null;
}

/**
 * Sanitizes player profile data for public consumption, stripping private fields
 * such as email, phone, and internal payment flags.
 */
export function sanitizePublicProfile(profile: PlayerProfile): PlayerProfile {
  return {
    ...profile,
    email: '',
    phone: null,
    organizerApplication: null,
    organizerRequestedAt: null,
    organizerRejectionReason: null,
    clubAffiliation: profile.clubAffiliation?.status === 'approved' ? profile.clubAffiliation : null,
    nakkaPlayerId: profile.nakkaPlayerId ?? null,
    nakkaStats: profile.nakkaStats ?? null,
  };
}

export function sanitizePublicTournamentSummary(summary: PlayerTournamentSummary): PlayerTournamentSummary {
  return {
    ...summary,
    feePaid: false,
  };
}

/**
 * Calculates throw statistics for a collection of turns (180s, checkouts, average).
 */
export function calculateTurnStats(throws: ThrowSummary[]): {
  threeDartAvg: number;
  highestCheckout: number;
  count100Plus: number;
  count140Plus: number;
  count180: number;
  doublesHit: number;
  doublesAttempts: number;
  doublePercentage: number;
} {
  if (!throws || throws.length === 0) {
    return {
      threeDartAvg: 0,
      highestCheckout: 0,
      count100Plus: 0,
      count140Plus: 0,
      count180: 0,
      doublesHit: 0,
      doublesAttempts: 0,
      doublePercentage: 0,
    };
  }

  let totalPoints = 0;
  let count100Plus = 0;
  let count140Plus = 0;
  let count180 = 0;
  let highestCheckout = 0;
  let doublesHit = 0;
  let doublesAttempts = 0;

  for (const th of throws) {
    const pts = th.pointsScored || 0;
    totalPoints += pts;

    if (pts === 180) {
      count180++;
    } else if (pts >= 140) {
      count140Plus++;
    } else if (pts >= 100) {
      count100Plus++;
    }

    // Checkout detection: turn ended the leg (scoreAfter === 0 and not a bust)
    doublesAttempts += estimateVisitDoubleAttempts({
      scoreBefore: th.scoreBefore ?? null,
      scoreAfter: th.scoreAfter ?? null,
      pointsScored: pts,
      isBust: Boolean(th.isBust),
      dartsAtDouble: th.dartsAtDouble ?? null,
    });
    if (th.scoreAfter === 0 && !th.isBust) {
      if (pts > highestCheckout) {
        highestCheckout = pts;
      }
      doublesHit++;
    }
  }

  const threeDartAvg = Math.round((totalPoints / throws.length) * 10) / 10;
  const doublePercentage =
    doublesAttempts > 0
      ? Math.round((doublesHit / doublesAttempts) * 1000) / 10
      : 0;

  return {
    threeDartAvg,
    highestCheckout,
    count100Plus,
    count140Plus,
    count180,
    doublesHit,
    doublesAttempts,
    doublePercentage,
  };
}

/**
 * Aggregates career statistics across tournament entries, matches, and throw records.
 */
export function calculatePlayerCareerStats(
  tournamentSummaries: PlayerTournamentSummary[],
  matches: PlayerMatchRecord[]
): PlayerCareerStats {
  const totalTournaments = tournamentSummaries.length;
  let tournamentsWon = 0;
  let podiumsCount = 0;

  for (const t of tournamentSummaries) {
    if (t.placementKey === 'winner') {
      tournamentsWon++;
      podiumsCount++;
    } else if (t.placementKey === 'runner_up' || t.placementKey === 'semifinals') {
      podiumsCount++;
    }
  }

  const totalMatches = matches.length;
  let matchesWon = 0;
  let matchesLost = 0;
  let totalLegsWon = 0;
  let totalLegsLost = 0;
  let totalPointsWeighted = 0;
  let totalThrows = 0;
  let total180s = 0;
  let total140Plus = 0;
  let total100Plus = 0;
  let highestCheckout = 0;
  let totalDoublesHit = 0;
  let totalDoublesAttempts = 0;

  for (const m of matches) {
    if (m.isWinner) {
      matchesWon++;
    } else {
      matchesLost++;
    }

    totalLegsWon += m.playerScore;
    totalLegsLost += m.opponentScore;

    if (m.throwsCount > 0) {
      totalPointsWeighted += m.threeDartAvg * m.throwsCount;
      totalThrows += m.throwsCount;
    }

    total180s += m.count180;
    total140Plus += m.count140Plus;
    total100Plus += m.count100Plus;

    if (m.doublesAttempts) {
      totalDoublesAttempts += m.doublesAttempts;
      totalDoublesHit += m.doublesHit || 0;
    }

    if (m.highestCheckout > highestCheckout) {
      highestCheckout = m.highestCheckout;
    }
  }

  const matchWinRate =
    totalMatches > 0 ? Math.round((matchesWon / totalMatches) * 1000) / 10 : 0;

  const totalLegs = totalLegsWon + totalLegsLost;
  const legWinRate =
    totalLegs > 0 ? Math.round((totalLegsWon / totalLegs) * 1000) / 10 : 0;

  const overallThreeDartAvg =
    totalThrows > 0 ? Math.round((totalPointsWeighted / totalThrows) * 10) / 10 : 0;

  const doublePercentage =
    totalDoublesAttempts > 0
      ? Math.round((totalDoublesHit / totalDoublesAttempts) * 1000) / 10
      : 0;

  return {
    totalTournaments,
    tournamentsWon,
    podiumsCount,
    totalMatches,
    matchesWon,
    matchesLost,
    matchWinRate,
    totalLegsWon,
    totalLegsLost,
    legWinRate,
    overallThreeDartAvg,
    total180s,
    total140Plus,
    total100Plus,
    highestCheckout,
    doublePercentage,
  };
}

/**
 * Determines a player's final placement in a tournament based on match progression.
 */
export function determineTournamentPlacement(
  tournamentStatus: string,
  matches: Array<{
    id: string;
    roundNumber?: number;
    winnerId?: string | null;
    player1Id?: string | null;
    player2Id?: string | null;
    nextMatchId?: string | null;
  }>,
  playerId: string
): PlacementKey {
  if (tournamentStatus !== 'completed') {
    return 'participant';
  }

  // Find final match (the match with no nextMatchId, or highest round number)
  const playerMatches = matches.filter(
    (m) => m.player1Id === playerId || m.player2Id === playerId
  );

  if (playerMatches.length === 0) {
    return 'participant';
  }

  // If player won the final match
  const finalMatch = matches.find((m) => m.nextMatchId === null);
  if (finalMatch) {
    if (finalMatch.winnerId === playerId) {
      return 'winner';
    }
    if (finalMatch.player1Id === playerId || finalMatch.player2Id === playerId) {
      return 'runner_up';
    }
  }

  // Find the deepest match the player reached
  let maxRound = 1;
  let lostInFinalRounds = false;

  for (const m of playerMatches) {
    const round = m.roundNumber || 1;
    if (round > maxRound) {
      maxRound = round;
    }
    if (m.nextMatchId === null && m.winnerId !== playerId) {
      lostInFinalRounds = true;
    }
  }

  // Calculate total rounds from all matches
  let totalRounds = 1;
  for (const m of matches) {
    if ((m.roundNumber || 1) > totalRounds) {
      totalRounds = m.roundNumber || 1;
    }
  }

  const roundsFromEnd = totalRounds - maxRound;

  if (roundsFromEnd === 0) {
    return lostInFinalRounds ? 'runner_up' : 'winner';
  }
  if (roundsFromEnd === 1) {
    return 'semifinals';
  }
  if (roundsFromEnd === 2) {
    return 'quarterfinals';
  }
  if (roundsFromEnd === 3) {
    return 'round_of_16';
  }
  if (roundsFromEnd === 4) {
    return 'round_of_32';
  }

  return 'participant';
}

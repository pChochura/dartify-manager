// Pure TypeScript domain types for Dartify Leagues.
// Zero imports from React, Next.js, or Supabase.

import type { PlacementKey } from '@/domain/player/stats';

export type LeagueFormat = 'circuit' | 'round_robin' | 'team';

export type SeasonStatus = 'draft' | 'in_progress' | 'completed' | 'archived';

export type ScheduleCadence = 'weekly' | 'biweekly' | 'custom';

export interface ProposedRound {
  roundNumber: number;
  name: string;
  date: string | null;
  time?: string | null;
}

export interface League {
  id: string;
  organizerId: string;
  clubId: string | null;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  format: LeagueFormat;
  isPrivate: boolean;
  allowGuests: boolean;
  requiresApproval: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface BonusPointsConfig {
  count180?: number;
  highCheckout100Plus?: number;
  highestCheckoutOverall?: number;
  bestThreeDartAvg?: number;
  attendance?: number;
  perLegWon?: number;
}

export interface PointsScheme {
  placements: Record<PlacementKey | string, number>;
  bonuses?: BonusPointsConfig;
}

export const DEFAULT_POINTS_SCHEME: PointsScheme = {
  placements: {
    winner: 25,
    runner_up: 18,
    semifinals: 15,
    quarterfinals: 10,
    round_of_16: 6,
    round_of_32: 3,
    group_stage: 1,
    participant: 1,
  },
  bonuses: {
    count180: 1,
    highCheckout100Plus: 1,
    bestThreeDartAvg: 2,
    attendance: 1,
  },
};

export interface LeagueSeason {
  id: string;
  leagueId: string;
  name: string;
  slug: string;
  status: SeasonStatus;
  startsAt: string | null;
  endsAt: string | null;
  totalRounds: number;
  bestNRounds: number | null; // e.g. 8 (drop lowest if played > 8). null means all count.
  qualificationCutoff?: number | null; // e.g. 8 (Top 8 advance to playoffs)
  pointsScheme: PointsScheme;
  scheduleCadence: ScheduleCadence;
  cadenceDayOfWeek?: number | null; // 0=Sunday, 5=Friday, etc.
  cadenceTime?: string | null; // e.g. "19:00"
  proposedRounds: ProposedRound[];
  createdAt: string;
  updatedAt: string;
}

export interface LeagueParticipant {
  id: string;
  seasonId: string;
  userId: string | null;
  displayName: string;
  avatarUrl: string | null;
  clubId: string | null;
  createdAt: string;
  teamPlayer1Id?: string | null;
  teamPlayer2Id?: string | null;
  teamPlayer1Name?: string | null;
  teamPlayer2Name?: string | null;
}

export interface ParticipantRoundPerformance {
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
  legsWon: number;
  legsLost: number;
  threeDartAvg?: number | null;
  highestCheckout?: number | null;
  count180?: number | null;
  doublesHit?: number;
  doublesAttempts?: number;
  doublePercentage?: number | null;
}

export interface LeagueParticipantStanding {
  participantId: string;
  displayName: string;
  userId: string | null;
  avatarUrl: string | null;
  teamPlayer1Id?: string | null;
  teamPlayer2Id?: string | null;
  teamPlayer1Name?: string | null;
  teamPlayer2Name?: string | null;
  rank: number;
  isInQualificationZone: boolean;
  effectivePoints: number;
  grossPoints: number;
  roundsPlayed: number;
  tournamentsWon: number;
  podiumsCount: number;
  totalLegsWon: number;
  totalLegsLost: number;
  legDifference: number;
  overallThreeDartAvg: number;
  highestCheckout: number;
  total180s: number;
  totalDoublesHit?: number;
  totalDoublesAttempts?: number;
  overallDoublePercentage: number | null;
  roundScores: ParticipantRoundPerformance[];
}

export interface RawRoundResultInput {
  participantId: string;
  placementKey: PlacementKey;
  placeRank?: number;
  legsWon?: number;
  legsLost?: number;
  threeDartAvg?: number | null;
  highestCheckout?: number | null;
  count180?: number | null;
  doublesHit?: number;
  doublesAttempts?: number;
  doublePercentage?: number | null;
}

export interface LeagueInfoRef {
  league_name: string;
  league_slug: string;
  season_name: string;
  round_number: number | null;
  is_private: boolean;
}

export interface TournamentRoundInput {
  roundNumber: number;
  tournamentId: string;
  tournamentName: string;
  tournamentDate?: string | null;
  status?: string;
  isPrivate?: boolean;
  publicSlug?: string | null;
  results: RawRoundResultInput[];
}

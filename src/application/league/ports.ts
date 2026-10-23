// Application ports (interfaces) for Leagues and Seasons.
// Zero imports from React, Next.js, or Supabase.

import type { Result } from '@/lib/result';
import type {
  League,
  LeagueSeason,
  LeagueParticipant,
  LeagueParticipantStanding,
  PointsScheme,
  LeagueFormat,
  SeasonStatus,
  TournamentRoundInput,
} from '@/domain/league/types';

export interface CreateLeagueInput {
  organizerId: string;
  name: string;
  slug?: string;
  clubId?: string | null;
  description?: string | null;
  logoUrl?: string | null;
  format?: LeagueFormat;
  isPrivate?: boolean;
}

export interface CreateSeasonInput {
  leagueId: string;
  name: string;
  slug?: string;
  totalRounds?: number;
  bestNRounds?: number | null;
  qualificationCutoff?: number | null;
  pointsScheme?: PointsScheme;
  startsAt?: string | null;
  endsAt?: string | null;
}

export interface RegisterLeagueParticipantInput {
  seasonId: string;
  displayName: string;
  userId?: string | null;
  avatarUrl?: string | null;
  clubId?: string | null;
}

export interface LeagueWithSeasons {
  league: League;
  seasons: LeagueSeason[];
}

export interface SeasonDetailView {
  league: League;
  season: LeagueSeason;
  participants: LeagueParticipant[];
  rounds: TournamentRoundInput[];
  standings: LeagueParticipantStanding[];
}

export interface LeagueRepository {
  create(input: CreateLeagueInput): Promise<Result<League>>;
  getById(id: string): Promise<League | null>;
  getBySlug(slug: string): Promise<League | null>;
  listPublicLeagues(): Promise<League[]>;
  listByOrganizer(organizerId: string): Promise<League[]>;
  listByClub(clubId: string): Promise<League[]>;
}

export interface LeagueSeasonRepository {
  create(input: CreateSeasonInput): Promise<Result<LeagueSeason>>;
  getById(id: string): Promise<LeagueSeason | null>;
  getBySlug(leagueId: string, slug: string): Promise<LeagueSeason | null>;
  listByLeague(leagueId: string): Promise<LeagueSeason[]>;
  updateStatus(seasonId: string, status: SeasonStatus): Promise<Result<LeagueSeason>>;

  // Participants
  registerParticipant(input: RegisterLeagueParticipantInput): Promise<Result<LeagueParticipant>>;
  listParticipants(seasonId: string): Promise<LeagueParticipant[]>;

  // Rounds & Tournaments
  addTournamentToSeason(seasonId: string, tournamentId: string, roundNumber: number): Promise<Result<true>>;
  getSeasonRoundsData(seasonId: string): Promise<TournamentRoundInput[]>;
}

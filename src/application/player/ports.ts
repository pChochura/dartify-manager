import type { Result } from '@/lib/result';
import type {
  PlayerCareerStats,
  PlayerLeagueSeasonSummary,
  PlayerMatchRecord,
  PlayerProfile,
  PlayerTournamentSummary,
} from '@/domain/player/stats';

export interface UpdatePlayerProfileInput {
  nickname?: string;
  fullName?: string;
  venueName?: string;
  phone?: string;
  avatarUrl?: string | null;
  address?: string | null;
  venueImageUrl?: string | null;
  venueDescription?: string | null;
  website?: string | null;
}

export interface PlayerDashboardData {
  profile: PlayerProfile;
  tournaments: PlayerTournamentSummary[];
  matches: PlayerMatchRecord[];
  careerStats: PlayerCareerStats;
  leagues: PlayerLeagueSeasonSummary[];
}

export interface PlayerDashboardRepository {
  getPlayerProfile(userId: string): Promise<PlayerProfile | null>;
  getPlayerTournaments(userId: string): Promise<PlayerTournamentSummary[]>;
  getPlayerMatches(userId: string): Promise<PlayerMatchRecord[]>;
  getPlayerLeagues(userId: string): Promise<PlayerLeagueSeasonSummary[]>;
  updatePlayerProfile(userId: string, data: UpdatePlayerProfileInput): Promise<Result<PlayerProfile>>;
  claimGuestPlayer(userId: string, playerId: string): Promise<Result<true>>;
}

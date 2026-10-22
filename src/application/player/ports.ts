import type { Result } from '@/lib/result';
import type {
  PlayerCareerStats,
  PlayerMatchRecord,
  PlayerProfile,
  PlayerTournamentSummary,
} from '@/domain/player/stats';

export interface UpdatePlayerProfileInput {
  nickname?: string;
  fullName?: string;
  venueName?: string;
  phone?: string;
  avatarUrl?: string;
  address?: string;
  venueImageUrl?: string;
  venueDescription?: string;
  website?: string;
}

export interface PlayerDashboardData {
  profile: PlayerProfile;
  tournaments: PlayerTournamentSummary[];
  matches: PlayerMatchRecord[];
  careerStats: PlayerCareerStats;
}

export interface PlayerDashboardRepository {
  getPlayerProfile(userId: string): Promise<PlayerProfile | null>;
  getPlayerTournaments(userId: string): Promise<PlayerTournamentSummary[]>;
  getPlayerMatches(userId: string): Promise<PlayerMatchRecord[]>;
  updatePlayerProfile(userId: string, data: UpdatePlayerProfileInput): Promise<Result<PlayerProfile>>;
  claimGuestPlayer(userId: string, playerId: string): Promise<Result<true>>;
}

import {
  calculatePlayerCareerStats,
  sanitizePublicProfile,
  sanitizePublicTournamentSummary,
} from '@/domain/player/stats';
import { err, ok, type Result } from '@/lib/result';
import type {
  PlayerDashboardData,
  PlayerDashboardRepository,
  UpdatePlayerProfileInput,
} from './ports';
import type { PlayerProfile } from '@/domain/player/stats';

export async function loadPlayerDashboard(
  repo: PlayerDashboardRepository,
  userId: string
): Promise<Result<PlayerDashboardData>> {
  if (!userId) {
    return err('unauthorized', 'User ID is required to load player dashboard.');
  }

  const profile = await repo.getPlayerProfile(userId);
  if (!profile) {
    return err('not_found', 'Player profile not found.');
  }

  const [tournaments, matches, leagues] = await Promise.all([
    repo.getPlayerTournaments(userId),
    repo.getPlayerMatches(userId),
    repo.getPlayerLeagues(userId),
  ]);
  const careerStats = calculatePlayerCareerStats(tournaments, matches);

  return ok({
    profile,
    tournaments,
    matches,
    careerStats,
    leagues,
  });
}

export async function loadPublicPlayerProfile(
  repo: PlayerDashboardRepository,
  targetUserId: string,
  currentUserId?: string | null
): Promise<Result<{ data: PlayerDashboardData; isOwner: boolean }>> {
  if (!targetUserId) {
    return err('invalid_input', 'Target player ID is required.');
  }

  const result = await loadPlayerDashboard(repo, targetUserId);
  if (!result.ok) {
    return result;
  }

  const isOwner = Boolean(currentUserId && currentUserId === result.value.profile.id);
  const data = isOwner
    ? result.value
    : {
        ...result.value,
        profile: sanitizePublicProfile(result.value.profile),
        tournaments: result.value.tournaments.map(sanitizePublicTournamentSummary),
      };

  return ok({ data, isOwner });
}

export async function updatePlayerProfile(
  repo: PlayerDashboardRepository,
  userId: string,
  data: UpdatePlayerProfileInput
): Promise<Result<PlayerProfile>> {
  if (!userId) {
    return err('unauthorized', 'User ID is required.');
  }

  // Validate nickname if provided
  if (data.nickname !== undefined && data.nickname.trim().length === 0) {
    return err('invalid_input', 'Nickname cannot be empty.');
  }

  return repo.updatePlayerProfile(userId, {
    ...data,
    nickname: data.nickname?.trim(),
    fullName: data.fullName?.trim(),
    venueName: data.venueName?.trim(),
    phone: data.phone?.trim(),
    address: data.address !== undefined ? (data.address ? data.address.trim() : null) : undefined,
    venueImageUrl: data.venueImageUrl !== undefined ? (data.venueImageUrl ? data.venueImageUrl.trim() : null) : undefined,
    website: data.website !== undefined ? (data.website ? data.website.trim() : null) : undefined,
    venueDescription: data.venueDescription !== undefined ? (data.venueDescription ? data.venueDescription.trim() : null) : undefined,
  });
}

export async function claimPlayerEntry(
  repo: PlayerDashboardRepository,
  userId: string,
  playerId: string
): Promise<Result<true>> {
  if (!userId) {
    return err('unauthorized', 'User must be authenticated to claim an entry.');
  }
  if (!playerId) {
    return err('invalid_input', 'Player ID is required.');
  }

  return repo.claimGuestPlayer(userId, playerId);
}

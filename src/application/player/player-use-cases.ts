import { calculatePlayerCareerStats } from '@/domain/player/stats';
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

  const tournaments = await repo.getPlayerTournaments(userId);
  const matches = await repo.getPlayerMatches(userId);
  const careerStats = calculatePlayerCareerStats(tournaments, matches);

  return ok({
    profile,
    tournaments,
    matches,
    careerStats,
  });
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
    club: data.club?.trim(),
    phone: data.phone?.trim(),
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

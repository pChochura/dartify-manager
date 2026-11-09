// Application use cases for Dartify Leagues.
// Zero UI or Supabase dependencies; depends only on domain and ports.

import { ok, err, type Result } from '@/lib/result';
import { calculateSeasonStandings } from '@/domain/league/standings';
import type {
  League,
  LeagueSeason,
  LeagueParticipant,
} from '@/domain/league/types';
import type {
  CreateLeagueInput,
  CreateSeasonInput,
  RegisterLeagueParticipantInput,
  LeagueRepository,
  LeagueSeasonRepository,
  SeasonDetailView,
} from './ports';

export async function createLeagueUseCase(
  repo: LeagueRepository,
  input: CreateLeagueInput
): Promise<Result<League>> {
  if (!input.name || input.name.trim().length === 0) {
    return err('invalid_input', 'League name is required');
  }
  return repo.create(input);
}

export async function createSeasonUseCase(
  leagueRepo: LeagueRepository,
  seasonRepo: LeagueSeasonRepository,
  input: CreateSeasonInput
): Promise<Result<LeagueSeason>> {
  const league = await leagueRepo.getById(input.leagueId);
  if (!league) {
    return err('not_found', 'League not found');
  }

  if (!input.name || input.name.trim().length === 0) {
    return err('invalid_input', 'Season name is required');
  }

  return seasonRepo.create(input);
}

export async function registerLeagueParticipantUseCase(
  seasonRepo: LeagueSeasonRepository,
  input: RegisterLeagueParticipantInput
): Promise<Result<LeagueParticipant>> {
  if (!input.displayName || input.displayName.trim().length === 0) {
    return err('invalid_input', 'Display name is required');
  }

  const season = await seasonRepo.getById(input.seasonId);
  if (!season) {
    return err('not_found', 'Season not found');
  }

  return seasonRepo.registerParticipant(input);
}

export async function addTournamentToSeasonUseCase(
  seasonRepo: LeagueSeasonRepository,
  seasonId: string,
  tournamentId: string,
  roundNumber: number
): Promise<Result<true>> {
  const season = await seasonRepo.getById(seasonId);
  if (!season) {
    return err('not_found', 'Season not found');
  }

  if (roundNumber <= 0) {
    return err('invalid_input', 'Round number must be greater than zero');
  }

  return seasonRepo.addTournamentToSeason(seasonId, tournamentId, roundNumber);
}

export async function getSeasonDetailViewUseCase(
  leagueRepo: LeagueRepository,
  seasonRepo: LeagueSeasonRepository,
  seasonId: string
): Promise<Result<SeasonDetailView>> {
  const season = await seasonRepo.getById(seasonId);
  if (!season) {
    return err('not_found', 'Season not found');
  }

  const league = await leagueRepo.getById(season.leagueId);
  if (!league) {
    return err('not_found', 'League not found');
  }

  const [participants, rounds] = await Promise.all([
    seasonRepo.listParticipants(seasonId),
    seasonRepo.getSeasonRoundsData(seasonId),
  ]);

  const standings = calculateSeasonStandings(participants, rounds, {
    bestNRounds: season.bestNRounds,
    qualificationCutoff: season.qualificationCutoff,
    pointsScheme: season.pointsScheme,
  });

  return ok({
    league,
    season,
    participants,
    rounds,
    standings,
  });
}

export async function deleteLeagueUseCase(
  leagueRepo: LeagueRepository,
  organizerId: string,
  leagueId: string
): Promise<Result<true>> {
  const league = await leagueRepo.getById(leagueId);
  if (!league) {
    return err('not_found', 'League not found');
  }
  if (league.organizerId !== organizerId) {
    return err('unauthorized', 'Unauthorized: Only the league owner can delete it');
  }
  return leagueRepo.delete(leagueId, organizerId);
}

export async function restoreLeagueUseCase(
  leagueRepo: LeagueRepository,
  organizerId: string,
  leagueId: string
): Promise<Result<true>> {
  return leagueRepo.restore(leagueId, organizerId);
}

export async function permanentDeleteLeagueUseCase(
  leagueRepo: LeagueRepository,
  organizerId: string,
  leagueId: string
): Promise<Result<true>> {
  return leagueRepo.permanentDelete(leagueId, organizerId);
}



'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import {
  createLeagueUseCase,
  createSeasonUseCase,
  registerLeagueParticipantUseCase,
  addTournamentToSeasonUseCase,
} from '@/application/league/league-use-cases';
import {
  createSupabaseLeagueRepository,
  createSupabaseLeagueSeasonRepository,
} from '@/infrastructure/supabase/league-repositories';
import type {
  CreateLeagueInput,
  CreateSeasonInput,
  RegisterLeagueParticipantInput,
} from '@/application/league/ports';

export async function createLeagueAction(formData: FormData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: 'Unauthorized' };
  }

  const name = formData.get('name') as string;
  const description = (formData.get('description') as string) || null;
  const clubId = (formData.get('clubId') as string) || null;
  const isPrivate = formData.get('isPrivate') === 'true';

  const leagueRepo = createSupabaseLeagueRepository(supabase);
  const input: CreateLeagueInput = {
    organizerId: user.id,
    name,
    description,
    clubId,
    isPrivate,
  };

  const result = await createLeagueUseCase(leagueRepo, input);
  if (!result.ok) {
    return { ok: false, error: result.error.message };
  }

  // Also create initial default season for this league so it is instantly usable
  const seasonRepo = createSupabaseLeagueSeasonRepository(supabase);
  await seasonRepo.create({
    leagueId: result.value.id,
    name: 'Season 1',
    totalRounds: 10,
    qualificationCutoff: 8,
  });

  revalidatePath('/dashboard');
  revalidatePath('/leagues');
  return { ok: true, league: result.value };
}

export async function createSeasonAction(formData: FormData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: 'Unauthorized' };
  }

  const leagueId = formData.get('leagueId') as string;
  const name = formData.get('name') as string;
  const totalRounds = parseInt(formData.get('totalRounds') as string, 10) || 10;
  const bestNRounds = formData.get('bestNRounds')
    ? parseInt(formData.get('bestNRounds') as string, 10)
    : null;
  const qualificationCutoff = formData.get('qualificationCutoff')
    ? parseInt(formData.get('qualificationCutoff') as string, 10)
    : 8;

  const leagueRepo = createSupabaseLeagueRepository(supabase);
  const seasonRepo = createSupabaseLeagueSeasonRepository(supabase);

  const input: CreateSeasonInput = {
    leagueId,
    name,
    totalRounds,
    bestNRounds,
    qualificationCutoff,
  };

  const result = await createSeasonUseCase(leagueRepo, seasonRepo, input);
  if (!result.ok) {
    return { ok: false, error: result.error.message };
  }

  revalidatePath(`/dashboard`);
  revalidatePath(`/leagues`);
  return { ok: true, season: result.value };
}

export async function registerLeagueParticipantAction(formData: FormData) {
  const supabase = createClient();
  const seasonId = formData.get('seasonId') as string;
  const displayName = formData.get('displayName') as string;
  const userId = (formData.get('userId') as string) || null;

  const seasonRepo = createSupabaseLeagueSeasonRepository(supabase);
  const input: RegisterLeagueParticipantInput = {
    seasonId,
    displayName,
    userId,
  };

  const result = await registerLeagueParticipantUseCase(seasonRepo, input);
  if (!result.ok) {
    return { ok: false, error: result.error.message };
  }

  revalidatePath('/leagues');
  return { ok: true, participant: result.value };
}

export async function addTournamentToSeasonAction(
  seasonId: string,
  tournamentId: string,
  roundNumber: number
) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: 'Unauthorized' };
  }

  const seasonRepo = createSupabaseLeagueSeasonRepository(supabase);
  const result = await addTournamentToSeasonUseCase(
    seasonRepo,
    seasonId,
    tournamentId,
    roundNumber
  );

  if (!result.ok) {
    return { ok: false, error: result.error.message };
  }

  revalidatePath('/leagues');
  revalidatePath(`/dashboard/tournaments/${tournamentId}`);
  return { ok: true };
}

'use server';

import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUserAccess } from '@/infrastructure/supabase/auth-guard';
import { revalidatePath } from 'next/cache';
import {
  createLeagueUseCase,
  createSeasonUseCase,
  registerLeagueParticipantUseCase,
  addTournamentToSeasonUseCase,
  deleteLeagueUseCase,
  restoreLeagueUseCase,
  permanentDeleteLeagueUseCase,
} from '@/application/league/league-use-cases';
import {
  createSupabaseLeagueRepository,
  createSupabaseLeagueSeasonRepository,
} from '@/infrastructure/supabase/league-repositories';
import { createSupabaseClubMembershipRepository } from '@/infrastructure/supabase/club-repositories';
import { generateProposedSchedule } from '@/domain/league/schedule-generator';
import type {
  CreateLeagueInput,
  UpdateLeagueInput,
  CreateSeasonInput,
  RegisterLeagueParticipantInput,
} from '@/application/league/ports';
import type { LeagueFormat, ScheduleCadence, ProposedRound, PointsScheme } from '@/domain/league/types';
import { createSubscriptionRepository } from '@/infrastructure/supabase/subscription-repository';
import { canAccessFeature } from '@/domain/entitlements/evaluator';

export async function createLeagueAction(formData: FormData) {
  const supabase = createClient();
  const access = await getAuthenticatedUserAccess(supabase);

  if (!access.user) {
    return { ok: false, error: 'Unauthorized' };
  }

  if (!access.isApprovedOrganizer) {
    return { ok: false, error: 'Unauthorized: Organizer privileges required' };
  }

  const subRepo = createSubscriptionRepository(supabase);
  const subscription = await subRepo.getSubscription(access.user.id);
  const featureCheck = canAccessFeature(subscription, access.profile?.role, 'leagues_creation');
  if (!featureCheck.allowed) {
    return { ok: false, error: 'FEATURE_LOCKED' };
  }

  const user = access.user;

  const name = formData.get('name') as string;
  const description = (formData.get('description') as string) || null;
  const clubId = (formData.get('clubId') as string) || null;
  const isPrivate = formData.get('isPrivate') === 'true';
  const allowGuests = formData.get('allowGuests') !== 'false';
  const requiresApproval = formData.get('requiresApproval') === 'true';
  const format = (formData.get('format') as LeagueFormat) || 'circuit';

  // Season configuration
  const seasonName = (formData.get('seasonName') as string) || 'Season 1';
  const startsAt = (formData.get('startsAt') as string) || null;
  const endsAt = (formData.get('endsAt') as string) || null;
  const totalRounds = parseInt(formData.get('totalRounds') as string, 10) || 10;
  const bestNRoundsRaw = formData.get('bestNRounds') as string;
  const bestNRounds = bestNRoundsRaw ? parseInt(bestNRoundsRaw, 10) : null;
  const qualificationCutoffRaw = formData.get('qualificationCutoff') as string;
  const qualificationCutoff = qualificationCutoffRaw ? parseInt(qualificationCutoffRaw, 10) : 8;
  const scheduleCadence = (formData.get('scheduleCadence') as ScheduleCadence) || 'weekly';
  const cadenceDayOfWeek = formData.get('cadenceDayOfWeek') ? parseInt(formData.get('cadenceDayOfWeek') as string, 10) : 5;
  const cadenceTime = (formData.get('cadenceTime') as string) || '19:00';

  let proposedRounds: ProposedRound[] = [];
  const proposedRoundsRaw = formData.get('proposedRounds') as string;
  if (proposedRoundsRaw) {
    try {
      proposedRounds = JSON.parse(proposedRoundsRaw);
    } catch {
      // ignore parse error
    }
  }
  if (!proposedRounds.length && startsAt) {
    proposedRounds = generateProposedSchedule({
      startDate: startsAt,
      totalRounds,
      cadence: scheduleCadence,
      time: cadenceTime,
    });
  }

  let pointsScheme: PointsScheme | undefined = undefined;
  const pointsSchemeRaw = formData.get('pointsScheme') as string;
  if (pointsSchemeRaw) {
    try {
      pointsScheme = JSON.parse(pointsSchemeRaw);
    } catch {
      // ignore
    }
  }

  const leagueRepo = createSupabaseLeagueRepository(supabase);
  const input: CreateLeagueInput = {
    organizerId: user.id,
    name,
    description,
    clubId,
    format,
    isPrivate,
    allowGuests,
    requiresApproval,
  };

  const result = await createLeagueUseCase(leagueRepo, input);
  if (!result.ok) {
    return { ok: false, error: result.error.message };
  }

  // Provision initial season
  const seasonRepo = createSupabaseLeagueSeasonRepository(supabase);
  const seasonRes = await seasonRepo.create({
    leagueId: result.value.id,
    name: seasonName,
    startsAt,
    endsAt,
    totalRounds,
    bestNRounds,
    qualificationCutoff,
    pointsScheme,
    scheduleCadence,
    cadenceDayOfWeek,
    cadenceTime,
    proposedRounds,
  });

  // Auto-provision Round 1 tournament for predefined date (only one active round at a time)
  if (seasonRes.ok && proposedRounds.length > 0) {
    const firstRound = proposedRounds[0];
    const firstRoundName = firstRound?.name || `${name} - Round 1`;
    let round1StartsAt: string | null = null;
    if (firstRound?.date) {
      const timeStr = firstRound.time || cadenceTime || '19:00';
      const cleanTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
      round1StartsAt = `${firstRound.date}T${cleanTime}`;
    }

    try {
      const { createTournamentDeps } = await import('@/infrastructure/supabase/tournament-repositories');
      const { createTournament } = await import('@/application/tournament/tournament-use-cases');
      const tournDeps = createTournamentDeps(supabase);
      await createTournament(tournDeps, user.id, {
        name: firstRoundName,
        gameMode: '501',
        boardsCount: 4,
        maxPlayers: 32,
        legsToWin: 3,
        isPrivate,
        clubId,
        startsAt: round1StartsAt,
        leagueSeasonId: seasonRes.value.id,
        roundNumber: 1,
        isDraft: false,
      });
    } catch (err) {
      console.error('Failed to auto-provision Round 1 tournament:', err);
    }
  }

  revalidatePath('/leagues');
  return { ok: true, league: result.value };
}

export async function updateLeagueAction(leagueId: string, formData: FormData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: 'Unauthorized' };
  }

  const leagueRepo = createSupabaseLeagueRepository(supabase);
  const existing = await leagueRepo.getById(leagueId);
  if (!existing || existing.organizerId !== user.id) {
    return { ok: false, error: 'Unauthorized or league not found' };
  }

  const name = formData.get('name') as string;
  const description = (formData.get('description') as string) || null;
  const clubId = (formData.get('clubId') as string) || null;
  const isPrivate = formData.get('isPrivate') === 'true';
  const allowGuests = formData.get('allowGuests') !== 'false';
  const requiresApproval = formData.get('requiresApproval') === 'true';

  const updateInput: UpdateLeagueInput = {
    id: leagueId,
    name: name || existing.name,
    description,
    clubId,
    isPrivate,
    allowGuests,
    requiresApproval,
  };

  const result = await leagueRepo.update(updateInput);
  if (!result.ok) {
    return { ok: false, error: result.error.message };
  }

  revalidatePath(`/leagues/${existing.slug}`);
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

  revalidatePath(`/leagues`);
  return { ok: true, season: result.value };
}

export async function registerLeagueParticipantAction(formData: FormData) {
  const supabase = createClient();
  const seasonId = formData.get('seasonId') as string;
  const displayName = formData.get('displayName') as string;
  const { data: { user } } = await supabase.auth.getUser();
  const userId = user?.id || (formData.get('userId') as string) || null;

  const seasonRepo = createSupabaseLeagueSeasonRepository(supabase);
  const leagueRepo = createSupabaseLeagueRepository(supabase);

  const season = await seasonRepo.getById(seasonId);
  if (!season) {
    return { ok: false, error: 'Season not found' };
  }

  const league = await leagueRepo.getById(season.leagueId);
  if (!league) {
    return { ok: false, error: 'League not found' };
  }

  // Enforce Out-of-Club Guest Policy
  if (!league.allowGuests && league.clubId) {
    if (!userId) {
      return {
        ok: false,
        error: 'This league is restricted to club members. Please sign in to verify your membership.',
      };
    }

    const membershipRepo = createSupabaseClubMembershipRepository(supabase);
    const membership = await membershipRepo.getMemberForUser(league.clubId, userId);

    if (!membership || membership.status !== 'approved') {
      return {
        ok: false,
        error: 'This league is closed to external guests. Only approved club members may register.',
      };
    }
  }

  const input: RegisterLeagueParticipantInput = {
    seasonId,
    displayName,
    userId,
    clubId: league.clubId,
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

export async function deleteLeagueAction(leagueId: string) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: 'Unauthorized' };
  }

  const leagueRepo = createSupabaseLeagueRepository(supabase);
  const result = await deleteLeagueUseCase(leagueRepo, user.id, leagueId);
  if (!result.ok) {
    return { ok: false, error: result.error.message };
  }

  revalidatePath('/leagues');
  return { ok: true };
}

export async function restoreLeagueAction(leagueId: string) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: 'Unauthorized' };
  }

  const leagueRepo = createSupabaseLeagueRepository(supabase);
  const result = await restoreLeagueUseCase(leagueRepo, user.id, leagueId);
  if (!result.ok) {
    return { ok: false, error: result.error.message };
  }

  revalidatePath('/leagues');
  return { ok: true };
}

export async function permanentDeleteLeagueAction(leagueId: string) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: 'Unauthorized' };
  }

  const leagueRepo = createSupabaseLeagueRepository(supabase);
  const result = await permanentDeleteLeagueUseCase(leagueRepo, user.id, leagueId);
  if (!result.ok) {
    return { ok: false, error: result.error.message };
  }

  revalidatePath('/leagues');
  return { ok: true };
}


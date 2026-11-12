'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import {
  joinTournament,
  leaveTournament,
  updatePlayerRegistration,
  checkActiveTournamentSessions,
} from '@/application/join/join-use-cases';
import type {
  JoinPlayerExtra,
  TournamentSessionStatusQuery,
  TournamentSessionStatusResult,
} from '@/application/join/ports';
import { claimPlayerEntry } from '@/application/player/player-use-cases';
import { createJoinRepository } from '@/infrastructure/supabase/join-repository';
import { createPlayerDashboardRepository } from '@/infrastructure/supabase/player-dashboard-repository';
import type { PlayerIdentity } from '@/domain/player/identity';
import { createClient } from '@/lib/supabase/server';

export interface JoinResult {
  success?: boolean;
  error?: string;
  player?: {
    id: string;
    nickname: string;
    seed_number: number | null;
    tournament_id: string;
    user_id?: string | null;
    check_in_status?: string | null;
    fee_paid?: boolean | null;
    registration_data?: Record<string, string | number | boolean> | null;
    team_name?: string | null;
    team_player1_name?: string | null;
    team_player2_name?: string | null;
    is_unpaired?: boolean | null;
  };
}

function revalidateJoinPaths(slug: string, tournamentId: string) {
  revalidatePath(`/join/${slug}`);
  revalidatePath(`/tournaments/${slug}`);
  if (tournamentId) {
    revalidatePath(`/dashboard/tournaments/${tournamentId}`);
    revalidatePath(`/tournaments/${tournamentId}`);
    revalidatePath(`/tv/${tournamentId}`);
  }
}

export async function joinTournamentBySlugAction(
  slug: string,
  nickname: string,
  password?: string,
  registrationData?: Record<string, unknown>,
  extra?: JoinPlayerExtra,
  identity?: PlayerIdentity
): Promise<JoinResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let effectiveRegData = registrationData ?? {};
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('avatar_url')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.avatar_url && !effectiveRegData.avatar_url) {
      effectiveRegData = {
        ...effectiveRegData,
        avatar_url: profile.avatar_url,
      };
    }
  }

  const result = await joinTournament(
    createJoinRepository(supabase),
    slug,
    nickname,
    password,
    effectiveRegData,
    user?.id,
    extra,
    identity
  );
  if (!result.ok) return { error: result.error.message };

  const token = `auth_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
  try {
    cookies().set(`dartify_tourn_auth_${result.value.tournamentId}`, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
  } catch (error) {
    console.error('Failed to set tournament auth cookie on join:', error);
  }

  revalidateJoinPaths(slug, result.value.tournamentId);
  return { success: true, player: result.value.player };
}

export async function leaveTournamentAction(
  slug: string,
  playerId: string
): Promise<{ success?: boolean; error?: string }> {
  const supabase = createClient();

  const result = await leaveTournament(createJoinRepository(supabase), slug, playerId);
  if (!result.ok) return { error: result.error.message };

  revalidateJoinPaths(slug, result.value.tournamentId);
  return { success: true };
}

export async function updatePlayerRegistrationAction(
  slug: string,
  playerId: string,
  nickname: string,
  registrationData?: Record<string, unknown>,
  extra?: Partial<JoinPlayerExtra>,
  identity?: PlayerIdentity
): Promise<JoinResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const result = await updatePlayerRegistration(
    createJoinRepository(supabase),
    slug,
    playerId,
    nickname,
    registrationData,
    extra,
    user?.id,
    identity
  );
  if (!result.ok) return { error: result.error.message };

  revalidateJoinPaths(slug, result.value.tournamentId);
  return { success: true, player: result.value.player };
}

export async function claimGuestEntryAction(
  playerId: string
): Promise<{ success?: boolean; error?: string }> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Must be logged in to claim entry.' };
  }

  const repo = createPlayerDashboardRepository(supabase);
  const result = await claimPlayerEntry(repo, user.id, playerId);
  if (!result.ok) {
    return { error: result.error.message };
  }

  return { success: true };
}

export async function checkActiveTournamentSessionsAction(
  queries: TournamentSessionStatusQuery[]
): Promise<TournamentSessionStatusResult[]> {
  if (!queries || queries.length === 0) return [];
  const supabase = createClient();
  const repo = createJoinRepository(supabase);
  return checkActiveTournamentSessions(repo, queries);
}

'use server';

import { revalidatePath } from 'next/cache';
import { joinTournament, leaveTournament } from '@/application/join/join-use-cases';
import { createJoinRepository } from '@/infrastructure/supabase/join-repository';
import { createClient } from '@/lib/supabase/server';

export interface JoinResult {
  success?: boolean;
  error?: string;
  player?: {
    id: string;
    nickname: string;
    seed_number: number | null;
    tournament_id: string;
  };
}

function revalidateJoinPaths(slug: string, tournamentId: string) {
  revalidatePath(`/join/${slug}`);
  revalidatePath(`/dashboard/tournaments/${tournamentId}`);
}

export async function joinTournamentBySlugAction(
  slug: string,
  nickname: string,
  password?: string
): Promise<JoinResult> {
  const result = await joinTournament(createJoinRepository(createClient()), slug, nickname, password);
  if (!result.ok) return { error: result.error.message };

  revalidateJoinPaths(slug, result.value.tournamentId);
  return { success: true, player: result.value.player };
}

export async function leaveTournamentAction(
  slug: string,
  playerId: string
): Promise<{ success?: boolean; error?: string }> {
  const result = await leaveTournament(createJoinRepository(createClient()), slug, playerId);
  if (!result.ok) return { error: result.error.message };

  revalidateJoinPaths(slug, result.value.tournamentId);
  return { success: true };
}

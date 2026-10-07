'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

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

export async function joinTournamentBySlugAction(
  slug: string,
  nickname: string
): Promise<JoinResult> {
  const supabase = createClient();
  const trimmed = nickname?.trim();

  if (!trimmed || trimmed.length < 2) {
    return { error: 'Nickname must be at least 2 characters long.' };
  }
  if (trimmed.length > 30) {
    return { error: 'Nickname cannot exceed 30 characters.' };
  }

  // 1. Fetch tournament by public_slug
  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('id, name, status, max_players')
    .eq('public_slug', slug)
    .single();

  if (tournError || !tournament) {
    return { error: 'Tournament not found.' };
  }

  // 2. Check tournament status
  if (tournament.status !== 'open') {
    if (tournament.status === 'in_progress') {
      return { error: 'Tournament has already started.' };
    }
    return { error: 'Registration is closed for this tournament.' };
  }

  // 3. Check capacity
  const { count } = await supabase
    .from('players')
    .select('id', { count: 'exact', head: true })
    .eq('tournament_id', tournament.id);

  const currentCount = count || 0;
  if (currentCount >= tournament.max_players) {
    return { error: `Tournament capacity (${tournament.max_players} players) has been reached.` };
  }

  // 4. Check nickname collision
  const { data: existingPlayer } = await supabase
    .from('players')
    .select('id')
    .eq('tournament_id', tournament.id)
    .ilike('nickname', trimmed)
    .maybeSingle();

  if (existingPlayer) {
    return { error: `Nickname "${trimmed}" is already taken in this tournament.` };
  }

  // 5. Insert player
  const { data: newPlayer, error: insertError } = await supabase
    .from('players')
    .insert({
      tournament_id: tournament.id,
      nickname: trimmed,
      checked_in: true,
      seed_number: currentCount + 1,
    })
    .select('id, nickname, seed_number, tournament_id')
    .single();

  if (insertError) {
    if (insertError.code === '23505') {
      return { error: `Nickname "${trimmed}" is already registered in this tournament.` };
    }
    return { error: insertError.message };
  }

  revalidatePath(`/join/${slug}`);
  revalidatePath(`/dashboard/tournaments/${tournament.id}`);

  return {
    success: true,
    player: newPlayer,
  };
}

export async function leaveTournamentAction(
  slug: string,
  playerId: string
): Promise<{ success?: boolean; error?: string }> {
  const supabase = createClient();

  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('id, status')
    .eq('public_slug', slug)
    .single();

  if (tournError || !tournament) {
    return { error: 'Tournament not found.' };
  }

  if (tournament.status !== 'open') {
    return { error: 'Cannot leave after tournament has started.' };
  }

  const { error: deleteError } = await supabase
    .from('players')
    .delete()
    .eq('id', playerId)
    .eq('tournament_id', tournament.id);

  if (deleteError) {
    return { error: deleteError.message };
  }

  revalidatePath(`/join/${slug}`);
  revalidatePath(`/dashboard/tournaments/${tournament.id}`);

  return { success: true };
}

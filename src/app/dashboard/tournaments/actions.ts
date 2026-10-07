'use server';

import { createClient } from '@/lib/supabase/server';
import { generateTournamentSlug } from '@/lib/slug';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export interface CreateTournamentResult {
  error?: string;
  success?: boolean;
  tournamentId?: string;
  slug?: string;
}

export async function createTournamentAction(formData: FormData): Promise<CreateTournamentResult> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'You must be logged in as an organizer to create a tournament.' };
  }

  const name = (formData.get('name') as string)?.trim();
  const gameMode = (formData.get('game_mode') as string) || '501';
  const bracketType = (formData.get('bracket_type') as string) || 'single_elimination';
  const boardsCount = parseInt((formData.get('boards_count') as string) || '2', 10);
  const maxPlayers = parseInt((formData.get('max_players') as string) || '16', 10);
  const legsToWin = parseInt((formData.get('legs_to_win') as string) || '2', 10);

  // Validations
  if (!name || name.length < 3) {
    return { error: 'Tournament name must be at least 3 characters long.' };
  }

  if (isNaN(boardsCount) || boardsCount < 1 || boardsCount > 32) {
    return { error: 'Number of boards must be between 1 and 32.' };
  }

  if (isNaN(maxPlayers) || maxPlayers < 2 || maxPlayers > 128) {
    return { error: 'Max players must be between 2 and 128.' };
  }

  if (isNaN(legsToWin) || legsToWin < 1 || legsToWin > 10) {
    return { error: 'Legs to win must be between 1 and 10.' };
  }

  let slug = generateTournamentSlug(name);

  // Check slug uniqueness
  const { data: existingSlug } = await supabase
    .from('tournaments')
    .select('id')
    .eq('public_slug', slug)
    .maybeSingle();

  if (existingSlug) {
    slug = `${slug}-${Math.random().toString(36).substring(2, 6)}`;
  }

  // Insert tournament
  const { data: tournament, error: tournamentError } = await supabase
    .from('tournaments')
    .insert({
      organizer_id: user.id,
      name,
      public_slug: slug,
      game_mode: gameMode,
      bracket_type: bracketType,
      boards_count: boardsCount,
      max_players: maxPlayers,
      legs_to_win: legsToWin,
      status: 'open',
    })
    .select()
    .single();

  if (tournamentError || !tournament) {
    console.error('Error creating tournament:', tournamentError);
    return { error: tournamentError?.message || 'Failed to create tournament. Please try again.' };
  }

  // Create initial boards for tournament
  const boards = Array.from({ length: boardsCount }, (_, i) => ({
    tournament_id: tournament.id,
    board_number: i + 1,
    status: 'idle',
  }));

  const { error: boardsError } = await supabase.from('boards').insert(boards);
  if (boardsError) {
    console.error('Error creating tournament boards:', boardsError);
    // Note: Tournament is still created, boards can be provisioned or retried
  }

  revalidatePath('/dashboard');
  revalidatePath(`/dashboard/tournaments/${tournament.id}`);

  // Redirect to the newly created tournament details view
  redirect(`/dashboard/tournaments/${tournament.id}`);
}

export async function startTournamentAction(tournamentId: string) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized' };
  }

  // Update status to in_progress
  const { error } = await supabase
    .from('tournaments')
    .update({ status: 'in_progress' })
    .eq('id', tournamentId)
    .eq('organizer_id', user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/dashboard');
  revalidatePath(`/dashboard/tournaments/${tournamentId}`);
  return { success: true };
}

export async function updateTournamentAction(
  tournamentId: string,
  formData: FormData
): Promise<CreateTournamentResult> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'You must be logged in as an organizer to update a tournament.' };
  }

  // Fetch current tournament to verify ownership and status
  const { data: currentTournament, error: fetchError } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', tournamentId)
    .eq('organizer_id', user.id)
    .single();

  if (fetchError || !currentTournament) {
    return { error: 'Tournament not found or unauthorized.' };
  }

  if (currentTournament.status !== 'open') {
    return { error: 'Tournament settings can only be edited before starting matches.' };
  }

  const name = (formData.get('name') as string)?.trim();
  const gameMode = (formData.get('game_mode') as string) || '501';
  const bracketType = (formData.get('bracket_type') as string) || 'single_elimination';
  const boardsCount = parseInt((formData.get('boards_count') as string) || '2', 10);
  const maxPlayers = parseInt((formData.get('max_players') as string) || '16', 10);
  const legsToWin = parseInt((formData.get('legs_to_win') as string) || '2', 10);

  // Validations
  if (!name || name.length < 3) {
    return { error: 'Tournament name must be at least 3 characters long.' };
  }

  if (isNaN(boardsCount) || boardsCount < 1 || boardsCount > 32) {
    return { error: 'Number of boards must be between 1 and 32.' };
  }

  if (isNaN(maxPlayers) || maxPlayers < 2 || maxPlayers > 128) {
    return { error: 'Max players must be between 2 and 128.' };
  }

  if (isNaN(legsToWin) || legsToWin < 1 || legsToWin > 10) {
    return { error: 'Legs to win must be between 1 and 10.' };
  }

  // Update tournament details
  const { error: updateError } = await supabase
    .from('tournaments')
    .update({
      name,
      game_mode: gameMode,
      bracket_type: bracketType,
      boards_count: boardsCount,
      max_players: maxPlayers,
      legs_to_win: legsToWin,
      updated_at: new Date().toISOString(),
    })
    .eq('id', tournamentId)
    .eq('organizer_id', user.id);

  if (updateError) {
    console.error('Error updating tournament:', updateError);
    return { error: updateError.message };
  }

  // Synchronize venue boards
  const { data: currentBoards } = await supabase
    .from('boards')
    .select('*')
    .eq('tournament_id', tournamentId)
    .order('board_number', { ascending: true });

  const currentCount = currentBoards?.length || 0;

  if (boardsCount > currentCount) {
    const newBoards = [];
    for (let i = currentCount + 1; i <= boardsCount; i++) {
      newBoards.push({
        tournament_id: tournamentId,
        board_number: i,
        status: 'idle',
      });
    }
    await supabase.from('boards').insert(newBoards);
  } else if (boardsCount < currentCount) {
    await supabase
      .from('boards')
      .delete()
      .eq('tournament_id', tournamentId)
      .gt('board_number', boardsCount);
  }

  revalidatePath('/dashboard');
  revalidatePath(`/dashboard/tournaments/${tournamentId}`);

  redirect(`/dashboard/tournaments/${tournamentId}`);
}

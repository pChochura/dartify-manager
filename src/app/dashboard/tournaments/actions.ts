'use server';

import { createClient } from '@/lib/supabase/server';
import { generateTournamentSlug } from '@/lib/slug';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { serializeTournamentPhases, validateTournamentPhases } from '@/domain/tournament/phases';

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

  const phases = parsePhases(formData.get('phases'), maxPlayers);
  if (!phases) {
    return { error: 'Phase settings are invalid. Check phase order, match lengths, group counts, and qualifiers.' };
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
      bracket_type: phases[0].format,
      boards_count: boardsCount,
      max_players: maxPlayers,
      legs_to_win: legsToWin,
      phases: serializeTournamentPhases(phases),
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
    pin: String(Math.floor(1000 + Math.random() * 9000)),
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

import {
  startTournamentWithEngine,
  completeMatchAndAdvance,
  resetMatchResult,
  assignIdleBoardsToQueuedMatches,
  GenerateBracketOptions,
} from '@/infrastructure/supabase/tournament-engine';

export async function startTournamentAction(
  tournamentId: string,
  options?: GenerateBracketOptions
) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized' };
  }

  const result = await startTournamentWithEngine(supabase, tournamentId, user.id, options);
  if (result.error) {
    return { error: result.error };
  }

  revalidatePath('/dashboard');
  revalidatePath(`/dashboard/tournaments/${tournamentId}`);
  return { success: true, dimensions: result.dimensions };
}

export async function advanceMatchWinnerAction(
  tournamentId: string,
  matchId: string,
  winnerId: string,
  scores?: { player1LegsWon?: number; player2LegsWon?: number }
) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized' };
  }

  // Verify tournament ownership
  const { data: tournament } = await supabase
    .from('tournaments')
    .select('id, organizer_id')
    .eq('id', tournamentId)
    .single();

  if (!tournament || tournament.organizer_id !== user.id) {
    return { error: 'Unauthorized' };
  }

  const result = await completeMatchAndAdvance(supabase, tournamentId, matchId, winnerId, {
    status: 'completed',
    player1LegsWon: scores?.player1LegsWon,
    player2LegsWon: scores?.player2LegsWon,
  });

  if (result.error) {
    return { error: result.error };
  }

  revalidatePath(`/dashboard/tournaments/${tournamentId}`);
  return { success: true };
}

export async function walkoverMatchAction(
  tournamentId: string,
  matchId: string,
  winnerId: string
) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized' };
  }

  const { data: tournament } = await supabase
    .from('tournaments')
    .select('id, organizer_id')
    .eq('id', tournamentId)
    .single();

  if (!tournament || tournament.organizer_id !== user.id) {
    return { error: 'Unauthorized' };
  }

  const result = await completeMatchAndAdvance(supabase, tournamentId, matchId, winnerId, {
    status: 'walkover',
  });

  if (result.error) {
    return { error: result.error };
  }

  revalidatePath(`/dashboard/tournaments/${tournamentId}`);
  return { success: true };
}

export async function resetMatchResultAction(
  tournamentId: string,
  matchId: string
) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized' };
  }

  const { data: tournament } = await supabase
    .from('tournaments')
    .select('id, organizer_id')
    .eq('id', tournamentId)
    .single();

  if (!tournament || tournament.organizer_id !== user.id) {
    return { error: 'Unauthorized' };
  }

  const result = await resetMatchResult(supabase, tournamentId, matchId);
  if (result.error) {
    return { error: result.error };
  }

  revalidatePath(`/dashboard/tournaments/${tournamentId}`);
  return { success: true };
}

export async function reassignMatchBoardAction(
  tournamentId: string,
  matchId: string,
  targetBoardId: string | null
) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized' };
  }

  // Verify tournament ownership
  const { data: tournament } = await supabase
    .from('tournaments')
    .select('id, organizer_id')
    .eq('id', tournamentId)
    .single();

  if (!tournament || tournament.organizer_id !== user.id) {
    return { error: 'Unauthorized' };
  }

  const now = new Date().toISOString();

  // 1. Fetch current match
  const { data: currentMatch } = await supabase
    .from('matches')
    .select('*')
    .eq('id', matchId)
    .eq('tournament_id', tournamentId)
    .single();

  if (!currentMatch) {
    return { error: 'Match not found.' };
  }

  const oldBoardId = currentMatch.board_id;

  // Case A: Unassigning board from this match
  if (!targetBoardId) {
    if (oldBoardId) {
      await supabase
        .from('boards')
        .update({ status: 'idle', current_match_id: null, updated_at: now })
        .eq('id', oldBoardId);
    }

    await supabase
      .from('matches')
      .update({ board_id: null, status: 'pending', updated_at: now })
      .eq('id', matchId);

    // Run distributor for other waiting matches
    await assignIdleBoardsToQueuedMatches(supabase, tournamentId);

    revalidatePath(`/dashboard/tournaments/${tournamentId}`);
    return { success: true };
  }

  // Case B: Assigning targetBoardId (possibly resolving conflict with duplicate)
  const { data: otherMatches } = await supabase
    .from('matches')
    .select('*')
    .eq('tournament_id', tournamentId)
    .eq('board_id', targetBoardId)
    .neq('id', matchId);

  // If another match currently uses this board, mark that other match as empty (unassigned)
  if (otherMatches && otherMatches.length > 0) {
    for (const otherMatch of otherMatches) {
      await supabase
        .from('matches')
        .update({
          board_id: null,
          status: 'pending',
          updated_at: now,
        })
        .eq('id', otherMatch.id);
    }
  }

  // If current match had a different board earlier, free that previous board
  if (oldBoardId && oldBoardId !== targetBoardId) {
    await supabase
      .from('boards')
      .update({ status: 'idle', current_match_id: null, updated_at: now })
      .eq('id', oldBoardId);
  }

  // Assign target board to this match
  await supabase
    .from('matches')
    .update({
      board_id: targetBoardId,
      status: 'in_progress',
      started_at: currentMatch.started_at || now,
      updated_at: now,
    })
    .eq('id', matchId);

  // Mark target board active with this match
  await supabase
    .from('boards')
    .update({
      status: 'active',
      current_match_id: matchId,
      updated_at: now,
    })
    .eq('id', targetBoardId);

  // If previous board was freed, run distributor for other waiting matches
  if (oldBoardId && oldBoardId !== targetBoardId) {
    await assignIdleBoardsToQueuedMatches(supabase, tournamentId);
  }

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

  const phases = parsePhases(formData.get('phases'), maxPlayers);
  if (!phases) {
    return { error: 'Phase settings are invalid. Check phase order, match lengths, group counts, and qualifiers.' };
  }

  // Update tournament details
  const { error: updateError } = await supabase
    .from('tournaments')
    .update({
      name,
      game_mode: gameMode,
      bracket_type: phases[0].format,
      boards_count: boardsCount,
      max_players: maxPlayers,
      legs_to_win: legsToWin,
      phases: serializeTournamentPhases(phases),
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
        pin: String(Math.floor(1000 + Math.random() * 9000)),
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

function parsePhases(value: FormDataEntryValue | null, maxPlayers: number) {
  if (typeof value !== 'string') return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }

  const phases = validateTournamentPhases(parsed);
  if (!phases) return null;

  for (const phase of phases) {
    if (
      (phase.format === 'groups' || phase.format === 'round_robin') &&
      (
        phase.groupCount > Math.floor(maxPlayers / 2) ||
        phase.qualifiersPerGroup > Math.floor(maxPlayers / phase.groupCount)
      )
    ) {
      return null;
    }
  }
  return phases;
}

export async function addPlayerAction(tournamentId: string, nickname: string) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized' };
  }

  const trimmed = nickname.trim();
  if (trimmed.length < 2) {
    return { error: 'Nickname must be at least 2 characters long.' };
  }
  if (trimmed.length > 30) {
    return { error: 'Nickname cannot exceed 30 characters.' };
  }

  // Check tournament ownership & status
  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('id, status, max_players, organizer_id')
    .eq('id', tournamentId)
    .single();

  if (tournError || !tournament || tournament.organizer_id !== user.id) {
    return { error: 'Tournament not found or unauthorized.' };
  }

  if (tournament.status !== 'open') {
    return { error: 'Cannot add players to a tournament that is not open.' };
  }

  // Check existing players count
  const { count } = await supabase
    .from('players')
    .select('id', { count: 'exact', head: true })
    .eq('tournament_id', tournamentId);

  if (count !== null && count >= tournament.max_players) {
    return { error: `Player capacity (${tournament.max_players}) has been reached.` };
  }

  // Insert player
  const { data: newPlayer, error: insertError } = await supabase
    .from('players')
    .insert({
      tournament_id: tournamentId,
      nickname: trimmed,
      checked_in: true,
      seed_number: (count || 0) + 1,
    })
    .select()
    .single();

  if (insertError) {
    if (insertError.code === '23505') {
      return { error: `Player with nickname "${trimmed}" is already registered in this tournament.` };
    }
    return { error: insertError.message };
  }

  revalidatePath(`/dashboard/tournaments/${tournamentId}`);
  return { success: true, player: newPlayer };
}

export async function bulkAddPlayersAction(tournamentId: string, rawText: string) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized' };
  }

  // Split and sanitize nicknames
  const names = rawText
    .split(/[\n,;]+/)
    .map((n) => n.trim())
    .filter((n) => n.length >= 2);

  if (names.length === 0) {
    return { error: 'No valid nicknames found.' };
  }

  // Deduplicate within the input list
  const uniqueNames: string[] = [];
  const seen = new Set<string>();
  for (const name of names) {
    const lower = name.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      uniqueNames.push(name);
    }
  }

  // Check tournament ownership & status
  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('id, status, max_players, organizer_id')
    .eq('id', tournamentId)
    .single();

  if (tournError || !tournament || tournament.organizer_id !== user.id) {
    return { error: 'Tournament not found or unauthorized.' };
  }

  if (tournament.status !== 'open') {
    return { error: 'Cannot add players to a tournament that is not open.' };
  }

  // Check current count and existing nicknames
  const { data: existingPlayers } = await supabase
    .from('players')
    .select('nickname')
    .eq('tournament_id', tournamentId);

  const existingCount = existingPlayers?.length || 0;
  if (existingCount + uniqueNames.length > tournament.max_players) {
    const availableSlots = tournament.max_players - existingCount;
    return { error: `Cannot add ${uniqueNames.length} players. Only ${availableSlots} slot(s) remaining (max ${tournament.max_players}).` };
  }

  const existingNicknames = new Set(existingPlayers?.map((p) => p.nickname.toLowerCase()) || []);
  const duplicates = uniqueNames.filter((name) => existingNicknames.has(name.toLowerCase()));
  if (duplicates.length > 0) {
    return { error: `The following nicknames are already registered: ${duplicates.join(', ')}` };
  }

  // Batch insert
  const records = uniqueNames.map((name, index) => ({
    tournament_id: tournamentId,
    nickname: name,
    checked_in: true,
    seed_number: existingCount + index + 1,
  }));

  const { error: insertError } = await supabase.from('players').insert(records);
  if (insertError) {
    return { error: insertError.message };
  }

  revalidatePath(`/dashboard/tournaments/${tournamentId}`);
  return { success: true, count: records.length };
}

export async function removePlayerAction(tournamentId: string, playerId: string) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized' };
  }

  // Check tournament ownership & status
  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('id, status, organizer_id')
    .eq('id', tournamentId)
    .single();

  if (tournError || !tournament || tournament.organizer_id !== user.id) {
    return { error: 'Tournament not found or unauthorized.' };
  }

  if (tournament.status !== 'open') {
    return { error: 'Cannot remove players from an ongoing or completed tournament.' };
  }

  const { error: deleteError } = await supabase
    .from('players')
    .delete()
    .eq('id', playerId)
    .eq('tournament_id', tournamentId);

  if (deleteError) {
    return { error: deleteError.message };
  }

  revalidatePath(`/dashboard/tournaments/${tournamentId}`);
  return { success: true };
}

export async function resetTournamentAction(tournamentId: string) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized' };
  }

  // Check tournament ownership
  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('id, status, organizer_id')
    .eq('id', tournamentId)
    .single();

  if (tournError || !tournament || tournament.organizer_id !== user.id) {
    return { error: 'Tournament not found or unauthorized.' };
  }

  // Reset tournament status back to open
  const { error: updateError } = await supabase
    .from('tournaments')
    .update({ 
      status: 'open',
      updated_at: new Date().toISOString()
    })
    .eq('id', tournamentId)
    .eq('organizer_id', user.id);

  if (updateError) {
    return { error: updateError.message };
  }

  // Clear any existing matches
  await supabase
    .from('matches')
    .delete()
    .eq('tournament_id', tournamentId);

  // Reset boards back to idle
  await supabase
    .from('boards')
    .update({ 
      status: 'idle',
      current_match_id: null,
      updated_at: new Date().toISOString()
    })
    .eq('tournament_id', tournamentId);

  revalidatePath('/dashboard');
  revalidatePath(`/dashboard/tournaments/${tournamentId}`);
  return { success: true };
}

export async function deleteTournamentAction(tournamentId: string) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized' };
  }

  // Check tournament ownership
  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('id, organizer_id')
    .eq('id', tournamentId)
    .single();

  if (tournError || !tournament || tournament.organizer_id !== user.id) {
    return { error: 'Tournament not found or unauthorized.' };
  }

  // Delete tournament (cascades to players, boards, matches, ads)
  const { error: deleteError } = await supabase
    .from('tournaments')
    .delete()
    .eq('id', tournamentId)
    .eq('organizer_id', user.id);

  if (deleteError) {
    return { error: deleteError.message };
  }

  revalidatePath('/dashboard');
  redirect('/dashboard');
}

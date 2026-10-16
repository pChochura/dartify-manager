'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { tournamentAuthCookie } from '@/app/match/actions';
import { createTournamentAuthToken, isValidTournamentPassword } from '@/domain/tournament/password';
import {
  addPlayer,
  bulkAddPlayers,
  cloneTournament,
  confirmAllPlayers,
  createTournament,
  deleteTournament,
  reassignMatchBoard,
  removePlayer,
  resetTournament,
  updatePlayerCheckIn,
  updatePlayerDetails,
  updatePlayerFeePaid,
  updateTournament,
} from '@/application/tournament/tournament-use-cases';
import { createTournamentDeps } from '@/infrastructure/supabase/tournament-repositories';
import {
  completeMatchAndAdvance,
  resetMatchResult,
  startTournamentWithEngine,
  assignIdleBoardsToQueuedMatches,
  type GenerateBracketOptions,
} from '@/infrastructure/supabase/tournament-engine';
import { validateTournamentSettings, type TournamentSettingsInput } from '@/domain/tournament/settings';
import type { BoardDispatchMode } from '@/domain/tournament/board-allocation';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';

type TournamentUpdate = Database['public']['Tables']['tournaments']['Update'];

export interface CreateTournamentResult {
  error?: string;
  success?: boolean;
  tournamentId?: string;
  slug?: string;
}

const UNAUTHORIZED = 'Unauthorized';

function settingsFromForm(formData: FormData): TournamentSettingsInput {
  const text = (key: string) => (formData.get(key) as string | null) ?? null;
  const phases = formData.get('phases');
  const isPrivateRaw = formData.get('is_private');
  const isPrivate = isPrivateRaw === 'true' || isPrivateRaw === 'on';
  const hasGroupRefereesRaw = formData.get('has_group_referees');
  const hasGroupReferees =
    hasGroupRefereesRaw === null
      ? true
      : hasGroupRefereesRaw === 'true' || hasGroupRefereesRaw === 'on';
  const registrationFields = formData.get('registration_fields');
  const boardNumbersJson = text('board_numbers');
  return {
    name: text('name'),
    gameMode: text('game_mode'),
    boardsCount: text('boards_count'),
    boardNumbersJson,
    maxPlayers: text('max_players'),
    legsToWin: text('legs_to_win'),
    phasesJson: typeof phases === 'string' ? phases : null,
    isPrivate,
    password: text('password'),
    hasGroupReferees,
    registrationFieldsJson: typeof registrationFields === 'string' ? registrationFields : null,
  };
}

/** Resolves the signed-in organizer and the dependencies bound to their session. */
async function organizerContext() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user, deps: createTournamentDeps(supabase) };
}

function revalidateTournament(tournamentId: string, includeDashboard = false) {
  if (includeDashboard) revalidatePath('/dashboard');
  revalidatePath(`/dashboard/tournaments/${tournamentId}`);
  revalidatePath(`/dashboard/tournaments/${tournamentId}`, 'page');
}

export async function createTournamentAction(formData: FormData): Promise<CreateTournamentResult> {
  const { user, deps, supabase } = await organizerContext();
  if (!user) return { error: 'You must be logged in as an organizer to create a tournament.' };

  const settings = settingsFromForm(formData);
  const validated = validateTournamentSettings(settings);
  if (!validated.ok) return { error: validated.error.message };

  if (validated.value.boardNumbers && validated.value.boardNumbers.length > 0) {
    const { data: activeTournaments } = await supabase
      .from('tournaments')
      .select('id, name, boards(board_number)')
      .eq('organizer_id', user.id)
      .in('status', ['open', 'in_progress']);

    if (activeTournaments) {
      for (const t of activeTournaments) {
        const allocated = (t.boards as Array<{ board_number: number }>)?.map((b) => b.board_number) || [];
        const conflict = validated.value.boardNumbers.find((num) => allocated.includes(num));
        if (conflict) {
          return {
            error: `Board #${conflict} is currently allocated to "${t.name}". Please select free boards only.`,
          };
        }
      }
    }
  }

  const result = await createTournament(deps, user.id, settings);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(result.value.id, true);
  redirect(`/dashboard/tournaments/${result.value.id}`);
}

export async function updateTournamentAction(
  tournamentId: string,
  formData: FormData
): Promise<CreateTournamentResult> {
  const { user, deps, supabase } = await organizerContext();
  if (!user) return { error: 'You must be logged in as an organizer to update a tournament.' };

  const settings = settingsFromForm(formData);
  const validated = validateTournamentSettings(settings);
  if (!validated.ok) return { error: validated.error.message };

  if (validated.value.boardNumbers && validated.value.boardNumbers.length > 0) {
    const { data: activeTournaments } = await supabase
      .from('tournaments')
      .select('id, name, boards(board_number)')
      .eq('organizer_id', user.id)
      .neq('id', tournamentId)
      .in('status', ['open', 'in_progress']);

    if (activeTournaments) {
      for (const t of activeTournaments) {
        const allocated = (t.boards as Array<{ board_number: number }>)?.map((b) => b.board_number) || [];
        const conflict = validated.value.boardNumbers.find((num) => allocated.includes(num));
        if (conflict) {
          return {
            error: `Board #${conflict} is currently allocated to "${t.name}". Please select free boards only.`,
          };
        }
      }
    }
  }

  const result = await updateTournament(deps, user.id, tournamentId, settings);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId, true);
  redirect(`/dashboard/tournaments/${tournamentId}`);
}

export async function startTournamentAction(tournamentId: string, options?: GenerateBracketOptions) {
  const { supabase, user } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await startTournamentWithEngine(supabase, tournamentId, user.id, options);
  if (result.error) return { error: result.error };

  revalidateTournament(tournamentId, true);
  return { success: true, dimensions: result.dimensions };
}

export async function advanceMatchWinnerAction(
  tournamentId: string,
  matchId: string,
  winnerId: string,
  scores?: { player1LegsWon?: number; player2LegsWon?: number }
) {
  const { supabase, user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };
  if (!(await deps.tournaments.findOwned(tournamentId, user.id))) return { error: UNAUTHORIZED };

  const result = await completeMatchAndAdvance(supabase, tournamentId, matchId, winnerId, {
    status: 'completed',
    player1LegsWon: scores?.player1LegsWon,
    player2LegsWon: scores?.player2LegsWon,
  });
  if (result.error) return { error: result.error };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function walkoverMatchAction(tournamentId: string, matchId: string, winnerId: string) {
  const { supabase, user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };
  if (!(await deps.tournaments.findOwned(tournamentId, user.id))) return { error: UNAUTHORIZED };

  const result = await completeMatchAndAdvance(supabase, tournamentId, matchId, winnerId, { status: 'walkover' });
  if (result.error) return { error: result.error };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function resetMatchResultAction(tournamentId: string, matchId: string) {
  const { supabase, user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };
  if (!(await deps.tournaments.findOwned(tournamentId, user.id))) return { error: UNAUTHORIZED };

  const result = await resetMatchResult(supabase, tournamentId, matchId);
  if (result.error) return { error: result.error };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function reassignMatchBoardAction(
  tournamentId: string,
  matchId: string,
  targetBoardId: string | null
) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await reassignMatchBoard(deps, user.id, tournamentId, matchId, targetBoardId);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function addPlayerAction(tournamentId: string, nickname: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await addPlayer(deps, user.id, tournamentId, nickname);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true, player: result.value };
}

export async function bulkAddPlayersAction(tournamentId: string, rawText: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await bulkAddPlayers(deps, user.id, tournamentId, rawText);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true, count: result.value.count };
}

export async function removePlayerAction(tournamentId: string, playerId: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await removePlayer(deps, user.id, tournamentId, playerId);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function updatePlayerCheckInAction(
  tournamentId: string,
  playerId: string,
  checkInStatus: string,
  feePaid?: boolean
) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await updatePlayerCheckIn(deps, user.id, tournamentId, playerId, checkInStatus, feePaid);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function updatePlayerFeePaidAction(
  tournamentId: string,
  playerId: string,
  feePaid: boolean
) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await updatePlayerFeePaid(deps, user.id, tournamentId, playerId, feePaid);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function confirmAllPlayersAction(tournamentId: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await confirmAllPlayers(deps, user.id, tournamentId);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true, count: result.value.count };
}

export async function updatePlayerDetailsAction(
  tournamentId: string,
  playerId: string,
  data: {
    nickname?: string;
    registrationData?: Record<string, string | number | boolean>;
    feePaid?: boolean;
    checkInStatus?: string;
  }
) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await updatePlayerDetails(deps, user.id, tournamentId, playerId, data);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function resetTournamentAction(tournamentId: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await resetTournament(deps, user.id, tournamentId);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId, true);
  return { success: true };
}

export async function deleteTournamentAction(tournamentId: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await deleteTournament(deps, user.id, tournamentId);
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/dashboard');
  redirect('/dashboard');
}

export async function cloneTournamentAction(
  sourceTournamentId: string,
  customName?: string
): Promise<CreateTournamentResult> {
  const { user, deps } = await organizerContext();
  if (!user) return { error: 'You must be logged in as an organizer to clone a tournament.' };

  const result = await cloneTournament(deps, user.id, sourceTournamentId, customName);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(result.value.id, true);
  return { success: true, tournamentId: result.value.id, slug: result.value.slug };
}

export async function updateBoardDispatchSettingsAction(
  tournamentId: string,
  settings: {
    autoAssignBoards?: boolean;
    boardDispatchMode?: 'dynamic' | 'group_pinned' | 'manual';
  }
) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const updates: TournamentUpdate = { updated_at: new Date().toISOString() };
  if (settings.autoAssignBoards !== undefined) updates.auto_assign_boards = settings.autoAssignBoards;
  if (settings.boardDispatchMode !== undefined) updates.board_dispatch_mode = settings.boardDispatchMode;

  const { error } = await supabase
    .from('tournaments')
    .update(updates)
    .eq('id', tournamentId)
    .eq('organizer_id', user.id);

  if (error) return { error: error.message };

  if (settings.autoAssignBoards !== false && settings.boardDispatchMode !== 'manual') {
    await assignIdleBoardsToQueuedMatches(supabase, tournamentId);
  }

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function dispatchReadyMatchesAction(
  tournamentId: string,
  dispatchMode?: BoardDispatchMode
) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await assignIdleBoardsToQueuedMatches(supabase, tournamentId, {
    forceDispatch: true,
    dispatchMode,
  });
  revalidateTournament(tournamentId);
  return { success: true, assignedCount: result.assigned, allocations: result.allocations ?? [] };
}

export async function recallCallingMatchAction(
  tournamentId: string,
  matchId: string,
  boardId: string
) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const now = new Date().toISOString();
  await supabase
    .from('matches')
    .update({ board_id: null, status: 'pending', updated_at: now })
    .eq('id', matchId)
    .eq('tournament_id', tournamentId);

  await supabase
    .from('boards')
    .update({ current_match_id: null, status: 'idle', updated_at: now })
    .eq('id', boardId)
    .eq('tournament_id', tournamentId);

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function callMatchToBoardAction(
  tournamentId: string,
  matchId: string,
  boardId: string
) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const now = new Date().toISOString();
  const { error: matchError } = await supabase
    .from('matches')
    .update({ board_id: boardId, status: 'calling', updated_at: now })
    .eq('id', matchId)
    .eq('tournament_id', tournamentId);
  if (matchError) return { error: matchError.message };

  const { error: boardError } = await supabase
    .from('boards')
    .update({ current_match_id: matchId, status: 'calling', updated_at: now })
    .eq('id', boardId)
    .eq('tournament_id', tournamentId);
  if (boardError) return { error: boardError.message };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function updateTournamentPasswordAction(
  tournamentId: string,
  newPassword: string
): Promise<{ success: boolean; newPassword?: string; error?: string }> {
  const { user, supabase } = await organizerContext();
  if (!user) return { success: false, error: 'Organizer authentication required.' };

  const trimmed = newPassword.trim();
  if (!isValidTournamentPassword(trimmed)) {
    return { success: false, error: 'Password must be between 2 and 64 characters.' };
  }

  // Ensure user is the organizer of the tournament
  const { data: tournament, error: fetchErr } = await supabase
    .from('tournaments')
    .select('id, organizer_id')
    .eq('id', tournamentId)
    .single();

  if (fetchErr || !tournament || tournament.organizer_id !== user.id) {
    return { success: false, error: 'Unauthorized to modify tournament password.' };
  }

  const normalized = trimmed.toUpperCase();
  const { error: updateErr } = await supabase
    .from('tournaments')
    .update({ password: normalized })
    .eq('id', tournamentId);

  if (updateErr) {
    return { success: false, error: updateErr.message };
  }

  try {
    const token = createTournamentAuthToken(tournamentId, normalized);
    cookies().set(tournamentAuthCookie(tournamentId), token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
  } catch (err) {
    console.error('Failed to set organizer tournament auth cookie:', err);
  }

  revalidateTournament(tournamentId, false);
  revalidatePath(`/tv/${tournamentId}`);
  revalidatePath(`/board/[id]`, 'page');
  revalidatePath(`/match/[id]`, 'page');
  return { success: true, newPassword: normalized };
}

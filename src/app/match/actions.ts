'use server';

import { createClient } from '@/lib/supabase/server';
import { Database } from '@/types/database';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { recordThrow } from '@/application/match/record-throw';
import { undoLastThrow } from '@/application/match/undo-last-throw';
import { finalizeMatch, startMatch } from '@/application/match/match-lifecycle';
import { createMatchDeps } from '@/infrastructure/supabase/match-repositories';
import { matchToRow, throwToRow } from '@/infrastructure/supabase/match-mappers';

export type ThrowRow = Database['public']['Tables']['throws']['Row'];
export type MatchRow = Database['public']['Tables']['matches']['Row'];

export interface RecordThrowResult {
  error?: string;
  success?: boolean;
  bust?: boolean;
  legWon?: boolean;
  matchWon?: boolean;
  winnerId?: string;
  nextLeg?: number;
  scoreAfter?: number;
  restoredScore?: number;
  nextTurnPlayerId?: string | null;
  player1LegsWon?: number;
  player2LegsWon?: number;
  updatedMatch?: MatchRow;
  newThrow?: ThrowRow;
}

export interface UndoThrowResult {
  error?: string;
  success?: boolean;
  updatedMatch?: MatchRow;
  undoneThrowId?: string;
}

function revalidateMatchPaths(matchId: string, tournamentId: string, includeDashboard = false) {
  revalidatePath(`/match/${matchId}`);
  revalidatePath(`/tv/${tournamentId}`);
  if (includeDashboard) revalidatePath(`/dashboard/tournaments/${tournamentId}`);
}

export async function recordThrowAction(
  matchId: string,
  playerId: string,
  pointsScored: number,
  isManualBust = false
): Promise<RecordThrowResult> {
  const result = await recordThrow(createMatchDeps(createClient()), { matchId, playerId, pointsScored, isManualBust });
  if (!result.ok) return { error: result.error.message };

  const { value } = result;
  revalidateMatchPaths(matchId, value.tournamentId, value.kind === 'match_won');

  return {
    success: true,
    bust: value.kind === 'bust' ? true : undefined,
    legWon: value.kind === 'leg_won' || value.kind === 'match_won' ? true : undefined,
    matchWon: value.kind === 'match_won' ? true : undefined,
    winnerId: value.winnerId,
    nextLeg: value.nextLeg,
    scoreAfter: value.scoreAfter,
    restoredScore: value.restoredScore,
    nextTurnPlayerId: value.nextTurnPlayerId,
    player1LegsWon: value.player1LegsWon,
    player2LegsWon: value.player2LegsWon,
    updatedMatch: value.match ? matchToRow(value.match) : undefined,
    newThrow: value.newThrow ? throwToRow(value.newThrow) : undefined,
  };
}

export async function undoLastThrowAction(matchId: string): Promise<UndoThrowResult> {
  const result = await undoLastThrow(createMatchDeps(createClient()), matchId);
  if (!result.ok) return { error: result.error.message };

  revalidateMatchPaths(matchId, result.value.tournamentId);
  return {
    success: true,
    updatedMatch: result.value.match ? matchToRow(result.value.match) : undefined,
    undoneThrowId: result.value.undoneThrowId,
  };
}

export async function finalizeMatchScorerAction(matchId: string, winnerId: string) {
  const result = await finalizeMatch(createMatchDeps(createClient()), matchId, winnerId);
  if (!result.ok) return { error: result.error.message };

  revalidateMatchPaths(matchId, result.value.tournamentId, true);
  return { success: true };
}

/** Manually starts a called match, transitioning it to in_progress and board to active. */
export async function startMatchAction(matchId: string): Promise<{ success: boolean; error?: string }> {
  const result = await startMatch(createMatchDeps(createClient()), matchId);
  if (!result.ok) return { success: false, error: result.error.message };

  revalidateMatchPaths(matchId, result.value.tournamentId, true);
  return { success: true };
}

export interface VerifyBoardPinResult {
  success: boolean;
  error?: string;
  boardNumber?: number;
  tournamentId?: string;
  pinVersion?: number;
}

export async function verifyBoardPinAction(
  boardId: string,
  enteredPin: string
): Promise<VerifyBoardPinResult> {
  if (!boardId || !enteredPin) {
    return { success: false, error: 'Enter board PIN code.' };
  }

  const supabase = createClient();
  const { data: board, error } = await supabase
    .from('boards')
    .select('id, tournament_id, board_number, pin, pin_version, pin_session_token')
    .eq('id', boardId)
    .single();

  if (error || !board) {
    return { success: false, error: 'Specified board not found.' };
  }

  const currentPin = board.pin;
  if (!currentPin) {
    const generatedPin = String(Math.floor(1000 + Math.random() * 9000));
    await supabase.from('boards').update({ pin: generatedPin }).eq('id', boardId);
    if (enteredPin.trim() === generatedPin) {
      return { success: true, boardNumber: board.board_number, tournamentId: board.tournament_id, pinVersion: 1 };
    }
    return { success: false, error: 'Station PIN was generated in organizer dashboard.' };
  }

  if (currentPin.trim() !== enteredPin.trim()) {
    return { success: false, error: 'Invalid station PIN.' };
  }

  let sessionToken = board.pin_session_token;
  if (!sessionToken) {
    sessionToken = crypto.randomUUID();
    await supabase.from('boards').update({ pin_session_token: sessionToken }).eq('id', boardId);
  }

  const pinVersion = board.pin_version || 1;

  // Set secure HTTP-only session cookie for this board station
  try {
    cookies().set(`dartify_board_session_${boardId}`, sessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });
  } catch (err) {
    console.error('Failed to set board session cookie:', err);
  }

  return {
    success: true,
    boardNumber: board.board_number,
    tournamentId: board.tournament_id,
    pinVersion,
  };
}

export async function regenerateBoardPinAction(
  boardId: string
): Promise<{ success: boolean; newPin?: string; newPinVersion?: number; error?: string }> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Organizer authentication required.' };
  }

  const { data: board, error: bErr } = await supabase
    .from('boards')
    .select('id, tournament_id, pin_version, tournaments(organizer_id)')
    .eq('id', boardId)
    .single();

  if (bErr || !board) {
    return { success: false, error: 'Board not found.' };
  }

  // Type safe access to organizer_id relation
  const tournamentsRel = board.tournaments as unknown as { organizer_id: string } | null;
  if (tournamentsRel?.organizer_id && tournamentsRel.organizer_id !== user.id) {
    return { success: false, error: 'Unauthorized: Organizer only.' };
  }

  const newPin = String(Math.floor(1000 + Math.random() * 9000));
  const newPinVersion = (board.pin_version || 1) + 1;
  const newSessionToken = crypto.randomUUID();

  // Updating pin, pin_version, and pin_session_token revokes all previously opened & authorized panels.
  // Connected panels receive this update instantly via Supabase Realtime postgres_changes.
  const { error: updErr } = await supabase
    .from('boards')
    .update({
      pin: newPin,
      pin_version: newPinVersion,
      pin_session_token: newSessionToken,
      updated_at: new Date().toISOString(),
    })
    .eq('id', boardId);

  if (updErr) {
    return { success: false, error: updErr.message };
  }

  revalidatePath(`/dashboard/tournaments/${board.tournament_id}`);
  revalidatePath(`/board/${boardId}`);

  return { success: true, newPin, newPinVersion };
}

export async function revokeBoardSessionAction(
  boardId: string
): Promise<{ success: boolean }> {
  try {
    cookies().delete(`dartify_board_session_${boardId}`);
  } catch (err) {
    console.error('Failed to delete board session cookie:', err);
  }
  return { success: true };
}

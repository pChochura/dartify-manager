'use server';

import { createClient } from '@/lib/supabase/server';
import { Database } from '@/types/database';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { recordThrow } from '@/application/match/record-throw';
import { undoLastThrow } from '@/application/match/undo-last-throw';
import { finalizeMatch, startMatch } from '@/application/match/match-lifecycle';
import { regenerateBoardPin, verifyBoardPin } from '@/application/board/board-access';
import { createBoardAccessDeps } from '@/infrastructure/supabase/board-access-repository';
import { createMatchDeps } from '@/infrastructure/supabase/match-repositories';
import { matchToRow, throwToRow } from '@/infrastructure/supabase/match-mappers';
import { loadMatchThrows } from '@/infrastructure/supabase/read-models/match-views';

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

const boardSessionCookie = (boardId: string) => `dartify_board_session_${boardId}`;

export async function verifyBoardPinAction(
  boardId: string,
  enteredPin: string
): Promise<VerifyBoardPinResult> {
  const result = await verifyBoardPin(createBoardAccessDeps(createClient()), boardId, enteredPin);
  if (!result.ok) return { success: false, error: result.error.message };

  const { sessionToken, ...grant } = result.value;
  if (sessionToken) {
    try {
      cookies().set(boardSessionCookie(boardId), sessionToken, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
    } catch (error) {
      console.error('Failed to set board session cookie:', error);
    }
  }

  return { success: true, ...grant };
}

export async function regenerateBoardPinAction(
  boardId: string
): Promise<{ success: boolean; newPin?: string; newPinVersion?: number; error?: string }> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: 'Organizer authentication required.' };

  const result = await regenerateBoardPin(createBoardAccessDeps(supabase), user.id, boardId);
  if (!result.ok) return { success: false, error: result.error.message };

  revalidatePath(`/dashboard/tournaments/${result.value.tournamentId}`);
  revalidatePath(`/board/${boardId}`);
  return { success: true, newPin: result.value.pin, newPinVersion: result.value.pinVersion };
}

export async function revokeBoardSessionAction(boardId: string): Promise<{ success: boolean }> {
  try {
    cookies().delete(boardSessionCookie(boardId));
  } catch (error) {
    console.error('Failed to delete board session cookie:', error);
  }
  return { success: true };
}

/** Loads recorded throws for a match in chronological order for public spectator and detail views. */
export async function getMatchThrowsAction(matchId: string): Promise<ThrowRow[]> {
  try {
    const supabase = createClient();
    return await loadMatchThrows(supabase, matchId);
  } catch (error) {
    console.error('Failed to load throws for match:', error);
    return [];
  }
}

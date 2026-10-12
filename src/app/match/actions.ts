'use server';

import { createClient } from '@/lib/supabase/server';
import { Database } from '@/types/database';
import { getStartingScore, completeMatchAndAdvance } from '@/lib/tournament/engine';
import { validateDartThrow } from '@/domain/tournament/checkouts';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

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

export async function recordThrowAction(
  matchId: string,
  playerId: string,
  pointsScored: number,
  isManualBust = false
): Promise<RecordThrowResult> {
  const supabase = createClient();
  const now = new Date().toISOString();

  // 1. Fetch match and tournament
  const { data: match, error: matchError } = await supabase
    .from('matches')
    .select('*')
    .eq('id', matchId)
    .single();

  if (matchError || !match) {
    return { error: 'Match not found.' };
  }

  if (match.status === 'completed' || match.status === 'walkover') {
    return { error: 'Match is already completed.' };
  }

  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', match.tournament_id)
    .single();

  if (tournError || !tournament) {
    return { error: 'Tournament not found.' };
  }

  const startingScore = getStartingScore(match.game_mode || tournament.game_mode);
  const legsToWin = match.legs_to_win || tournament.legs_to_win;
  const isPlayer1 = playerId === match.player1_id;
  const scoreBefore = isPlayer1 ? match.player1_score : match.player2_score;

  // 2. Validate throw against dart rules
  const validation = validateDartThrow(scoreBefore, pointsScored, isManualBust);

  if (!validation.isValid) {
    return { error: validation.reason || 'Invalid score entered.' };
  }

  // If match was in 'calling' state, transition to 'in_progress' and activate board
  if (match.status === 'calling') {
    await supabase
      .from('matches')
      .update({
        status: 'in_progress',
        started_at: match.started_at || now,
        updated_at: now,
      })
      .eq('id', matchId);

    if (match.board_id) {
      await supabase
        .from('boards')
        .update({
          status: 'active',
          updated_at: now,
        })
        .eq('id', match.board_id);
    }
  }

  // 3. Count round number for this leg
  const { count: throwCount } = await supabase
    .from('throws')
    .select('id', { count: 'exact', head: true })
    .eq('match_id', matchId)
    .eq('leg_number', match.current_leg);

  const roundNumber = Math.floor((throwCount || 0) / 2) + 1;
  const opponentId = isPlayer1 ? match.player2_id : match.player1_id;

  // 4. Case: BUST
  if (validation.isBust) {
    const { data: newThrow, error: insertErr } = await supabase
      .from('throws')
      .insert({
        match_id: matchId,
        player_id: playerId,
        leg_number: match.current_leg,
        round_number: roundNumber,
        score_before: scoreBefore,
        points_scored: 0,
        score_after: scoreBefore,
        is_bust: true,
      })
      .select('*')
      .single();

    if (insertErr) {
      console.error('Error recording bust throw:', insertErr);
    }

    // Switch turn to opponent, player's score remains scoreBefore
    const { data: updatedMatch } = await supabase
      .from('matches')
      .update({
        current_turn_player_id: opponentId,
        updated_at: now,
      })
      .eq('id', matchId)
      .select('*')
      .single();

    revalidatePath(`/match/${matchId}`);
    revalidatePath(`/tv/${tournament.id}`);

    return {
      success: true,
      bust: true,
      restoredScore: scoreBefore,
      nextTurnPlayerId: opponentId,
      updatedMatch: updatedMatch || undefined,
      newThrow: newThrow || undefined,
    };
  }

  // 5. Case: WINNING CHECKOUT (Leg Won or Match Won)
  if (validation.isWinningCheckout) {
    const { data: newThrow, error: insertErr } = await supabase
      .from('throws')
      .insert({
        match_id: matchId,
        player_id: playerId,
        leg_number: match.current_leg,
        round_number: roundNumber,
        score_before: scoreBefore,
        points_scored: pointsScored,
        score_after: 0,
        is_bust: false,
      })
      .select('*')
      .single();

    if (insertErr) {
      console.error('Error recording winning checkout throw:', insertErr);
    }

    const p1Legs = isPlayer1 ? match.player1_legs_won + 1 : match.player1_legs_won;
    const p2Legs = !isPlayer1 ? match.player2_legs_won + 1 : match.player2_legs_won;
    const winnerLegs = isPlayer1 ? p1Legs : p2Legs;

    // Check if match is won
    if (winnerLegs >= legsToWin) {
      // MATCH WON! Trigger deep engine cascade & board release
      await completeMatchAndAdvance(supabase, tournament.id, matchId, playerId, {
        status: 'completed',
        player1LegsWon: p1Legs,
        player2LegsWon: p2Legs,
      });

      const { data: updatedMatch } = await supabase
        .from('matches')
        .select('*')
        .eq('id', matchId)
        .single();

      revalidatePath(`/match/${matchId}`);
      revalidatePath(`/tv/${tournament.id}`);
      revalidatePath(`/dashboard/tournaments/${tournament.id}`);

      return {
        success: true,
        matchWon: true,
        legWon: true,
        winnerId: playerId,
        player1LegsWon: p1Legs,
        player2LegsWon: p2Legs,
        updatedMatch: updatedMatch || undefined,
        newThrow: newThrow || undefined,
      };
    }

    // LEG WON (Match continues)
    const nextLeg = match.current_leg + 1;
    // Alternate starter for the next leg (odd legs P1, even legs P2)
    const nextLegStarter = nextLeg % 2 === 1 ? match.player1_id : match.player2_id;

    const { data: updatedMatch } = await supabase
      .from('matches')
      .update({
        player1_legs_won: p1Legs,
        player2_legs_won: p2Legs,
        current_leg: nextLeg,
        player1_score: startingScore,
        player2_score: startingScore,
        current_turn_player_id: nextLegStarter,
        updated_at: now,
      })
      .eq('id', matchId)
      .select('*')
      .single();

    revalidatePath(`/match/${matchId}`);
    revalidatePath(`/tv/${tournament.id}`);

    return {
      success: true,
      legWon: true,
      winnerId: playerId,
      nextLeg,
      player1LegsWon: p1Legs,
      player2LegsWon: p2Legs,
      nextTurnPlayerId: nextLegStarter,
      updatedMatch: updatedMatch || undefined,
      newThrow: newThrow || undefined,
    };
  }

  // 6. Case: NORMAL VALID THROW
  const { data: newThrow, error: insertErr } = await supabase
    .from('throws')
    .insert({
      match_id: matchId,
      player_id: playerId,
      leg_number: match.current_leg,
      round_number: roundNumber,
      score_before: scoreBefore,
      points_scored: pointsScored,
      score_after: validation.scoreAfter,
      is_bust: false,
    })
    .select('*')
    .single();

  if (insertErr) {
    console.error('Error recording normal throw:', insertErr);
  }

  const { data: updatedMatch } = await supabase
    .from('matches')
    .update({
      player1_score: isPlayer1 ? validation.scoreAfter : match.player1_score,
      player2_score: !isPlayer1 ? validation.scoreAfter : match.player2_score,
      current_turn_player_id: opponentId,
      updated_at: now,
    })
    .eq('id', matchId)
    .select('*')
    .single();

  revalidatePath(`/match/${matchId}`);
  revalidatePath(`/tv/${tournament.id}`);

  return {
    success: true,
    scoreAfter: validation.scoreAfter,
    nextTurnPlayerId: opponentId,
    updatedMatch: updatedMatch || undefined,
    newThrow: newThrow || undefined,
  };
}

export async function undoLastThrowAction(matchId: string): Promise<UndoThrowResult> {
  const supabase = createClient();
  const now = new Date().toISOString();

  // 1. Fetch match and tournament
  const { data: match, error: matchError } = await supabase
    .from('matches')
    .select('*')
    .eq('id', matchId)
    .single();

  if (matchError || !match) {
    return { error: 'Match not found.' };
  }

  const { data: tournament } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', match.tournament_id)
    .single();

  const startingScore = getStartingScore(match.game_mode || tournament?.game_mode || '501');

  // 2. Fetch the most recent throw for this match
  const { data: lastThrow, error: throwError } = await supabase
    .from('throws')
    .select('*')
    .eq('match_id', matchId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (throwError || !lastThrow) {
    return { error: 'No throws recorded to undo.' };
  }

  // 3. Delete this throw
  await supabase.from('throws').delete().eq('id', lastThrow.id);

  const isThrowerPlayer1 = lastThrow.player_id === match.player1_id;

  // 4. Handle undoing a winning checkout (which completed a leg or match)
  let updatedMatch: MatchRow | null = null;

  if (lastThrow.score_after === 0) {
    const p1Legs = isThrowerPlayer1 ? Math.max(0, match.player1_legs_won - 1) : match.player1_legs_won;
    const p2Legs = !isThrowerPlayer1 ? Math.max(0, match.player2_legs_won - 1) : match.player2_legs_won;

    // Fetch the opponent's last score in that leg
    const opponentId = isThrowerPlayer1 ? match.player2_id : match.player1_id;
    const { data: oppThrow } = await supabase
      .from('throws')
      .select('score_after')
      .eq('match_id', matchId)
      .eq('leg_number', lastThrow.leg_number)
      .eq('player_id', opponentId!)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const opponentScoreInThatLeg = oppThrow ? oppThrow.score_after : startingScore;

    const { data: updated } = await supabase
      .from('matches')
      .update({
        status: 'in_progress',
        winner_id: null,
        ended_at: null,
        current_leg: lastThrow.leg_number,
        player1_legs_won: p1Legs,
        player2_legs_won: p2Legs,
        player1_score: isThrowerPlayer1 ? lastThrow.score_before : opponentScoreInThatLeg,
        player2_score: !isThrowerPlayer1 ? lastThrow.score_before : opponentScoreInThatLeg,
        current_turn_player_id: lastThrow.player_id,
        updated_at: now,
      })
      .eq('id', matchId)
      .select('*')
      .single();

    updatedMatch = updated;
  } else {
    // Undoing normal throw or bust
    const { data: updated } = await supabase
      .from('matches')
      .update({
        player1_score: isThrowerPlayer1 ? lastThrow.score_before : match.player1_score,
        player2_score: !isThrowerPlayer1 ? lastThrow.score_before : match.player2_score,
        current_turn_player_id: lastThrow.player_id,
        updated_at: now,
      })
      .eq('id', matchId)
      .select('*')
      .single();

    updatedMatch = updated;
  }

  revalidatePath(`/match/${matchId}`);
  if (tournament) {
    revalidatePath(`/tv/${tournament.id}`);
  }

  return {
    success: true,
    updatedMatch: updatedMatch || undefined,
    undoneThrowId: lastThrow.id,
  };
}

export async function finalizeMatchScorerAction(matchId: string, winnerId: string) {
  const supabase = createClient();

  const { data: match } = await supabase
    .from('matches')
    .select('*, tournaments(*)')
    .eq('id', matchId)
    .single();

  if (!match) {
    return { error: 'Match not found.' };
  }

  const result = await completeMatchAndAdvance(supabase, match.tournament_id, matchId, winnerId, {
    status: 'completed',
    player1LegsWon: match.player1_legs_won,
    player2LegsWon: match.player2_legs_won,
  });

  if (result.error) {
    return { error: result.error };
  }

  revalidatePath(`/match/${matchId}`);
  revalidatePath(`/tv/${match.tournament_id}`);
  revalidatePath(`/dashboard/tournaments/${match.tournament_id}`);

  return { success: true };
}

/**
 * Manually starts a called match, transitioning it to in_progress and board to active.
 */
export async function startMatchAction(matchId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  const now = new Date().toISOString();

  const { data: match, error: matchErr } = await supabase
    .from('matches')
    .select('*, tournament_id')
    .eq('id', matchId)
    .single();

  if (matchErr || !match) {
    return { success: false, error: 'Match not found.' };
  }

  await supabase
    .from('matches')
    .update({
      status: 'in_progress',
      started_at: match.started_at || now,
      updated_at: now,
    })
    .eq('id', matchId);

  if (match.board_id) {
    await supabase
      .from('boards')
      .update({
        status: 'active',
        updated_at: now,
      })
      .eq('id', match.board_id);
  }

  revalidatePath(`/match/${matchId}`);
  revalidatePath(`/tv/${match.tournament_id}`);
  revalidatePath(`/dashboard/tournaments/${match.tournament_id}`);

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

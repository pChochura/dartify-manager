import { getStartingScore } from '@/domain/tournament/bracket-utils';
import { getLegStarterPlayerId } from '@/domain/match/scoring';
import type { Match } from '@/domain/match/types';
import { err, ok, type Result } from '@/lib/result';
import type { MatchDeps } from './ports';

export interface ResolveLegDrawCommand {
  matchId: string;
  winnerPlayerId: string;
}

export interface ResolveLegDrawOutcome {
  kind: 'leg_won' | 'match_won';
  tournamentId: string;
  match: Match | null;
  winnerId: string;
  player1LegsWon: number;
  player2LegsWon: number;
  nextLeg?: number;
  nextTurnPlayerId?: string | null;
}

export async function resolveLegDraw(
  deps: MatchDeps,
  command: ResolveLegDrawCommand
): Promise<Result<ResolveLegDrawOutcome>> {
  const { matches, completion, clock } = deps;
  const { matchId, winnerPlayerId } = command;

  const context = await matches.findWithTournamentDefaults(matchId);
  if (!context) return err('not_found', 'Match not found.');

  const { match } = context;
  if (match.status === 'completed' || match.status === 'walkover') {
    return err('invalid_state', 'Match is already completed.');
  }

  if (winnerPlayerId !== match.player1Id && winnerPlayerId !== match.player2Id) {
    return err('invalid_input', 'Winner must be one of the match participants.');
  }

  const startingScore = getStartingScore(match.gameMode || context.tournamentGameMode);
  const legsToWin = match.legsToWin || context.tournamentLegsToWin;

  const winnerIsP1 = winnerPlayerId === match.player1Id;
  const player1LegsWon = winnerIsP1 ? match.player1LegsWon + 1 : match.player1LegsWon;
  const player2LegsWon = winnerIsP1 ? match.player2LegsWon : match.player2LegsWon + 1;
  const winnerLegs = winnerIsP1 ? player1LegsWon : player2LegsWon;

  const now = clock.now();

  if (winnerLegs >= legsToWin) {
    const completed = await completion.complete({
      tournamentId: match.tournamentId,
      matchId,
      winnerId: winnerPlayerId,
      player1LegsWon,
      player2LegsWon,
    });
    if (completed.error) return err('unexpected', completed.error);

    return ok({
      kind: 'match_won',
      tournamentId: match.tournamentId,
      match: await matches.findById(matchId),
      winnerId: winnerPlayerId,
      player1LegsWon,
      player2LegsWon,
    });
  }

  const nextLeg = match.currentLeg + 1;
  const nextTurnPlayerId = getLegStarterPlayerId(match, nextLeg);

  const updated = await matches.update(matchId, {
    player1LegsWon,
    player2LegsWon,
    currentLeg: nextLeg,
    player1Score: startingScore,
    player2Score: startingScore,
    currentTurnPlayerId: nextTurnPlayerId,
    updatedAt: now,
  });

  return ok({
    kind: 'leg_won',
    tournamentId: match.tournamentId,
    match: updated,
    winnerId: winnerPlayerId,
    player1LegsWon,
    player2LegsWon,
    nextLeg,
    nextTurnPlayerId,
  });
}

import { err, ok, type Result } from '@/lib/result';
import type { MatchDeps } from './ports';

export async function startMatch(
  deps: MatchDeps,
  matchId: string,
  boardId?: string
): Promise<Result<{ tournamentId: string }>> {
  const { matches, clock } = deps;
  const match = await matches.findById(matchId);
  if (!match) return err('not_found', 'Match not found.');
  if (match.status === 'completed' || match.status === 'walkover') {
    return err('invalid_state', 'Match is already completed.');
  }

  const now = clock.now();
  const effectiveBoardId = boardId || match.boardId;
  await matches.update(matchId, {
    status: 'in_progress',
    boardId: effectiveBoardId,
    startedAt: match.startedAt || now,
    updatedAt: now,
  });
  if (effectiveBoardId) await matches.activateBoard(effectiveBoardId, matchId);

  return ok({ tournamentId: match.tournamentId });
}

export async function finalizeMatch(
  deps: MatchDeps,
  matchId: string,
  winnerId: string,
  options?: { player1LegsWon?: number; player2LegsWon?: number }
): Promise<Result<{ tournamentId: string }>> {
  const match = await deps.matches.findById(matchId);
  if (!match) return err('not_found', 'Match not found.');

  const completed = await deps.completion.complete({
    tournamentId: match.tournamentId,
    matchId,
    winnerId,
    player1LegsWon: options?.player1LegsWon ?? match.player1LegsWon,
    player2LegsWon: options?.player2LegsWon ?? match.player2LegsWon,
  });
  if (completed.error) return err('unexpected', completed.error);

  return ok({ tournamentId: match.tournamentId });
}

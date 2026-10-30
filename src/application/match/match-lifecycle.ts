import { err, ok, type Result } from '@/lib/result';
import type { MatchDeps } from './ports';

export async function startMatch(deps: MatchDeps, matchId: string): Promise<Result<{ tournamentId: string }>> {
  const { matches, clock } = deps;
  const match = await matches.findById(matchId);
  if (!match) return err('not_found', 'Match not found.');

  const now = clock.now();
  await matches.update(matchId, { status: 'in_progress', startedAt: match.startedAt || now, updatedAt: now });
  if (match.boardId) await matches.activateBoard(match.boardId, matchId);

  return ok({ tournamentId: match.tournamentId });
}

export async function finalizeMatch(
  deps: MatchDeps,
  matchId: string,
  winnerId: string
): Promise<Result<{ tournamentId: string }>> {
  const match = await deps.matches.findById(matchId);
  if (!match) return err('not_found', 'Match not found.');

  const completed = await deps.completion.complete({
    tournamentId: match.tournamentId,
    matchId,
    winnerId,
    player1LegsWon: match.player1LegsWon,
    player2LegsWon: match.player2LegsWon,
  });
  if (completed.error) return err('unexpected', completed.error);

  return ok({ tournamentId: match.tournamentId });
}

import type { Match } from '@/domain/match/types';
import { err, ok, type Result } from '@/lib/result';
import type { MatchDeps } from './ports';

export interface SetMatchStarterCommand {
  matchId: string;
  starterPlayerId: string;
}

export async function setMatchStarter(
  deps: MatchDeps,
  command: SetMatchStarterCommand
): Promise<Result<{ tournamentId: string; match: Match | null; starterPlayerId: string }>> {
  const { matches, throws, clock } = deps;
  const { matchId, starterPlayerId } = command;

  const match = await matches.findById(matchId);
  if (!match) return err('not_found', 'Match not found.');

  if (match.status === 'completed' || match.status === 'walkover') {
    return err('invalid_state', 'Match is already completed.');
  }

  if (starterPlayerId !== match.player1Id && starterPlayerId !== match.player2Id) {
    return err('invalid_input', 'Starter must be one of the match participants.');
  }

  const throwsInLeg1 = await throws.countInLeg(matchId, 1);
  if (throwsInLeg1 > 0 && match.starterPlayerId && match.starterPlayerId !== starterPlayerId) {
    return err('invalid_state', 'Cannot change the starter after throws have already been recorded.');
  }

  const now = clock.now();
  const nextStatus = match.status === 'calling' ? 'in_progress' : match.status;

  if (match.status === 'calling' && match.boardId) {
    await matches.activateBoard(match.boardId, matchId);
  }

  const updated = await matches.update(matchId, {
    starterPlayerId,
    currentTurnPlayerId: starterPlayerId,
    status: nextStatus,
    startedAt: match.startedAt || now,
    updatedAt: now,
  });

  return ok({
    tournamentId: match.tournamentId,
    match: updated,
    starterPlayerId,
  });
}

import { planUndo } from '@/domain/match/scoring';
import { calculateMatchLiveStats } from '@/domain/match/stats';
import type { Match } from '@/domain/match/types';
import { getStartingScore } from '@/domain/tournament/bracket-utils';
import { err, ok, type Result } from '@/lib/result';
import type { MatchDeps } from './ports';

export interface UndoLastThrowOutcome {
  tournamentId: string;
  match: Match | null;
  undoneThrowId: string;
}

export async function undoLastThrow(deps: MatchDeps, matchId: string): Promise<Result<UndoLastThrowOutcome>> {
  const { matches, throws, clock } = deps;

  const context = await matches.findWithTournamentDefaults(matchId);
  if (!context) return err('not_found', 'Match not found.');

  const { match } = context;
  const lastThrow = await throws.findLast(matchId);
  if (!lastThrow) return err('invalid_state', 'No throws recorded to undo.');

  if (match.status === 'completed' || match.status === 'walkover') {
    if (deps.completion.reopen) {
      const reopenRes = await deps.completion.reopen(match.tournamentId, matchId);
      if (reopenRes.error) return err('invalid_state', reopenRes.error);
    }
  }

  await throws.delete(lastThrow.id);

  const didEndLeg =
    lastThrow.scoreAfter === 0 ||
    lastThrow.legNumber < match.currentLeg ||
    match.status === 'completed';

  const opponentId = lastThrow.playerId === match.player1Id ? match.player2Id : match.player1Id;
  const opponentScoreAfterInLeg =
    didEndLeg && opponentId
      ? await throws.findLastScoreAfterInLeg(matchId, lastThrow.legNumber, opponentId)
      : null;

  const patch = planUndo({
    match,
    lastThrow,
    opponentScoreAfterInLeg,
    startingScore: getStartingScore(match.gameMode || context.tournamentGameMode || '501'),
  });

  const remainingThrows = await throws.listByMatch(matchId);
  const liveStats = calculateMatchLiveStats(match.player1Id, match.player2Id, remainingThrows, match.currentLeg);

  const updated = await matches.update(matchId, {
    ...patch,
    player1Average: liveStats.player1.threeDartAvg,
    player2Average: liveStats.player2.threeDartAvg,
    updatedAt: clock.now(),
  });
  return ok({ tournamentId: match.tournamentId, match: updated, undoneThrowId: lastThrow.id });
}

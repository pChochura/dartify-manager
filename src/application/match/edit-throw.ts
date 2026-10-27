import { planThrowEdit } from '@/domain/match/scoring';
import { calculateMatchLiveStats } from '@/domain/match/stats';
import type { Match, Throw } from '@/domain/match/types';
import { getStartingScore } from '@/domain/tournament/bracket-utils';
import { err, ok, type Result } from '@/lib/result';
import type { MatchDeps } from './ports';

export interface EditThrowCommand {
  matchId: string;
  throwId: string;
  pointsScored: number;
}

export interface EditThrowOutcome {
  tournamentId: string;
  match: Match | null;
  throws: Throw[];
}

/** Corrects a throw in the live leg and re-scores the player's following throws. */
export async function editThrow(deps: MatchDeps, command: EditThrowCommand): Promise<Result<EditThrowOutcome>> {
  const { matches, throws, clock } = deps;
  const { matchId, throwId, pointsScored } = command;

  const context = await matches.findWithTournamentDefaults(matchId);
  if (!context) return err('not_found', 'Match not found.');

  const { match } = context;
  if (match.status !== 'in_progress') return err('invalid_state', 'Throws can only be edited during a live match.');

  const allThrows = await throws.listByMatch(matchId);
  const target = allThrows.find((th) => th.id === throwId);
  if (!target) return err('not_found', 'Throw not found.');
  if (target.legNumber !== match.currentLeg) return err('invalid_state', 'Only throws in the current leg can be edited.');

  const legThrows = allThrows.filter((th) => th.legNumber === match.currentLeg);
  const maxTurns = match.maxTurnsPerLeg ?? context.tournamentMaxTurnsPerLeg ?? null;
  if (maxTurns && legThrows.length >= maxTurns * 2) {
    return err('invalid_state', 'The turn limit for this leg has been reached.');
  }

  const playerLegThrows = legThrows
    .filter((th) => th.playerId === target.playerId)
    .sort((a, b) => a.roundNumber - b.roundNumber);

  const plan = planThrowEdit({
    playerLegThrows,
    throwId,
    pointsScored,
    startingScore: getStartingScore(match.gameMode || context.tournamentGameMode || '501'),
  });
  if (plan.kind === 'invalid') return err('invalid_input', plan.reason);

  try {
    for (const update of plan.updates) {
      await throws.update(update.id, update);
    }
  } catch (e) {
    return err('unexpected', e instanceof Error ? e.message : 'Could not update the throw.');
  }

  const updatedThrows = await throws.listByMatch(matchId);
  const liveStats = calculateMatchLiveStats(match.player1Id, match.player2Id, updatedThrows, match.currentLeg);
  const scorePatch =
    target.playerId === match.player1Id ? { player1Score: plan.finalScore } : { player2Score: plan.finalScore };

  const updated = await matches.update(matchId, {
    ...scorePatch,
    player1Average: liveStats.player1.threeDartAvg,
    player2Average: liveStats.player2.threeDartAvg,
    updatedAt: clock.now(),
  });

  return ok({ tournamentId: match.tournamentId, match: updated, throws: updatedThrows });
}

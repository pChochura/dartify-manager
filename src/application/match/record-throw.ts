import { planThrow } from '@/domain/match/scoring';
import { calculateMatchLiveStats } from '@/domain/match/stats';
import type { Match, Throw } from '@/domain/match/types';
import { getStartingScore } from '@/domain/tournament/bracket-utils';
import { err, ok, type Result } from '@/lib/result';
import type { MatchDeps } from './ports';

export interface RecordThrowCommand {
  matchId: string;
  playerId: string;
  pointsScored: number;
  isManualBust?: boolean;
}

export interface RecordThrowOutcome {
  kind: 'normal' | 'bust' | 'leg_won' | 'leg_draw' | 'match_won';
  tournamentId: string;
  match: Match | null;
  newThrow: Throw | null;
  scoreAfter?: number;
  restoredScore?: number;
  nextTurnPlayerId?: string | null;
  nextLeg?: number;
  winnerId?: string;
  player1LegsWon?: number;
  player2LegsWon?: number;
  tiedScore?: number;
  roundNumber?: number;
}

export async function recordThrow(
  deps: MatchDeps,
  command: RecordThrowCommand
): Promise<Result<RecordThrowOutcome>> {
  const { matches, throws, completion, clock } = deps;
  const { matchId, playerId, pointsScored, isManualBust = false } = command;

  const context = await matches.findWithTournamentDefaults(matchId);
  if (!context) return err('not_found', 'Match not found.');

  const { match } = context;
  if (match.status === 'completed' || match.status === 'walkover') {
    return err('invalid_state', 'Match is already completed.');
  }

  const config = {
    startingScore: getStartingScore(match.gameMode || context.tournamentGameMode),
    legsToWin: match.legsToWin || context.tournamentLegsToWin,
    maxTurnsPerLeg: match.maxTurnsPerLeg ?? context.tournamentMaxTurnsPerLeg ?? null,
    starterPlayerId: match.starterPlayerId,
    teamFormat: context.tournamentTeamFormat ?? 'singles',
    doublesRotationMode: context.tournamentDoublesRotationMode ?? 'leg_reset',
  };
  const throwsInCurrentLeg = await throws.countInLeg(matchId, match.currentLeg);

  const plan = planThrow({ match, playerId, pointsScored, isManualBust, config, throwsInCurrentLeg });
  if (plan.kind === 'invalid') return err('invalid_input', plan.reason);

  const now = clock.now();
  const isCalling = match.status === 'calling';
  if (isCalling && match.boardId) {
    await matches.activateBoard(match.boardId);
  }

  const newThrow = await throws.insert(plan.newThrow);
  const base = { tournamentId: match.tournamentId, newThrow };

  // Calculate live 3-dart averages for real-time broadcast and television displays
  const allThrows = await throws.listByMatch(matchId);
  const liveStats = calculateMatchLiveStats(match.player1Id, match.player2Id, allThrows, match.currentLeg);
  const player1Average = liveStats.player1.threeDartAvg;
  const player2Average = liveStats.player2.threeDartAvg;

  if (plan.kind === 'match_won') {
    await matches.update(matchId, {
      player1Average,
      player2Average,
      updatedAt: now,
    });
    const finalWinnerId = plan.winnerId || playerId;
    const completed = await completion.complete({
      tournamentId: match.tournamentId,
      matchId,
      winnerId: finalWinnerId,
      player1LegsWon: plan.player1LegsWon,
      player2LegsWon: plan.player2LegsWon,
    });
    if (completed.error) return err('unexpected', completed.error);

    return ok({
      ...base,
      kind: 'match_won',
      match: await matches.findById(matchId),
      winnerId: finalWinnerId,
      player1LegsWon: plan.player1LegsWon,
      player2LegsWon: plan.player2LegsWon,
    });
  }

  const patch = {
    ...plan.matchPatch,
    player1Average,
    player2Average,
    ...(isCalling ? { status: 'in_progress' as const, startedAt: match.startedAt || now } : {}),
    updatedAt: now,
  };
  const updated = await matches.update(matchId, patch);

  switch (plan.kind) {
    case 'bust':
      return ok({
        ...base,
        kind: 'bust',
        match: updated,
        restoredScore: plan.restoredScore,
        nextTurnPlayerId: plan.nextTurnPlayerId,
      });
    case 'leg_draw':
      return ok({
        ...base,
        kind: 'leg_draw',
        match: updated,
        tiedScore: plan.tiedScore,
        roundNumber: plan.roundNumber,
      });
    case 'leg_won':
      return ok({
        ...base,
        kind: 'leg_won',
        match: updated,
        winnerId: plan.winnerId || playerId,
        nextLeg: plan.nextLeg,
        nextTurnPlayerId: plan.nextTurnPlayerId,
        player1LegsWon: plan.player1LegsWon,
        player2LegsWon: plan.player2LegsWon,
      });
    default:
      return ok({
        ...base,
        kind: 'normal',
        match: updated,
        scoreAfter: plan.scoreAfter,
        nextTurnPlayerId: plan.nextTurnPlayerId,
      });
  }
}

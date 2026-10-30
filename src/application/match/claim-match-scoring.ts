import { err, ok, type Result } from '@/lib/result';
import type { Match } from '@/domain/match/types';
import type { MatchDeps } from './ports';

export interface ClaimMatchScoringCommand {
  matchId: string;
  stationSessionId: string;
  stationName: string;
  forceTakeover?: boolean;
}

export type ClaimMatchScoringOutcome =
  | { status: 'granted'; leaseEpoch: number; match: Match }
  | {
      status: 'claimed_by_other';
      currentStationName: string | null;
      currentLeaseEpoch: number;
      currentStationSessionId: string | null;
    };

/**
 * Claims or transfers the authoritative marker lease for a match.
 * Enforces single-writer discipline with monotonic lease epochs.
 */
export async function claimMatchScoring(
  deps: MatchDeps,
  command: ClaimMatchScoringCommand
): Promise<Result<ClaimMatchScoringOutcome>> {
  const { matches, clock } = deps;
  const { matchId, stationSessionId, stationName, forceTakeover } = command;

  const currentMatch = await matches.findById(matchId);
  if (!currentMatch) {
    return err('not_found', 'Match not found.');
  }

  if (currentMatch.status === 'completed' || currentMatch.status === 'walkover') {
    return err('invalid_state', 'Match is already completed.');
  }

  const currentEpoch = currentMatch.stationLeaseEpoch ?? 1;
  const existingSessionId = currentMatch.stationSessionId;

  // If another station currently holds the lease and force takeover was not explicitly confirmed
  if (existingSessionId && existingSessionId !== stationSessionId && !forceTakeover) {
    return ok({
      status: 'claimed_by_other',
      currentStationName: currentMatch.activeStationName ?? null,
      currentLeaseEpoch: currentEpoch,
      currentStationSessionId: existingSessionId ?? null,
    });
  }

  const now = clock.now();
  const nextEpoch = forceTakeover && existingSessionId ? currentEpoch + 1 : currentEpoch;

  const updated = await matches.update(matchId, {
    stationSessionId,
    activeStationName: stationName,
    stationLeaseEpoch: nextEpoch,
    leaseUpdatedAt: now,
    updatedAt: now,
  });

  return ok({
    status: 'granted',
    leaseEpoch: nextEpoch,
    match: updated || currentMatch,
  });
}

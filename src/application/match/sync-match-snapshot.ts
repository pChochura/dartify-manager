import { err, ok, type Result } from '@/lib/result';
import type { Match, MatchPatch, Throw } from '@/domain/match/types';
import { calculateMatchLiveStats } from '@/domain/match/stats';
import type { MatchDeps } from './ports';

export interface MatchSnapshotSyncCommand {
  matchId: string;
  tournamentId: string;
  stationSessionId: string;
  stationVersion: number;
  leaseEpoch: number;
  stationName?: string;
  status: 'pending' | 'calling' | 'in_progress' | 'completed' | 'walkover';
  winnerId: string | null;
  currentLeg: number;
  currentTurnPlayerId: string | null;
  currentThrowerSlot: 1 | 2 | null;
  player1Score: number;
  player2Score: number;
  player1LegsWon: number;
  player2LegsWon: number;
  starterPlayerId: string | null;
  throws: Throw[];
  isCompleted?: boolean;
}

export type SyncSnapshotOutcome =
  | { kind: 'synced'; match: Match; version: number }
  | { kind: 'ignored_outdated'; currentServerVersion: number }
  | { kind: 'lease_superseded'; currentServerEpoch: number; currentStationName: string | null };

/**
 * Atomically ingests an authoritative match state snapshot from a station.
 * Validates lease epoch and version monotonicity to prevent split-brain collisions.
 */
export async function syncMatchSnapshot(
  deps: MatchDeps,
  command: MatchSnapshotSyncCommand
): Promise<Result<SyncSnapshotOutcome>> {
  const { matches, throws, completion, clock } = deps;
  const { matchId, leaseEpoch, stationVersion } = command;

  const currentMatch = await matches.findById(matchId);
  if (!currentMatch) {
    return err('not_found', 'Match not found.');
  }

  const serverEpoch = currentMatch.stationLeaseEpoch ?? 1;

  // 1. Epoch Fencing: If incoming epoch is older than server, lease was superseded
  if (leaseEpoch < serverEpoch) {
    return ok({
      kind: 'lease_superseded',
      currentServerEpoch: serverEpoch,
      currentStationName: currentMatch.activeStationName ?? null,
    });
  }

  // 2. Monotonicity: If same epoch but incoming version <= server version, safely ignore replay
  const serverVersion = currentMatch.stationVersion ?? 0;
  if (leaseEpoch === serverEpoch && stationVersion <= serverVersion) {
    return ok({
      kind: 'ignored_outdated',
      currentServerVersion: serverVersion,
    });
  }

  const now = clock.now();

  // 3. Reconcile throws atomically
  try {
    await throws.bulkSync(matchId, command.throws);
  } catch (e) {
    return err('unexpected', e instanceof Error ? e.message : 'Failed to bulk-sync throws.');
  }

  // 4. Activate board if moving from calling or pending to in_progress
  const isStarting = currentMatch.status === 'calling' || currentMatch.status === 'pending';
  if (isStarting && currentMatch.boardId) {
    await matches.activateBoard(currentMatch.boardId, currentMatch.id);
  }

  // 5. Compute live 3-dart averages from snapshot throws
  const liveStats = calculateMatchLiveStats(
    currentMatch.player1Id,
    currentMatch.player2Id,
    command.throws,
    command.currentLeg
  );
  const player1Average =
    liveStats.player1.threeDartAvg > 0 ? liveStats.player1.threeDartAvg : (currentMatch.player1Average ?? null);
  const player2Average =
    liveStats.player2.threeDartAvg > 0 ? liveStats.player2.threeDartAvg : (currentMatch.player2Average ?? null);

  // 6. Update match row with station snapshot
  const patch: MatchPatch = {
    status: command.status,
    winnerId: command.winnerId,
    currentLeg: command.currentLeg,
    currentTurnPlayerId: command.currentTurnPlayerId,
    currentThrowerSlot: command.currentThrowerSlot,
    player1Score: command.player1Score,
    player2Score: command.player2Score,
    player1LegsWon: command.player1LegsWon,
    player2LegsWon: command.player2LegsWon,
    starterPlayerId: command.starterPlayerId,
    player1Average,
    player2Average,
    stationSessionId: command.stationSessionId,
    stationVersion: command.stationVersion,
    stationLeaseEpoch: command.leaseEpoch,
    activeStationName: command.stationName ?? currentMatch.activeStationName,
    leaseUpdatedAt: now,
    updatedAt: now,
    ...(isStarting && command.status === 'in_progress' ? { startedAt: currentMatch.startedAt || now } : {}),
  };

  const isFinalizing = command.isCompleted || command.status === 'completed';
  const wasAlreadyCompleted = currentMatch.status === 'completed' || currentMatch.status === 'walkover';

  if (isFinalizing && !wasAlreadyCompleted && command.winnerId) {
    // Settle match and cascade progression through bracket/groups
    const completed = await completion.complete({
      tournamentId: currentMatch.tournamentId,
      matchId,
      winnerId: command.winnerId,
      player1LegsWon: command.player1LegsWon,
      player2LegsWon: command.player2LegsWon,
    });

    if (completed.error) {
      return err('unexpected', completed.error);
    }

    // Persist final station authority metadata and final scores on the settled match
    await matches.update(matchId, {
      player1Score: command.player1Score,
      player2Score: command.player2Score,
      player1Average,
      player2Average,
      currentLeg: command.currentLeg,
      currentTurnPlayerId: command.currentTurnPlayerId,
      currentThrowerSlot: command.currentThrowerSlot,
      stationSessionId: command.stationSessionId,
      stationVersion: command.stationVersion,
      stationLeaseEpoch: command.leaseEpoch,
      activeStationName: command.stationName ?? currentMatch.activeStationName,
      leaseUpdatedAt: now,
      updatedAt: now,
    });
  } else {
    await matches.update(matchId, patch);
  }

  const updated = (await matches.findById(matchId)) || currentMatch;
  return ok({
    kind: 'synced',
    match: updated,
    version: command.stationVersion,
  });
}

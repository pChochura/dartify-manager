import type { MatchRow } from '@/types/rows';
import type { SyncSnapshotPayload } from '@/domain/match/types';
import { calculateMatchLiveStats } from '@/domain/match/stats';

/**
 * Pure domain function to apply a LAN snapshot immediately to a MatchRow in memory.
 * Computes live 3-dart averages from snapshot throws so the TV and organizer boards
 * display updated stats without round-tripping to PostgreSQL.
 */
export function patchMatchWithSnapshot(
  existing: MatchRow,
  snapshot: SyncSnapshotPayload
): MatchRow {
  // If incoming snapshot has a lower or equal version from the same lease epoch, ignore
  const existingVersion = existing.station_version != null ? Number(existing.station_version) : 0;
  const existingEpoch = existing.station_lease_epoch != null ? Number(existing.station_lease_epoch) : 1;

  if (snapshot.leaseEpoch < existingEpoch) {
    return existing;
  }
  if (snapshot.leaseEpoch === existingEpoch && snapshot.stationVersion <= existingVersion) {
    return existing;
  }

  const stats = calculateMatchLiveStats(
    existing.player1_id,
    existing.player2_id,
    snapshot.throws,
    snapshot.currentLeg
  );

  return {
    ...existing,
    status: snapshot.status as MatchRow['status'],
    winner_id: snapshot.winnerId,
    current_leg: snapshot.currentLeg,
    current_turn_player_id: snapshot.currentTurnPlayerId,
    current_thrower_slot: snapshot.currentThrowerSlot,
    player1_score: snapshot.player1Score,
    player2_score: snapshot.player2Score,
    player1_legs_won: snapshot.player1LegsWon,
    player2_legs_won: snapshot.player2LegsWon,
    starter_player_id: snapshot.starterPlayerId,
    player1_average: stats.player1.threeDartAvg > 0 ? stats.player1.threeDartAvg : existing.player1_average,
    player2_average: stats.player2.threeDartAvg > 0 ? stats.player2.threeDartAvg : existing.player2_average,
    station_session_id: snapshot.stationSessionId,
    station_lease_epoch: snapshot.leaseEpoch,
    station_version: snapshot.stationVersion,
    updated_at: new Date().toISOString(),
  };
}

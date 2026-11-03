import { describe, it, expect } from 'vitest';
import { patchMatchWithSnapshot } from './match-patch';
import type { MatchRow } from '@/types/rows';
import type { SyncSnapshotPayload } from '@/domain/match/types';

describe('domain/lan/match-patch', () => {
  const baseMatch: MatchRow = {
    id: 'm-1',
    tournament_id: 't-1',
    board_id: 'b-1',
    status: 'in_progress',
    round: 1,
    match_order: 1,
    phase_index: 0,
    group_number: null,
    game_mode: '501',
    legs_to_win: 3,
    player1_id: 'p-1',
    player2_id: 'p-2',
    referee_id: null,
    player1_score: 501,
    player2_score: 501,
    player1_legs_won: 0,
    player2_legs_won: 0,
    current_leg: 1,
    current_turn_player_id: 'p-1',
    winner_id: null,
    next_match_id: null,
    next_match_slot: null,
    next_loser_match_id: null,
    next_loser_match_slot: null,
    starter_player_id: 'p-1',
    max_turns_per_leg: null,
    current_thrower_slot: 1,
    player1_average: null,
    player2_average: null,
    station_session_id: 'station-1',
    active_station_name: 'Board 1',
    station_lease_epoch: 1,
    station_version: 1,
    started_at: null,
    ended_at: null,
    updated_at: '2026-11-03T00:00:00.000Z',
  };

  it('updates match scores, turn, and version from an authoritative newer snapshot', () => {
    const snapshot: SyncSnapshotPayload = {
      matchId: 'm-1',
      tournamentId: 't-1',
      stationSessionId: 'station-1',
      stationVersion: 2,
      leaseEpoch: 1,
      status: 'in_progress',
      winnerId: null,
      currentLeg: 1,
      currentTurnPlayerId: 'p-2',
      currentThrowerSlot: 1,
      player1Score: 401,
      player2Score: 501,
      player1LegsWon: 0,
      player2LegsWon: 0,
      starterPlayerId: 'p-1',
      throws: [
        {
          id: 'th-1',
          match_id: 'm-1',
          player_id: 'p-1',
          leg_number: 1,
          round_number: 1,
          score_before: 501,
          points_scored: 100,
          score_after: 401,
          is_bust: false,
          thrower_slot: 1,
          created_at: '2026-11-03T00:01:00.000Z',
        },
      ],
      isCompleted: false,
    };

    const patched = patchMatchWithSnapshot(baseMatch, snapshot);

    expect(patched.player1_score).toBe(401);
    expect(patched.current_turn_player_id).toBe('p-2');
    expect(patched.station_version).toBe(2);
    expect(patched.player1_average).toBe(100);
  });

  it('ignores older or duplicate station versions from the same epoch', () => {
    const currentMatch = { ...baseMatch, station_version: 5, station_lease_epoch: 1 };

    const outdatedSnapshot: SyncSnapshotPayload = {
      matchId: 'm-1',
      tournamentId: 't-1',
      stationSessionId: 'station-1',
      stationVersion: 4,
      leaseEpoch: 1,
      status: 'in_progress',
      winnerId: null,
      currentLeg: 1,
      currentTurnPlayerId: 'p-1',
      currentThrowerSlot: 1,
      player1Score: 501,
      player2Score: 501,
      player1LegsWon: 0,
      player2LegsWon: 0,
      starterPlayerId: 'p-1',
      throws: [],
      isCompleted: false,
    };

    const result = patchMatchWithSnapshot(currentMatch, outdatedSnapshot);
    expect(result).toBe(currentMatch);
  });
});

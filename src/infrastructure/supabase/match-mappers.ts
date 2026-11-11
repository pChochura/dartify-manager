import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import type { Match, MatchPatch, NewThrow, Throw } from '@/domain/match/types';
import type { MatchRow, ThrowRow } from '@/types/rows';

export type Db = SupabaseClient<Database>;

export function matchFromRow(row: MatchRow): Match {
  return {
    id: row.id,
    tournamentId: row.tournament_id,
    boardId: row.board_id,
    status: row.status,
    round: row.round,
    matchOrder: row.match_order,
    phaseIndex: row.phase_index,
    groupNumber: row.group_number,
    gameMode: row.game_mode,
    legsToWin: row.legs_to_win,
    player1Id: row.player1_id,
    player2Id: row.player2_id,
    refereeId: row.referee_id,
    player1Score: row.player1_score,
    player2Score: row.player2_score,
    player1LegsWon: row.player1_legs_won,
    player2LegsWon: row.player2_legs_won,
    currentLeg: row.current_leg,
    currentTurnPlayerId: row.current_turn_player_id,
    winnerId: row.winner_id,
    nextMatchId: row.next_match_id,
    nextMatchSlot: row.next_match_slot,
    nextLoserMatchId: row.next_loser_match_id,
    nextLoserMatchSlot: row.next_loser_match_slot,
    starterPlayerId: row.starter_player_id,
    maxTurnsPerLeg: row.max_turns_per_leg,
    currentThrowerSlot: row.current_thrower_slot ?? 1,
    player1Average: row.player1_average != null ? Number(row.player1_average) : null,
    player2Average: row.player2_average != null ? Number(row.player2_average) : null,
    stationSessionId: row.station_session_id ?? null,
    stationVersion: row.station_version != null ? Number(row.station_version) : 0,
    stationLeaseEpoch: row.station_lease_epoch != null ? Number(row.station_lease_epoch) : 1,
    activeStationName: row.active_station_name ?? null,
    leaseUpdatedAt: row.lease_updated_at ?? null,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    updatedAt: row.updated_at,
  };
}

export function matchToRow(match: Match): MatchRow {
  return {
    id: match.id,
    tournament_id: match.tournamentId,
    board_id: match.boardId,
    status: match.status,
    round: match.round,
    match_order: match.matchOrder,
    phase_index: match.phaseIndex,
    group_number: match.groupNumber,
    game_mode: match.gameMode,
    legs_to_win: match.legsToWin,
    player1_id: match.player1Id,
    player2_id: match.player2Id,
    referee_id: match.refereeId,
    player1_score: match.player1Score,
    player2_score: match.player2Score,
    player1_legs_won: match.player1LegsWon,
    player2_legs_won: match.player2LegsWon,
    current_leg: match.currentLeg,
    current_turn_player_id: match.currentTurnPlayerId,
    winner_id: match.winnerId,
    next_match_id: match.nextMatchId,
    next_match_slot: match.nextMatchSlot,
    next_loser_match_id: match.nextLoserMatchId,
    next_loser_match_slot: match.nextLoserMatchSlot,
    starter_player_id: match.starterPlayerId,
    max_turns_per_leg: match.maxTurnsPerLeg,
    current_thrower_slot: match.currentThrowerSlot ?? 1,
    player1_average: match.player1Average ?? null,
    player2_average: match.player2Average ?? null,
    station_session_id: match.stationSessionId ?? null,
    station_version: match.stationVersion ?? 0,
    station_lease_epoch: match.stationLeaseEpoch ?? 1,
    active_station_name: match.activeStationName ?? null,
    lease_updated_at: match.leaseUpdatedAt ?? null,
    started_at: match.startedAt,
    ended_at: match.endedAt,
    updated_at: match.updatedAt,
  };
}

const matchPatchColumns: Record<keyof MatchPatch, keyof MatchRow> = {
  boardId: 'board_id',
  status: 'status',
  round: 'round',
  matchOrder: 'match_order',
  phaseIndex: 'phase_index',
  groupNumber: 'group_number',
  gameMode: 'game_mode',
  legsToWin: 'legs_to_win',
  player1Id: 'player1_id',
  player2Id: 'player2_id',
  refereeId: 'referee_id',
  player1Score: 'player1_score',
  player2Score: 'player2_score',
  player1LegsWon: 'player1_legs_won',
  player2LegsWon: 'player2_legs_won',
  currentLeg: 'current_leg',
  currentTurnPlayerId: 'current_turn_player_id',
  starterPlayerId: 'starter_player_id',
  maxTurnsPerLeg: 'max_turns_per_leg',
  currentThrowerSlot: 'current_thrower_slot',
  player1Average: 'player1_average',
  player2Average: 'player2_average',
  stationSessionId: 'station_session_id',
  stationVersion: 'station_version',
  stationLeaseEpoch: 'station_lease_epoch',
  activeStationName: 'active_station_name',
  leaseUpdatedAt: 'lease_updated_at',
  winnerId: 'winner_id',
  nextMatchId: 'next_match_id',
  nextMatchSlot: 'next_match_slot',
  nextLoserMatchId: 'next_loser_match_id',
  nextLoserMatchSlot: 'next_loser_match_slot',
  startedAt: 'started_at',
  endedAt: 'ended_at',
  updatedAt: 'updated_at',
};

export function matchPatchToRow(patch: MatchPatch): Partial<MatchRow> {
  const row: Record<string, unknown> = {};
  for (const key of Object.keys(patch) as (keyof MatchPatch)[]) {
    if (patch[key] !== undefined) row[matchPatchColumns[key]] = patch[key];
  }
  return row as Partial<MatchRow>;
}

export function throwFromRow(row: ThrowRow): Throw {
  return {
    id: row.id,
    matchId: row.match_id,
    playerId: row.player_id,
    legNumber: row.leg_number,
    roundNumber: row.round_number,
    scoreBefore: row.score_before,
    pointsScored: row.points_scored,
    scoreAfter: row.score_after,
    isBust: row.is_bust,
    throwerSlot: row.thrower_slot ?? null,
    createdAt: row.created_at,
    dartsAtDouble: row.darts_at_double ?? null,
    dartsThrown: row.darts_thrown ?? null,
  };
}

export function throwToRow(throwModel: Throw): ThrowRow {
  return {
    id: throwModel.id,
    match_id: throwModel.matchId,
    player_id: throwModel.playerId,
    leg_number: throwModel.legNumber,
    round_number: throwModel.roundNumber,
    score_before: throwModel.scoreBefore,
    points_scored: throwModel.pointsScored,
    score_after: throwModel.scoreAfter,
    is_bust: throwModel.isBust,
    thrower_slot: throwModel.throwerSlot ?? null,
    created_at: throwModel.createdAt,
    ...(throwModel.dartsAtDouble !== undefined ? { darts_at_double: throwModel.dartsAtDouble } : {}),
    ...(throwModel.dartsThrown !== undefined ? { darts_thrown: throwModel.dartsThrown } : {}),
  };
}

export function newThrowToInsert(newThrow: NewThrow): Database['public']['Tables']['throws']['Insert'] {
  return {
    match_id: newThrow.matchId,
    player_id: newThrow.playerId,
    leg_number: newThrow.legNumber,
    round_number: newThrow.roundNumber,
    score_before: newThrow.scoreBefore,
    points_scored: newThrow.pointsScored,
    score_after: newThrow.scoreAfter,
    is_bust: newThrow.isBust,
    thrower_slot: newThrow.throwerSlot ?? null,
    ...(newThrow.dartsAtDouble !== undefined ? { darts_at_double: newThrow.dartsAtDouble } : {}),
    ...(newThrow.dartsThrown !== undefined ? { darts_thrown: newThrow.dartsThrown } : {}),
  };
}

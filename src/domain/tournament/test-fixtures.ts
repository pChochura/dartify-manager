import type { BoardRow, MatchRow, PlayerRow, ThrowRow } from '@/types/rows';

export function matchRow(overrides: Partial<MatchRow> = {}): MatchRow {
  return {
    id: 'm',
    tournament_id: 't1',
    board_id: null,
    current_leg: 1,
    current_turn_player_id: null,
    ended_at: null,
    game_mode: null,
    group_number: null,
    legs_to_win: null,
    match_order: 1,
    next_match_id: null,
    next_match_slot: null,
    next_loser_match_id: null,
    next_loser_match_slot: null,
    phase_index: 0,
    player1_id: null,
    player1_legs_won: 0,
    player1_score: 501,
    player2_id: null,
    player2_legs_won: 0,
    player2_score: 501,
    round: 1,
    referee_id: null,
    started_at: null,
    status: 'pending',
    updated_at: null,
    winner_id: null,
    starter_player_id: null,
    max_turns_per_leg: null,
    current_thrower_slot: 1,
    ...overrides,
  };
}

export function playerRow(id: string, overrides: Partial<PlayerRow> = {}): PlayerRow {
  return {
    id,
    tournament_id: 't1',
    nickname: id,
    seed_number: null,
    created_at: null,
    check_in_status: 'registered',
    checked_in: null,
    checked_in_at: null,
    deleted_at: null,
    fee_paid: false,
    registration_data: {},
    user_id: null,
    team_name: null,
    team_player1_name: null,
    team_player2_name: null,
    team_player1_user_id: null,
    team_player2_user_id: null,
    is_unpaired: false,
    ...overrides,
  } as PlayerRow;
}

export function boardRow(id: string, boardNumber: number, overrides: Partial<BoardRow> = {}): BoardRow {
  return { id, tournament_id: 't1', board_number: boardNumber, status: 'idle', current_match_id: null, ...overrides } as BoardRow;
}

export function throwRow(overrides: Partial<ThrowRow> = {}): ThrowRow {
  return {
    id: 'th-1',
    match_id: 'm1',
    player_id: 'p1',
    leg_number: 1,
    round_number: 1,
    score_before: 501,
    points_scored: 100,
    score_after: 401,
    is_bust: false,
    thrower_slot: 1,
    created_at: new Date().toISOString(),
    ...overrides,
  } as ThrowRow;
}

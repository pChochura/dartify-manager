import type { Database } from '@/types/database';

type MatchRow = Database['public']['Tables']['matches']['Row'];
type PlayerRow = Database['public']['Tables']['players']['Row'];
type BoardRow = Database['public']['Tables']['boards']['Row'];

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
    started_at: null,
    status: 'pending',
    updated_at: null,
    winner_id: null,
    ...overrides,
  };
}

export function playerRow(id: string, overrides: Partial<PlayerRow> = {}): PlayerRow {
  return { id, tournament_id: 't1', nickname: id, seed_number: null, created_at: null, ...overrides } as PlayerRow;
}

export function boardRow(id: string, boardNumber: number, overrides: Partial<BoardRow> = {}): BoardRow {
  return { id, tournament_id: 't1', board_number: boardNumber, status: 'idle', current_match_id: null, ...overrides } as BoardRow;
}

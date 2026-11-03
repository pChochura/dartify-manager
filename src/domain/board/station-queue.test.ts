import { describe, it, expect } from 'vitest';
import { resolveNextStationMatch } from './station-queue';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';

describe('resolveNextStationMatch', () => {
  const board: BoardRow = {
    id: 'b-1',
    board_number: 1,
    tournament_id: 't-1',
    current_match_id: 'm-current',
    status: 'active',
    pin: null,
    pin_session_token: null,
    pin_version: 1,
    updated_at: new Date().toISOString(),
  };

  const players = new Map<string, PlayerRow>([
    [
      'p1',
      {
        id: 'p1',
        nickname: 'Alice',
        tournament_id: 't-1',
        seed_number: 1,
        check_in_status: 'checked_in',
        checked_in: true,
        checked_in_at: '',
        created_at: '',
        deleted_at: null,
        fee_paid: true,
        registration_data: {},
        user_id: null,
      },
    ],
    [
      'p2',
      {
        id: 'p2',
        nickname: 'Bob',
        tournament_id: 't-1',
        seed_number: 2,
        check_in_status: 'checked_in',
        checked_in: true,
        checked_in_at: '',
        created_at: '',
        deleted_at: null,
        fee_paid: true,
        registration_data: {},
        user_id: null,
      },
    ],
    [
      'p3',
      {
        id: 'p3',
        nickname: 'Charlie',
        tournament_id: 't-1',
        seed_number: 3,
        check_in_status: 'checked_in',
        checked_in: true,
        checked_in_at: '',
        created_at: '',
        deleted_at: null,
        fee_paid: true,
        registration_data: {},
        user_id: null,
      },
    ],
    [
      'p4',
      {
        id: 'p4',
        nickname: 'Dave',
        tournament_id: 't-1',
        seed_number: 4,
        check_in_status: 'checked_in',
        checked_in: true,
        checked_in_at: '',
        created_at: '',
        deleted_at: null,
        fee_paid: true,
        registration_data: {},
        user_id: null,
      },
    ],
  ]);

  function createMockMatch(partial: Partial<MatchRow> & { id: string }): MatchRow {
    return {
      tournament_id: 't-1',
      board_id: null,
      player1_id: null,
      player2_id: null,
      status: 'pending',
      round: 1,
      match_order: 1,
      group_number: null,
      updated_at: '',
      started_at: null,
      ended_at: null,
      winner_id: null,
      referee_id: null,
      player1_legs_won: 0,
      player2_legs_won: 0,
      player1_score: 501,
      player2_score: 501,
      current_leg: 1,
      current_turn_player_id: null,
      game_mode: '501',
      legs_to_win: 3,
      phase_index: 0,
      next_match_id: null,
      next_match_slot: null,
      next_loser_match_id: null,
      next_loser_match_slot: null,
      starter_player_id: null,
      max_turns_per_leg: null,
      ...partial,
      id: partial.id,
    };
  }

  it('returns null if there are no pending matches', () => {
    const matches: MatchRow[] = [
      createMockMatch({
        id: 'm-current',
        board_id: 'b-1',
        player1_id: 'p1',
        player2_id: 'p2',
        status: 'in_progress',
      }),
    ];

    const result = resolveNextStationMatch(board, 'm-current', matches, players);
    expect(result).toBeNull();
  });

  it('prioritizes an explicitly board-assigned pending match', () => {
    const matches: MatchRow[] = [
      createMockMatch({
        id: 'm-current',
        board_id: 'b-1',
        player1_id: 'p1',
        player2_id: 'p2',
        status: 'in_progress',
      }),
      createMockMatch({
        id: 'm-pinned',
        board_id: 'b-1',
        player1_id: 'p3',
        player2_id: 'p4',
        status: 'pending',
        round: 2,
      }),
    ];

    const result = resolveNextStationMatch(board, 'm-current', matches, players);
    expect(result).not.toBeNull();
    expect(result?.matchId).toBe('m-pinned');
    expect(result?.player1Name).toBe('Charlie');
    expect(result?.player2Name).toBe('Dave');
    expect(result?.isPinnedToBoard).toBe(true);
  });

  it('selects the next group-pinned match when in group_pinned dispatch mode', () => {
    const matches: MatchRow[] = [
      createMockMatch({
        id: 'm-g1',
        player1_id: 'p1',
        player2_id: 'p3',
        status: 'pending',
        round: 1,
        match_order: 1,
        group_number: 1,
      }),
      createMockMatch({
        id: 'm-g2',
        player1_id: 'p2',
        player2_id: 'p4',
        status: 'pending',
        round: 1,
        match_order: 2,
        group_number: 2,
      }),
    ];

    // Board 1 assigned to Group 1
    const result = resolveNextStationMatch(board, null, matches, players, {
      dispatchMode: 'group_pinned',
      totalBoardsCount: 2,
    });

    expect(result?.matchId).toBe('m-g1');
    expect(result?.groupNumber).toBe(1);
    expect(result?.player1Name).toBe('Alice');
    expect(result?.player2Name).toBe('Charlie');
  });

  it('bypasses a match whose player is currently busy on another board when a playable match exists', () => {
    const matches: MatchRow[] = [
      // Current active match on Board 2 involving Alice (p1)
      createMockMatch({
        id: 'm-board-2',
        board_id: 'b-2',
        player1_id: 'p1',
        player2_id: 'p2',
        status: 'in_progress',
      }),
      // Match 1 on Board 1 includes busy Alice (p1)
      createMockMatch({
        id: 'm-busy',
        board_id: 'b-1',
        player1_id: 'p1',
        player2_id: 'p3',
        status: 'pending',
        round: 1,
        match_order: 1,
      }),
      // Match 2 on Board 1 has Charlie (p3) vs Dave (p4) - neither is busy
      createMockMatch({
        id: 'm-playable',
        board_id: 'b-1',
        player1_id: 'p3',
        player2_id: 'p4',
        status: 'pending',
        round: 1,
        match_order: 2,
      }),
    ];

    const result = resolveNextStationMatch(board, null, matches, players);
    expect(result?.matchId).toBe('m-playable');
    expect(result?.status).toBe('ready');
  });

  it('marks match as player_busy when all candidates involve currently playing players', () => {
    const matches: MatchRow[] = [
      // Active match on Board 2 involving Alice (p1)
      createMockMatch({
        id: 'm-board-2',
        board_id: 'b-2',
        player1_id: 'p1',
        player2_id: 'p2',
        status: 'in_progress',
      }),
      // The only pending match involves busy Alice (p1)
      createMockMatch({
        id: 'm-busy',
        board_id: 'b-1',
        player1_id: 'p1',
        player2_id: 'p3',
        status: 'pending',
        round: 1,
        match_order: 1,
      }),
    ];

    const result = resolveNextStationMatch(board, null, matches, players);
    expect(result?.matchId).toBe('m-busy');
    expect(result?.status).toBe('player_busy');
    expect(result?.busyPlayerName).toBe('Alice');
  });

  it('includes referee details when match has an assigned referee', () => {
    const matches: MatchRow[] = [
      createMockMatch({
        id: 'm-ref',
        board_id: 'b-1',
        player1_id: 'p1',
        player2_id: 'p2',
        referee_id: 'p3',
        status: 'pending',
      }),
    ];

    const result = resolveNextStationMatch(board, null, matches, players);
    expect(result?.matchId).toBe('m-ref');
    expect(result?.refereeId).toBe('p3');
    expect(result?.refereeName).toBe('Charlie');
  });
});

import { describe, expect, it } from 'vitest';
import { derivePlayerInPlayState } from './player-in-play';
import { createTournamentPhase } from './phases';
import { boardRow, matchRow, playerRow } from './test-fixtures';
import type { TournamentRow } from '@/types/rows';

const mockTournament: TournamentRow = {
  id: 't1',
  name: 'Dartify Open',
  organizer_id: 'org1',
  status: 'in_progress',
  game_mode: '501',
  bracket_type: 'groups_knockout',
  legs_to_win: 3,
  boards_count: 2,
  max_players: 8,
  phases: null,
  public_slug: 'dartify-open',
  has_group_referees: true,
  auto_assign_boards: true,
  board_dispatch_mode: 'dynamic',
  board_group_assignments: {},
  is_private: false,
  password: null,
  registration_fields: null,
  parent_tournament_id: null,
  division_name: null,
  is_consolation: false,
  consolation_source_id: null,
  assigned_boards: null,
  deleted_at: null,
  starts_at: null,
  check_in_deadline: null,
  allow_late_registration: false,
  require_password_for_registration: false,
  requires_fee: true,
  entry_fee_amount: null,
  max_turns_per_leg: null,
  who_starts_resolver: false,
  league_season_id: null,
  round_number: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const players = [
  playerRow('p1', { nickname: 'Alice', seed_number: 1 }),
  playerRow('p2', { nickname: 'Bob', seed_number: 2 }),
  playerRow('p3', { nickname: 'Charlie', seed_number: 3 }),
  playerRow('p4', { nickname: 'Dave', seed_number: 4 }),
];

const boards = [
  boardRow('b1', 1, { status: 'in_use' }),
  boardRow('b2', 2, { status: 'idle' }),
];

describe('derivePlayerInPlayState', () => {
  it('returns null if player ID is not registered', () => {
    const state = derivePlayerInPlayState('unknown', mockTournament, [], players, boards);
    expect(state).toBeNull();
  });

  it('identifies active in_progress match with assigned board and opponent', () => {
    const matches = [
      matchRow({
        id: 'm1',
        player1_id: 'p1',
        player2_id: 'p2',
        board_id: 'b1',
        status: 'in_progress',
        player1_legs_won: 2,
        player2_legs_won: 1,
        player1_score: 170,
        player2_score: 301,
        current_turn_player_id: 'p1',
        group_number: 1,
      }),
      matchRow({
        id: 'm2',
        player1_id: 'p1',
        player2_id: 'p3',
        status: 'pending',
        group_number: 1,
      }),
    ];

    const state = derivePlayerInPlayState('p1', mockTournament, matches, players, boards);
    expect(state).not.toBeNull();
    expect(state!.activeMatch).not.toBeNull();
    expect(state!.activeMatch!.id).toBe('m1');
    expect(state!.activeMatch!.boardNumber).toBe(1);
    expect(state!.activeMatch!.opponent?.nickname).toBe('Bob');
    expect(state!.activeMatch!.myLegsWon).toBe(2);
    expect(state!.activeMatch!.opponentLegsWon).toBe(1);
    expect(state!.activeMatch!.isMyTurn).toBe(true);
    // When activeMatch exists, nextMatch is deferred
    expect(state!.nextMatch).toBeNull();
  });

  it('identifies next match when no active match is currently playing', () => {
    const matches = [
      matchRow({
        id: 'm1',
        player1_id: 'p1',
        player2_id: 'p2',
        status: 'completed',
        winner_id: 'p1',
        player1_legs_won: 3,
        player2_legs_won: 1,
        group_number: 1,
      }),
      matchRow({
        id: 'm2',
        player1_id: 'p1',
        player2_id: 'p3',
        status: 'pending',
        round: 2,
        match_order: 1,
        group_number: 1,
      }),
    ];

    const state = derivePlayerInPlayState('p1', mockTournament, matches, players, boards);
    expect(state!.activeMatch).toBeNull();
    expect(state!.nextMatch).not.toBeNull();
    expect(state!.nextMatch!.id).toBe('m2');
    expect(state!.nextMatch!.opponent?.nickname).toBe('Charlie');
    expect(state!.completedMatches).toHaveLength(1);
    expect(state!.completedMatches[0].isWinner).toBe(true);
    expect(state!.stats).toEqual({
      matchesPlayed: 1,
      matchesWon: 1,
      legsWon: 3,
      legsLost: 1,
    });
  });

  it('detects active referee duties and upcoming duties', () => {
    const matches = [
      matchRow({
        id: 'm_ref_live',
        player1_id: 'p2',
        player2_id: 'p3',
        referee_id: 'p1',
        board_id: 'b2',
        status: 'calling',
        round: 1,
        group_number: 1,
      }),
      matchRow({
        id: 'm_ref_next',
        player1_id: 'p3',
        player2_id: 'p4',
        referee_id: 'p1',
        status: 'pending',
        round: 2,
        group_number: 1,
      }),
    ];

    const state = derivePlayerInPlayState('p1', mockTournament, matches, players, boards);
    expect(state!.activeRefereeDuty).not.toBeNull();
    expect(state!.activeRefereeDuty!.id).toBe('m_ref_live');
    expect(state!.activeRefereeDuty!.boardNumber).toBe(2);
    expect(state!.activeRefereeDuty!.player1?.nickname).toBe('Bob');
    expect(state!.activeRefereeDuty!.player2?.nickname).toBe('Charlie');
  });

  it('calculates group context, rank, qualification threshold, and all group standings', () => {
    const phases = [
      {
        ...createTournamentPhase('groups', 4, 0),
        groupCount: 1,
        qualifiersPerGroup: 2,
      },
    ];

    const matches = [
      matchRow({
        id: 'm1',
        phase_index: 0,
        group_number: 1,
        player1_id: 'p1',
        player2_id: 'p2',
        player1_legs_won: 3,
        player2_legs_won: 0,
        status: 'completed',
        winner_id: 'p1',
      }),
      matchRow({
        id: 'm2',
        phase_index: 0,
        group_number: 1,
        player1_id: 'p3',
        player2_id: 'p4',
        player1_legs_won: 3,
        player2_legs_won: 1,
        status: 'completed',
        winner_id: 'p3',
      }),
    ];

    const stateP1 = derivePlayerInPlayState('p1', mockTournament, matches, players, boards, phases);
    expect(stateP1!.groupContext).not.toBeNull();
    expect(stateP1!.groupContext!.groupNumber).toBe(1);
    expect(stateP1!.groupContext!.rank).toBe(1); // 1 win, +3 leg diff
    expect(stateP1!.groupContext!.isQualifying).toBe(true);
    expect(stateP1!.groupContext!.qualifiersPerGroup).toBe(2);
    expect(stateP1!.groupContext!.totalPlayers).toBe(4);
    expect(stateP1!.allGroups).toHaveLength(1);
    expect(stateP1!.allGroups[0].standings).toHaveLength(4);

    const stateP2 = derivePlayerInPlayState('p2', mockTournament, matches, players, boards, phases);
    expect(stateP2!.groupContext!.rank).toBe(4); // 0 wins, -3 leg diff
    expect(stateP2!.groupContext!.isQualifying).toBe(false);
  });

  it('marks player as isEliminated when losing in knockout format with no more matches', () => {
    const phases = [createTournamentPhase('single_elimination', 4, 0)];
    const matches = [
      matchRow({
        id: 'm1',
        phase_index: 0,
        round: 1,
        player1_id: 'p1',
        player2_id: 'p2',
        player1_legs_won: 3,
        player2_legs_won: 1,
        status: 'completed',
        winner_id: 'p1',
      }),
    ];

    const stateP2 = derivePlayerInPlayState('p2', mockTournament, matches, players, boards, phases);
    expect(stateP2!.isEliminated).toBe(true);

    const stateP1 = derivePlayerInPlayState('p1', mockTournament, matches, players, boards, phases);
    expect(stateP1!.isEliminated).toBe(false);
  });

  it('does not mark a wildcard player as eliminated when advancing to knockout', () => {
    const customPlayers = [
      playerRow('p1', { nickname: 'Alice' }),
      playerRow('p2', { nickname: 'Bob' }),
      playerRow('p3', { nickname: 'Charlie' }), // 3rd in group, wildcard in knockout
    ];
    const customBoards = [boardRow('b1', 1)];
    const phases = [
      createTournamentPhase('groups', 3, 0),
      createTournamentPhase('single_elimination', 4, 1),
    ];
    // Group matches completed: p1 and p2 qualified, p3 was 3rd with 0 wins
    const matches = [
      matchRow({
        id: 'gm1',
        phase_index: 0,
        group_number: 1,
        player1_id: 'p1',
        player2_id: 'p2',
        player1_legs_won: 2,
        player2_legs_won: 0,
        status: 'completed',
        winner_id: 'p1',
      }),
      matchRow({
        id: 'gm2',
        phase_index: 0,
        group_number: 1,
        player1_id: 'p1',
        player2_id: 'p3',
        player1_legs_won: 2,
        player2_legs_won: 0,
        status: 'completed',
        winner_id: 'p1',
      }),
      matchRow({
        id: 'gm3',
        phase_index: 0,
        group_number: 1,
        player1_id: 'p2',
        player2_id: 'p3',
        player1_legs_won: 2,
        player2_legs_won: 0,
        status: 'completed',
        winner_id: 'p2',
      }),
      // Knockout match has p3 as wildcard player
      matchRow({
        id: 'km1',
        phase_index: 1,
        round: 1,
        player1_id: 'p1',
        player2_id: 'p3',
        status: 'pending',
      }),
    ];

    const stateP3 = derivePlayerInPlayState('p3', mockTournament, matches, customPlayers, customBoards, phases);
    expect(stateP3).not.toBeNull();
    expect(stateP3!.isEliminated).toBe(false);
    expect(stateP3!.nextMatch).not.toBeNull();
    expect(stateP3!.nextMatch?.id).toBe('km1');
  });
});

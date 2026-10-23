import { describe, it, expect } from 'vitest';
import {
  calculateTournamentRemainingTime,
  formatEstimatedTimeDisplay,
  splitRemainingMinutes,
} from './remaining-time';
import type { MatchRow } from '@/types/rows';
import type { TournamentPhase } from './phases';

function createMockMatch(overrides: Partial<MatchRow> = {}): MatchRow {
  return {
    id: `m-${Math.random().toString(36).substring(2, 7)}`,
    tournament_id: 't-1',
    phase_index: 0,
    round: 1,
    match_order: 1,
    player1_id: 'p-1',
    player2_id: 'p-2',
    player1_score: 501,
    player2_score: 501,
    player1_legs_won: 0,
    player2_legs_won: 0,
    current_leg: 1,
    current_turn_player_id: 'p-1',
    status: 'pending',
    game_mode: '501',
    legs_to_win: 2,
    board_id: null,
    referee_id: null,
    winner_id: null,
    group_number: null,
    next_match_id: null,
    next_match_slot: null,
    next_loser_match_id: null,
    next_loser_match_slot: null,
    starter_player_id: null,
    max_turns_per_leg: null,
    started_at: null,
    ended_at: null,
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

describe('splitRemainingMinutes', () => {
  it('splits minutes into hours and minutes correctly', () => {
    expect(splitRemainingMinutes(0)).toEqual({ hours: 0, minutes: 0, totalMinutes: 0 });
    expect(splitRemainingMinutes(45)).toEqual({ hours: 0, minutes: 45, totalMinutes: 45 });
    expect(splitRemainingMinutes(60)).toEqual({ hours: 1, minutes: 0, totalMinutes: 60 });
    expect(splitRemainingMinutes(135)).toEqual({ hours: 2, minutes: 15, totalMinutes: 135 });
  });
});

describe('formatEstimatedTimeDisplay', () => {
  it('formats non-positive minutes as a dash', () => {
    expect(formatEstimatedTimeDisplay(0)).toBe('—');
    expect(formatEstimatedTimeDisplay(-5)).toBe('—');
  });

  it('formats sub-hour minutes', () => {
    expect(formatEstimatedTimeDisplay(45)).toBe('~45 min');
    expect(formatEstimatedTimeDisplay(10)).toBe('~10 min');
  });

  it('formats exact hours', () => {
    expect(formatEstimatedTimeDisplay(60)).toBe('~1h');
    expect(formatEstimatedTimeDisplay(120)).toBe('~2h');
  });

  it('formats hours and minutes', () => {
    expect(formatEstimatedTimeDisplay(75)).toBe('~1h 15m');
    expect(formatEstimatedTimeDisplay(150)).toBe('~2h 30m');
  });
});

describe('calculateTournamentRemainingTime', () => {
  const singlePhase: TournamentPhase[] = [
    {
      name: 'Knockout',
      format: 'single_elimination',
      groupCount: 1,
      qualifiersPerGroup: 2,
      gameMode: '501',
      legsToWin: 2,
    },
  ];

  it('returns 0 remaining time when tournament is completed', () => {
    const matches: MatchRow[] = [
      createMockMatch({ status: 'completed', winner_id: 'p-1' }),
    ];

    const result = calculateTournamentRemainingTime({
      tournamentStatus: 'completed',
      totalBoardsCount: 2,
      playerCount: 2,
      phases: singlePhase,
      matches,
    });

    expect(result.isCompleted).toBe(true);
    expect(result.remainingMatches).toBe(0);
    expect(result.estimatedMinutesRemaining).toBe(0);
    expect(result.progressPercent).toBe(100);
    expect(result.estimatedCompletionDate).toBeNull();
  });

  it('estimates time for single elimination tournament with 1 pending match', () => {
    const matches: MatchRow[] = [
      createMockMatch({ status: 'pending' }),
    ];

    const result = calculateTournamentRemainingTime({
      tournamentStatus: 'in_progress',
      totalBoardsCount: 4,
      playerCount: 2,
      phases: singlePhase,
      matches,
    });

    expect(result.isCompleted).toBe(false);
    expect(result.totalMatches).toBe(1);
    expect(result.remainingMatches).toBe(1);
    expect(result.estimatedMinutesRemaining).toBeGreaterThan(0);
    expect(result.progressPercent).toBe(0);
    expect(result.estimatedCompletionDate).not.toBeNull();
  });

  it('reduces remaining time for active in-progress matches', () => {
    const now = new Date();
    const tenMinAgo = new Date(now.getTime() - 10 * 60000).toISOString();

    const pendingMatch = createMockMatch({ status: 'pending' });
    const inProgressMatch = createMockMatch({
      status: 'in_progress',
      started_at: tenMinAgo,
    });

    const pendingResult = calculateTournamentRemainingTime({
      tournamentStatus: 'in_progress',
      totalBoardsCount: 1,
      playerCount: 2,
      phases: singlePhase,
      matches: [pendingMatch],
      now,
    });

    const inProgressResult = calculateTournamentRemainingTime({
      tournamentStatus: 'in_progress',
      totalBoardsCount: 1,
      playerCount: 2,
      phases: singlePhase,
      matches: [inProgressMatch],
      now,
    });

    expect(inProgressResult.estimatedMinutesRemaining).toBeLessThan(
      pendingResult.estimatedMinutesRemaining
    );
  });

  it('simulates parallel boards utilization for group matches', () => {
    const groupPhase: TournamentPhase[] = [
      {
        name: 'Group Stage',
        format: 'groups',
        groupCount: 2,
        qualifiersPerGroup: 2,
        gameMode: '501',
        legsToWin: 2,
      },
    ];

    // 8 group matches
    const matches: MatchRow[] = Array.from({ length: 8 }, () =>
      createMockMatch({ status: 'pending', group_number: 1 })
    );

    // With 1 board vs 4 boards
    const result1Board = calculateTournamentRemainingTime({
      tournamentStatus: 'in_progress',
      totalBoardsCount: 1,
      playerCount: 8,
      phases: groupPhase,
      matches,
    });

    const result4Boards = calculateTournamentRemainingTime({
      tournamentStatus: 'in_progress',
      totalBoardsCount: 4,
      playerCount: 8,
      phases: groupPhase,
      matches,
    });

    expect(result4Boards.estimatedMinutesRemaining).toBeLessThan(
      result1Board.estimatedMinutesRemaining
    );
    expect(result4Boards.estimatedRoundsRemaining).toBe(2); // 8 / 4 = 2 rounds
    expect(result1Board.estimatedRoundsRemaining).toBe(8); // 8 / 1 = 8 rounds
  });

  it('projects future elimination phase matches from group stage', () => {
    const multiPhases: TournamentPhase[] = [
      {
        name: 'Group Stage',
        format: 'groups',
        groupCount: 2,
        qualifiersPerGroup: 2, // 4 qualifiers total
        gameMode: '501',
        legsToWin: 2,
      },
      {
        name: 'Finals',
        format: 'single_elimination',
        groupCount: 1,
        qualifiersPerGroup: 1,
        gameMode: '501',
        legsToWin: 3,
      },
    ];

    // 6 group matches (phase 0)
    const matches: MatchRow[] = Array.from({ length: 6 }, () =>
      createMockMatch({ phase_index: 0, status: 'pending' })
    );

    const result = calculateTournamentRemainingTime({
      tournamentStatus: 'in_progress',
      totalBoardsCount: 2,
      playerCount: 8,
      phases: multiPhases,
      matches,
    });

    // 6 group matches + 3 knockout matches (4 players in single elim: 2 semis + 1 final = 3)
    // Total should be 9 matches!
    expect(result.totalMatches).toBe(9);
    expect(result.remainingMatches).toBe(9);
  });

  it('ignores bye matches in playable counts', () => {
    const matches: MatchRow[] = [
      createMockMatch({ status: 'bye', winner_id: 'p-1' }),
      createMockMatch({ status: 'pending' }),
    ];

    const result = calculateTournamentRemainingTime({
      tournamentStatus: 'in_progress',
      totalBoardsCount: 2,
      playerCount: 3,
      phases: singlePhase,
      matches,
    });

    expect(result.totalMatches).toBe(1); // Only 1 playable match
    expect(result.remainingMatches).toBe(1);
    expect(result.completedMatches).toBe(0);
  });
});

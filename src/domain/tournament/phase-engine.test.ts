import { describe, expect, it } from 'vitest';
import { buildTournamentPhaseMatches } from './phase-engine';
import { createTournamentPhase } from './phases';
import { playerRow } from './test-fixtures';
import type { TournamentRow } from '@/types/rows';

const tournament = { id: 't1', game_mode: '501', legs_to_win: 2 } as TournamentRow;
const players = (n: number) => Array.from({ length: n }, (_, i) => playerRow(`p${i + 1}`, { seed_number: i + 1 }));

describe('buildTournamentPhaseMatches', () => {
  it('builds a full single-elimination tree', () => {
    const phase = createTournamentPhase('single_elimination', 8, 0);
    const matches = buildTournamentPhaseMatches(tournament, phase, 0, players(8));
    expect(matches).toHaveLength(7);
    expect(matches.filter((m) => m.round === 1)).toHaveLength(4);
    expect(matches.filter((m) => !m.next_match_id)).toHaveLength(1);
    expect(matches.every((m) => m.tournament_id === 't1' && m.phase_index === 0)).toBe(true);
    expect(matches.every((m) => m.game_mode === '501' && m.legs_to_win === 2)).toBe(true);
  });

  it('uses phase overrides over tournament defaults', () => {
    const phase = { ...createTournamentPhase('single_elimination', 4, 1), gameMode: '301', legsToWin: 3 };
    const matches = buildTournamentPhaseMatches(tournament, phase, 1, players(4));
    expect(matches.every((m) => m.game_mode === '301' && m.legs_to_win === 3 && m.phase_index === 1)).toBe(true);
  });

  it('places every player exactly once in the first round', () => {
    const phase = createTournamentPhase('single_elimination', 6, 0);
    const matches = buildTournamentPhaseMatches(tournament, phase, 0, players(6));
    const placed = matches.flatMap((m) => [m.player1_id, m.player2_id]).filter(Boolean);
    expect(new Set(placed).size).toBe(6);
  });

  it('builds round robin groups where each pair meets once', () => {
    const phase = { ...createTournamentPhase('groups', 8, 0), groupCount: 2 };
    const matches = buildTournamentPhaseMatches(tournament, phase, 0, players(8));
    expect(matches).toHaveLength(12);
    expect(new Set(matches.map((m) => m.group_number))).toEqual(new Set([1, 2]));
    const pairs = matches.map((m) => [m.player1_id, m.player2_id].sort().join('-'));
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it('builds a double-elimination bracket with loser links', () => {
    const phase = createTournamentPhase('double_elimination', 4, 0);
    const matches = buildTournamentPhaseMatches(tournament, phase, 0, players(4));
    expect(matches.length).toBeGreaterThan(3);
    expect(matches.some((m) => m.next_loser_match_id)).toBe(true);
  });

  it('assigns group referees when has_group_referees is true', () => {
    const phase = { ...createTournamentPhase('groups', 6, 0), groupCount: 2 };
    const matches = buildTournamentPhaseMatches(
      { ...tournament, has_group_referees: true } as TournamentRow,
      phase,
      0,
      players(6)
    );
    // 6 players into 2 groups => 3 players per group => 3 matches per group = 6 matches total
    expect(matches).toHaveLength(6);
    expect(matches.every((m) => m.referee_id !== null)).toBe(true);
    for (const match of matches) {
      expect(match.referee_id).not.toBe(match.player1_id);
      expect(match.referee_id).not.toBe(match.player2_id);
    }
  });

  it('does not assign group referees when has_group_referees is false', () => {
    const phase = { ...createTournamentPhase('groups', 6, 0), groupCount: 2, hasGroupReferees: false };
    const matches = buildTournamentPhaseMatches(
      { ...tournament, has_group_referees: true } as TournamentRow,
      phase,
      0,
      players(6)
    );
    expect(matches.every((m) => m.referee_id === null)).toBe(true);
  });
});

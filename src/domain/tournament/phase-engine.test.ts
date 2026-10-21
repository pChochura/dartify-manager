import { describe, expect, it } from 'vitest';
import { buildTournamentPhaseMatches, rankGroupPlayers } from './phase-engine';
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

  it('assigns granular per-round legs and game modes in single elimination', () => {
    const phase = {
      ...createTournamentPhase('single_elimination', 8, 0),
      legsToWin: 2,
      roundLegsToWin: { 1: 2, 2: 3, 3: 5 },
      roundGameModes: { 3: '701' },
    };
    const matches = buildTournamentPhaseMatches(tournament, phase, 0, players(8));
    // 8 players => Round 1 (QF, 4 matches), Round 2 (SF, 2 matches), Round 3 (Final, 1 match)
    const r1 = matches.filter((m) => m.round === 1);
    const r2 = matches.filter((m) => m.round === 2);
    const r3 = matches.filter((m) => m.round === 3);

    expect(r1.every((m) => m.legs_to_win === 2 && m.game_mode === '501')).toBe(true);
    expect(r2.every((m) => m.legs_to_win === 3 && m.game_mode === '501')).toBe(true);
    expect(r3.every((m) => m.legs_to_win === 5 && m.game_mode === '701')).toBe(true);
  });

  it('applies per-round legs only to winners bracket and final in double elimination', () => {
    const phase = {
      ...createTournamentPhase('double_elimination', 4, 0),
      legsToWin: 2,
      roundLegsToWin: { 1: 3, 2: 4, 3: 6 },
    };
    const matches = buildTournamentPhaseMatches(tournament, phase, 0, players(4));
    const finalMatch = matches.find((m) => m.round === 3);
    expect(finalMatch?.legs_to_win).toBe(6);
  });
});

describe('rankGroupPlayers with extraQualifierForLargerGroups', () => {
  it('advances extra player from larger groups when enabled', () => {
    // 5 players in 2 groups: Group 1 has 3 players (p1, p2, p3), Group 2 has 2 players (p4, p5)
    const pl = players(5);
    const matches = [
      // Group 1 matches
      { group_number: 1, player1_id: 'p1', player2_id: 'p2', winner_id: 'p1', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      { group_number: 1, player1_id: 'p1', player2_id: 'p3', winner_id: 'p1', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      { group_number: 1, player1_id: 'p2', player2_id: 'p3', winner_id: 'p2', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      // Group 2 matches
      { group_number: 2, player1_id: 'p4', player2_id: 'p5', winner_id: 'p4', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
    ];

    // Without extraQualifier: base qualifiers = 1 per group => 2 qualifiers total (p1, p4)
    const normal = rankGroupPlayers(matches, pl, 2, 1, false);
    expect(normal.map((p) => p.id)).toEqual(['p1', 'p4']);

    // With extraQualifier: Group 1 has size 3 (> 2), so it gets 1+1 = 2 qualifiers (p1, p2). Group 2 gets 1 qualifier (p4).
    const withExtra = rankGroupPlayers(matches, pl, 2, 1, true);
    expect(withExtra.map((p) => p.id)).toEqual(['p1', 'p2', 'p4']);
  });
});

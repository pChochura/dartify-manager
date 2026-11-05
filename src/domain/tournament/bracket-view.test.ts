import { describe, expect, it } from 'vitest';
import { buildBracketView } from './bracket-view';
import { createTournamentPhase } from './phases';
import { matchRow, playerRow } from './test-fixtures';

const players = ['a', 'b', 'c', 'd'].map((id) => playerRow(id));

describe('buildBracketView', () => {
  it('handles an empty tournament', () => {
    const view = buildBracketView([], players, []);
    expect(view).toEqual({ activePhaseIndex: 0, standings: [], columns: [], championId: null });
  });

  it('titles knockout rounds and finds the champion', () => {
    const phases = [createTournamentPhase('single_elimination', 4, 0)];
    const matches = [
      matchRow({ id: 's1', round: 1, match_order: 1, status: 'completed', winner_id: 'a' }),
      matchRow({ id: 's2', round: 1, match_order: 2, status: 'completed', winner_id: 'c' }),
      matchRow({ id: 'f', round: 2, match_order: 1, status: 'completed', winner_id: 'a' }),
    ];
    const view = buildBracketView(matches, players, phases);
    expect(view.columns.map((c) => c.title.kind)).toEqual(['semifinals', 'final']);
    expect(view.championId).toBe('a');
  });

  it('builds standings for group phases and marks completion', () => {
    const phases = [{ ...createTournamentPhase('groups', 4, 0), groupCount: 1 }, createTournamentPhase('single_elimination', 2, 1)];
    const matches = [
      matchRow({ id: 'g1', phase_index: 0, round: 1, player1_id: 'a', player2_id: 'b', status: 'completed', winner_id: 'a' }),
      matchRow({ id: 'k1', phase_index: 1, round: 1, status: 'pending' }),
    ];
    const view = buildBracketView(matches, players, phases);
    expect(view.activePhaseIndex).toBe(1);
    expect(view.standings).toHaveLength(1);
    expect(view.standings[0].isComplete).toBe(true);
    expect(view.columns[0].title).toEqual({ kind: 'final' });
  });

  it('projects second stage knockout columns when only group phase matches exist', () => {
    const phases = [
      { ...createTournamentPhase('groups', 4, 0), groupCount: 2, qualifiersPerGroup: 2 },
      createTournamentPhase('single_elimination', 4, 1),
    ];
    // Group matches only
    const matches = [
      matchRow({ id: 'g1', phase_index: 0, group_number: 1, round: 1, player1_id: 'a', player2_id: 'b', status: 'completed', winner_id: 'a', player1_legs_won: 2, player2_legs_won: 0 }),
      matchRow({ id: 'g2', phase_index: 0, group_number: 2, round: 1, player1_id: 'c', player2_id: 'd', status: 'completed', winner_id: 'c', player1_legs_won: 2, player2_legs_won: 1 }),
    ];
    const view = buildBracketView(matches, players, phases);
    expect(view.activePhaseIndex).toBe(0);
    expect(view.standings).toHaveLength(1);
    // Columns should contain projected knockout stage (semifinals and final for 4 players)
    expect(view.columns.map((c) => c.title.kind)).toEqual(['semifinals', 'final']);
    // Round 1 projected match has player1_id seeded from group standings
    expect(view.columns[0].matches[0].player1_id).toBe('a');
    expect(view.columns[0].matches[0].id).toContain('projected-1-1-1');
  });

  it('projects bracket with proper grid size (8 slots, 0 byes) for 3 groups x 2 qualifiers + 2 wildcards', () => {
    const allPlayers = Array.from({ length: 12 }, (_, i) => playerRow(`p${i + 1}`));
    const phases = [
      {
        ...createTournamentPhase('groups', 12, 0),
        groupCount: 3,
        qualifiersPerGroup: 2,
        wildcardCount: 2,
      },
      createTournamentPhase('single_elimination', 8, 1),
    ];

    // Matches establishing standings:
    // Group 1: p1 (1st), p2 (2nd), p3 (3rd), p4 (4th)
    // Group 2: p5 (1st), p6 (2nd), p7 (3rd), p8 (4th)
    // Group 3: p9 (1st), p10 (2nd), p11 (3rd), p12 (4th)
    // Candidates for wildcards among 3rd places:
    // p7 (diff +1), p3 (diff 0), p11 (diff -1) -> top 2 wildcards are p7 and p3
    const matches = [
      // Group 1
      matchRow({ id: 'g1_1', phase_index: 0, group_number: 1, player1_id: 'p1', player2_id: 'p2', status: 'completed', winner_id: 'p1', player1_legs_won: 3, player2_legs_won: 0 }),
      matchRow({ id: 'g1_2', phase_index: 0, group_number: 1, player1_id: 'p3', player2_id: 'p4', status: 'completed', winner_id: 'p3', player1_legs_won: 3, player2_legs_won: 1 }),
      // Group 2
      matchRow({ id: 'g2_1', phase_index: 0, group_number: 2, player1_id: 'p5', player2_id: 'p6', status: 'completed', winner_id: 'p5', player1_legs_won: 3, player2_legs_won: 0 }),
      matchRow({ id: 'g2_2', phase_index: 0, group_number: 2, player1_id: 'p7', player2_id: 'p8', status: 'completed', winner_id: 'p7', player1_legs_won: 3, player2_legs_won: 0 }),
      // Group 3
      matchRow({ id: 'g3_1', phase_index: 0, group_number: 3, player1_id: 'p9', player2_id: 'p10', status: 'completed', winner_id: 'p9', player1_legs_won: 3, player2_legs_won: 0 }),
      matchRow({ id: 'g3_2', phase_index: 0, group_number: 3, player1_id: 'p11', player2_id: 'p12', status: 'completed', winner_id: 'p11', player1_legs_won: 3, player2_legs_won: 2 }),
    ];

    const view = buildBracketView(matches, allPlayers, phases);
    expect(view.activePhaseIndex).toBe(0);
    // Grid size must be 8: Quarterfinals (4 matches), Semifinals (2 matches), Final (1 match)
    expect(view.columns.map((c) => c.title.kind)).toEqual(['quarterfinals', 'semifinals', 'final']);
    expect(view.columns[0].matches).toHaveLength(4);
    expect(view.columns[1].matches).toHaveLength(2);
    expect(view.columns[2].matches).toHaveLength(1);

    // With 6 direct qualifiers + 2 wildcards = 8 total advancing, there should be ZERO byes
    const r1Matches = view.columns[0].matches;
    expect(r1Matches.every((m) => m.status === 'pending')).toBe(true);

    // Verify wildcard players (p7 and p3) are seeded in the projected matches
    const slottedPlayerIds = r1Matches.flatMap((m) => [m.player1_id, m.player2_id]);
    expect(slottedPlayerIds).toContain('p7');
    expect(slottedPlayerIds).toContain('p3');
    expect(slottedPlayerIds).toHaveLength(8);
  });

  it('projects bracket with byes when 3 groups x 2 qualifiers has 0 wildcards', () => {
    const allPlayers = Array.from({ length: 12 }, (_, i) => playerRow(`p${i + 1}`));
    const phases = [
      {
        ...createTournamentPhase('groups', 12, 0),
        groupCount: 3,
        qualifiersPerGroup: 2,
        wildcardCount: 0,
      },
      createTournamentPhase('single_elimination', 8, 1),
    ];

    const matches = [
      matchRow({ id: 'g1_1', phase_index: 0, group_number: 1, player1_id: 'p1', player2_id: 'p2', status: 'completed', winner_id: 'p1', player1_legs_won: 3, player2_legs_won: 0 }),
      matchRow({ id: 'g2_1', phase_index: 0, group_number: 2, player1_id: 'p5', player2_id: 'p6', status: 'completed', winner_id: 'p5', player1_legs_won: 3, player2_legs_won: 0 }),
      matchRow({ id: 'g3_1', phase_index: 0, group_number: 3, player1_id: 'p9', player2_id: 'p10', status: 'completed', winner_id: 'p9', player1_legs_won: 3, player2_legs_won: 0 }),
    ];

    const view = buildBracketView(matches, allPlayers, phases);
    // 6 qualifiers -> bracketSize = 8, 3 rounds
    expect(view.columns.map((c) => c.title.kind)).toEqual(['quarterfinals', 'semifinals', 'final']);
    const r1Matches = view.columns[0].matches;
    expect(r1Matches).toHaveLength(4);

    // 6 advancing into size 8 means seeds 7 & 8 are byes (Match 1 [seed 1 vs 8] and Match 3 [seed 2 vs 7])
    const byeMatches = r1Matches.filter((m) => m.status === 'bye');
    expect(byeMatches).toHaveLength(2);
    expect(byeMatches.map((m) => m.match_order)).toEqual([1, 3]);

    // Bye winners should advance into Semifinals
    const r2Matches = view.columns[1].matches;
    expect(r2Matches[0].player1_id).toBe(r1Matches[0].winner_id);
    expect(r2Matches[1].player1_id).toBe(r1Matches[2].winner_id);
  });

  it('projects empty tree with correct grid size knowing wildcard count ahead of time before matches start', () => {
    const allPlayers = Array.from({ length: 12 }, (_, i) => playerRow(`p${i + 1}`));
    const phases = [
      {
        ...createTournamentPhase('groups', 12, 0),
        groupCount: 3,
        qualifiersPerGroup: 2,
        wildcardCount: 2,
      },
      createTournamentPhase('single_elimination', 8, 1),
    ];

    // All matches are pending (hasStarted = false)
    const matches = [
      matchRow({ id: 'g1_1', phase_index: 0, group_number: 1, player1_id: 'p1', player2_id: 'p2', status: 'pending' }),
      matchRow({ id: 'g2_1', phase_index: 0, group_number: 2, player1_id: 'p5', player2_id: 'p6', status: 'pending' }),
      matchRow({ id: 'g3_1', phase_index: 0, group_number: 3, player1_id: 'p9', player2_id: 'p10', status: 'pending' }),
    ];

    const view = buildBracketView(matches, allPlayers, phases);
    // Correct grid size 8 even before any match is played
    expect(view.columns.map((c) => c.title.kind)).toEqual(['quarterfinals', 'semifinals', 'final']);
    expect(view.columns[0].matches).toHaveLength(4);

    // All slots are null (TBD) and all matches are pending
    const r1Matches = view.columns[0].matches;
    expect(r1Matches.every((m) => m.status === 'pending')).toBe(true);
    expect(r1Matches.every((m) => m.player1_id === null && m.player2_id === null)).toBe(true);
  });

  it('projects single phase elimination bracket before start when matches are empty', () => {
    const registeredPlayers = [playerRow('p1'), playerRow('p2')];
    const phases = [createTournamentPhase('single_elimination', 8, 0)];

    const view = buildBracketView([], registeredPlayers, phases, {
      maxPlayers: 8,
      tournamentId: 't1',
    });

    expect(view.columns.map((c) => c.title.kind)).toEqual(['quarterfinals', 'semifinals', 'final']);
    expect(view.columns[0].matches).toHaveLength(4);
    expect(view.columns[1].matches).toHaveLength(2);
    expect(view.columns[2].matches).toHaveLength(1);

    const r1Matches = view.columns[0].matches;
    expect(r1Matches.every((m) => m.status === 'pending')).toBe(true);

    // Seeds in 8-player bracket: Match 1: 1 vs 8, Match 2: 4 vs 5, Match 3: 2 vs 7, Match 4: 3 vs 6
    const m1 = r1Matches[0] as unknown as { player1_id: string | null; player2_id: string | null; seed1: number; seed2: number };
    const m2 = r1Matches[1] as unknown as { player1_id: string | null; player2_id: string | null; seed1: number; seed2: number };
    const m3 = r1Matches[2] as unknown as { player1_id: string | null; player2_id: string | null; seed1: number; seed2: number };
    const m4 = r1Matches[3] as unknown as { player1_id: string | null; player2_id: string | null; seed1: number; seed2: number };

    expect(m1.seed1).toBe(1);
    expect(m1.seed2).toBe(8);
    expect(m1.player1_id).toBe('p1');
    expect(m1.player2_id).toBeNull();

    expect(m2.seed1).toBe(4);
    expect(m2.seed2).toBe(5);
    expect(m2.player1_id).toBeNull();
    expect(m2.player2_id).toBeNull();

    expect(m3.seed1).toBe(2);
    expect(m3.seed2).toBe(7);
    expect(m3.player1_id).toBe('p2');
    expect(m3.player2_id).toBeNull();

    expect(m4.seed1).toBe(3);
    expect(m4.seed2).toBe(6);
    expect(m4.player1_id).toBeNull();
    expect(m4.player2_id).toBeNull();

    // Linkages
    expect(r1Matches[0].next_match_id).toBe(view.columns[1].matches[0].id);
    expect(r1Matches[0].next_match_slot).toBe(1);
    expect(r1Matches[1].next_match_id).toBe(view.columns[1].matches[0].id);
    expect(r1Matches[1].next_match_slot).toBe(2);

    // Later rounds have no players assigned yet
    expect(view.columns[1].matches.every((m) => m.player1_id === null && m.player2_id === null)).toBe(true);
    expect(view.columns[2].matches.every((m) => m.player1_id === null && m.player2_id === null)).toBe(true);
  });

  it('projects single phase bracket with all TBD slots when 0 players have joined yet', () => {
    const phases = [createTournamentPhase('single_elimination', 4, 0)];
    const view = buildBracketView([], [], phases, {
      maxPlayers: 4,
      tournamentId: 't1',
    });

    expect(view.columns.map((c) => c.title.kind)).toEqual(['semifinals', 'final']);
    expect(view.columns[0].matches).toHaveLength(2);
    expect(view.columns[0].matches.every((m) => m.player1_id === null && m.player2_id === null)).toBe(true);
    const m1 = view.columns[0].matches[0] as unknown as { seed1: number; seed2: number };
    expect(m1.seed1).toBe(1);
    expect(m1.seed2).toBe(4);
  });
});

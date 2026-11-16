import { describe, expect, it } from 'vitest';
import { buildBracketView, projectGroupStandingsPreStart } from './bracket-view';
import { createTournamentPhase } from './phases';
import { buildTournamentPhaseMatches } from './phase-engine';
import { matchRow, playerRow } from './test-fixtures';
import type { TournamentRow, MatchRow } from '@/types/rows';

const players = ['a', 'b', 'c', 'd'].map((id) => playerRow(id));

describe('buildBracketView', () => {
  it('handles an empty tournament', () => {
    const view = buildBracketView([], players, []);
    expect(view).toEqual({ activePhaseIndex: 0, standings: [], columns: [], championId: null, thirdPlaceMatch: null });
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

  it('separates 3rd place match from championship columns into thirdPlaceMatch', () => {
    const phases = [{ ...createTournamentPhase('single_elimination', 4, 0), hasThirdPlaceMatch: true }];
    const matches = [
      matchRow({ id: 's1', round: 1, match_order: 1, status: 'completed', winner_id: 'a' }),
      matchRow({ id: 's2', round: 1, match_order: 2, status: 'completed', winner_id: 'c' }),
      matchRow({ id: 'f', round: 2, match_order: 1, status: 'completed', winner_id: 'a' }),
      matchRow({ id: 'third', round: 2, match_order: 2, status: 'completed', winner_id: 'b' }),
    ];
    const view = buildBracketView(matches, players, phases);
    // Columns should only have the Grand Final in round 2
    expect(view.columns[1].matches).toHaveLength(1);
    expect(view.columns[1].matches[0].id).toBe('f');
    // thirdPlaceMatch is separated
    expect(view.thirdPlaceMatch).toBeDefined();
    expect(view.thirdPlaceMatch?.id).toBe('third');
    expect(view.thirdPlaceMatch?.winner_id).toBe('b');
    // Champion is strictly the winner of match_order 1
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
    // Matches with 1 player and 1 empty slot have BYE status and are marked as won
    expect(r1Matches[0].status).toBe('bye');
    expect(r1Matches[0].winner_id).toBe('p1');
    expect(r1Matches[1].status).toBe('pending');
    expect(r1Matches[2].status).toBe('bye');
    expect(r1Matches[2].winner_id).toBe('p2');
    expect(r1Matches[3].status).toBe('pending');

    // Round 2 matches receive advanced BYE winners
    const r2Matches = view.columns[1].matches;
    expect(r2Matches[0].player1_id).toBe('p1');
    expect(r2Matches[1].player1_id).toBe('p2');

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

    // Round 2 has advanced BYE winners; Round 3 (final) remains TBD
    expect(view.columns[1].matches[0].player1_id).toBe('p1');
    expect(view.columns[1].matches[1].player1_id).toBe('p2');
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

  it('projects group standings before tournament starts when matches are empty', () => {
    const registeredPlayers = [
      playerRow('p1', { nickname: 'Alice', seed_number: 1 }),
      playerRow('p2', { nickname: 'Bob', seed_number: 2 }),
      playerRow('p3', { nickname: 'Charlie', seed_number: 3 }),
      playerRow('p4', { nickname: 'Dave', seed_number: 4 }),
    ];
    const phases = [{ ...createTournamentPhase('groups', 4, 0), groupCount: 2, qualifiersPerGroup: 2 }];

    const view = buildBracketView([], registeredPlayers, phases, {
      tournamentId: 't-groups',
    });

    expect(view.standings).toHaveLength(1);
    expect(view.standings[0].isComplete).toBe(false);
    expect(view.standings[0].groups).toHaveLength(2);

    // Group 1 (A): Seeds 1 (Alice) & 4 (Dave) via snake seeding
    const group1 = view.standings[0].groups[0];
    expect(group1.map((s) => s.player.id)).toEqual(['p1', 'p4']);
    expect(group1[0].played).toBe(0);
    expect(group1[0].points).toBe(0);
    expect(group1[0].groupNumber).toBe(1);

    // Group 2 (B): Seeds 2 (Bob) & 3 (Charlie) via snake seeding
    const group2 = view.standings[0].groups[1];
    expect(group2.map((s) => s.player.id)).toEqual(['p2', 'p3']);
    expect(group2[0].played).toBe(0);
    expect(group2[0].points).toBe(0);
    expect(group2[0].groupNumber).toBe(2);
  });

  it('projects group standings and second stage playoffs before tournament starts', () => {
    const registeredPlayers = [
      playerRow('p1', { nickname: 'Alice', seed_number: 1 }),
      playerRow('p2', { nickname: 'Bob', seed_number: 2 }),
      playerRow('p3', { nickname: 'Charlie', seed_number: 3 }),
      playerRow('p4', { nickname: 'Dave', seed_number: 4 }),
    ];
    const phases = [
      { ...createTournamentPhase('groups', 4, 0), groupCount: 2, qualifiersPerGroup: 2 },
      createTournamentPhase('single_elimination', 4, 1),
    ];

    const view = buildBracketView([], registeredPlayers, phases, {
      tournamentId: 't-groups-playoffs',
    });

    // Standings has the 2 projected groups
    expect(view.standings).toHaveLength(1);
    expect(view.standings[0].groups).toHaveLength(2);
    expect(view.standings[0].groups[0].map((s) => s.player.id)).toEqual(['p1', 'p4']);
    expect(view.standings[0].groups[1].map((s) => s.player.id)).toEqual(['p2', 'p3']);

    // Playoff bracket is projected (Semifinals & Final)
    expect(view.columns.map((c) => c.title.kind)).toEqual(['semifinals', 'final']);
    expect(view.columns[0].matches).toHaveLength(2);
    expect(view.columns[1].matches).toHaveLength(1);
    // Since matches haven't started, playoff match slots remain TBD
    expect(view.columns[0].matches.every((m) => m.player1_id === null && m.player2_id === null)).toBe(true);
  });

  it('returns empty group lists when 0 players have joined a group tournament before start', () => {
    const phases = [{ ...createTournamentPhase('groups', 8, 0), groupCount: 2, qualifiersPerGroup: 2 }];

    const view = buildBracketView([], [], phases, {
      tournamentId: 't-empty',
    });

    expect(view.standings).toHaveLength(1);
    expect(view.standings[0].groups).toEqual([[], []]);
    expect(view.columns).toHaveLength(0);
  });

  it('directly projects group standings using snake seeding in projectGroupStandingsPreStart', () => {
    const list = [
      playerRow('p1', { seed_number: 1 }),
      playerRow('p2', { seed_number: 2 }),
      playerRow('p3', { seed_number: 3 }),
      playerRow('p4', { seed_number: 4 }),
    ];
    const groups = projectGroupStandingsPreStart(list, 2);
    expect(groups).toHaveLength(2);
    expect(groups[0].map((g) => g.player.id)).toEqual(['p1', 'p4']);
    expect(groups[1].map((g) => g.player.id)).toEqual(['p2', 'p3']);
  });

  it('builds structured winners, losers, and finals sections for an 8-player traditional double elimination phase', () => {
    const doublePhase = {
      ...createTournamentPhase('double_elimination', 8, 0),
      singleEliminationCutoff: false,
    };
    const players8 = Array.from({ length: 8 }, (_, i) => playerRow(`p${i + 1}`));
    const dummyTournament = {
      id: 'tourn-double',
      game_mode: '501',
      legs_to_win: 3,
      has_group_referees: false,
      boards_count: 4,
    } as unknown as TournamentRow;

    const matches = buildTournamentPhaseMatches(dummyTournament, doublePhase, 0, players8) as unknown as MatchRow[];
    const view = buildBracketView(matches, players8, [doublePhase]);

    expect(view.doubleElimination).toBeDefined();
    expect(view.doubleElimination).toHaveLength(1);

    const de = view.doubleElimination![0];
    expect(de.phaseIndex).toBe(0);

    // Winners Bracket: 3 rounds (WB R1: 4 matches, WB Semis: 2 matches, WB Final: 1 match)
    expect(de.winnersColumns).toHaveLength(3);
    expect(de.winnersColumns.map((c) => c.title.kind)).toEqual(['quarterfinals', 'semifinals', 'winnersFinal']);
    expect(de.winnersColumns[0].matches).toHaveLength(4);
    expect(de.winnersColumns[1].matches).toHaveLength(2);
    expect(de.winnersColumns[2].matches).toHaveLength(1);

    // Losers Bracket: 4 rounds (LB R1: 2 matches, LB R2: 2 matches, LB Semis: 1 match, LB Final: 1 match)
    expect(de.losersColumns).toHaveLength(4);
    expect(de.losersColumns.map((c) => c.title.kind)).toEqual(['round1', 'round', 'semifinals', 'losersFinal']);
    expect(de.losersColumns[0].matches).toHaveLength(2);
    expect(de.losersColumns[1].matches).toHaveLength(2);
    expect(de.losersColumns[2].matches).toHaveLength(1);
    expect(de.losersColumns[3].matches).toHaveLength(1);

    // Finals: Grand Final + Reset Final
    expect(de.finalsColumns).toHaveLength(2);
    expect(de.finalsColumns.map((c) => c.title.kind)).toEqual(['grandFinal', 'resetFinal']);
    expect(de.finalsColumns[0].matches).toHaveLength(1);
    expect(de.finalsColumns[1].matches).toHaveLength(1);
  });

  it('builds structured sections for double elimination with single elimination cutoff (16 players, Top 8)', () => {
    const doublePhase = { ...createTournamentPhase('double_elimination', 16, 0), hasThirdPlaceMatch: false };
    expect(doublePhase.singleEliminationCutoff).toBe(true);

    const players16 = Array.from({ length: 16 }, (_, i) => playerRow(`p${i + 1}`));
    const dummyTournament = {
      id: 'tourn-de-cutoff',
      game_mode: '501',
      legs_to_win: 3,
      has_group_referees: false,
      boards_count: 8,
    } as unknown as TournamentRow;

    const matches = buildTournamentPhaseMatches(dummyTournament, doublePhase, 0, players16) as unknown as MatchRow[];
    expect(matches).toHaveLength(27);

    const view = buildBracketView(matches, players16, [doublePhase]);
    expect(view.doubleElimination).toBeDefined();
    expect(view.doubleElimination).toHaveLength(1);

    const de = view.doubleElimination![0];

    // WB Prelim: 2 rounds (R1: 8 matches, R2: 4 matches -> 4 qualifiers)
    expect(de.winnersColumns).toHaveLength(2);
    expect(de.winnersColumns[0].matches).toHaveLength(8);
    expect(de.winnersColumns[1].matches).toHaveLength(4);

    // LB Prelim: 2 rounds (LB R1: 4 matches, LB R2: 4 matches -> 4 qualifiers)
    expect(de.losersColumns).toHaveLength(2);
    expect(de.losersColumns[0].matches).toHaveLength(4);
    expect(de.losersColumns[1].matches).toHaveLength(4);

    // Knockout Stage: 3 rounds (Quarterfinals: 4 matches, Semifinals: 2 matches, Final: 1 match)
    expect(de.finalsColumns).toHaveLength(3);
    expect(de.finalsColumns.map((c) => c.title.kind)).toEqual(['quarterfinals', 'semifinals', 'final']);
    expect(de.finalsColumns[0].matches).toHaveLength(4);
    expect(de.finalsColumns[1].matches).toHaveLength(2);
    expect(de.finalsColumns[2].matches).toHaveLength(1);
  });

  it('does not declare a tournament winner while a repeat final is in progress', () => {
    const doublePhase = createTournamentPhase('double_elimination', 4, 0);
    const p1 = playerRow('p1');
    const p2 = playerRow('p2');

    // Grand final completed where loser finalist (p2) beats winner finalist (p1)
    const grandFinal = matchRow({
      id: 'gf',
      round: 3,
      status: 'completed',
      winner_id: 'p2',
      player1_id: 'p1',
      player2_id: 'p2',
    });

    // Reset final is scheduled and pending
    const resetFinalPending = matchRow({
      id: 'rf',
      round: 4,
      status: 'pending',
      winner_id: null,
      player1_id: 'p1',
      player2_id: 'p2',
    });

    // 1. While reset final is pending, championId MUST be null!
    const inProgressView = buildBracketView([grandFinal, resetFinalPending], [p1, p2], [doublePhase]);
    expect(inProgressView.championId).toBeNull();

    // 2. Once reset final is completed, winner of reset final is champion
    const resetFinalCompleted = { ...resetFinalPending, status: 'completed' as const, winner_id: 'p2' };
    const completedView = buildBracketView([grandFinal, resetFinalCompleted], [p1, p2], [doublePhase]);
    expect(completedView.championId).toBe('p2');

    // 3. If grand final was won by winner-bracket finalist and reset final is cancelled, grand final winner is champion
    const resetFinalCancelled = { ...resetFinalPending, status: 'cancelled' as const };
    const wbWinnerView = buildBracketView([{ ...grandFinal, winner_id: 'p1' }, resetFinalCancelled], [p1, p2], [doublePhase]);
    expect(wbWinnerView.championId).toBe('p1');
  });
});

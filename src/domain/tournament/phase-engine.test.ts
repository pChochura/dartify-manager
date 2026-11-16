import { describe, expect, it } from 'vitest';
import {
  buildTournamentPhaseMatches,
  getGroupStandings,
  getGroupStandingsForGroup,
  rankGroupPlayers,
  rankWildcardCandidates,
  resolveWildcardPlayerIds,
  type MatchStandingRecord,
} from './phase-engine';
import { createTournamentPhase, type TournamentPhase } from './phases';
import { playerRow } from './test-fixtures';
import type { TournamentRow } from '@/types/rows';

const tournament = { id: 't1', game_mode: '501', legs_to_win: 2 } as TournamentRow;
const players = (n: number) => Array.from({ length: n }, (_, i) => playerRow(`p${i + 1}`, { seed_number: i + 1 }));

describe('getGroupStandingsForGroup', () => {
  it('returns standings for a group after the first group', () => {
    const groupPlayers = players(2);
    const groupMatches = [
      {
        group_number: 2,
        player1_id: 'p1',
        player2_id: 'p2',
        winner_id: 'p1',
        player1_legs_won: 2,
        player2_legs_won: 1,
        status: 'completed',
      },
    ];

    expect(getGroupStandingsForGroup(groupMatches, groupPlayers, 2).map(({ player }) => player.id)).toEqual([
      'p1',
      'p2',
    ]);
  });
});

describe('buildTournamentPhaseMatches', () => {
  it('builds a full single-elimination tree', () => {
    const phase = { ...createTournamentPhase('single_elimination', 8, 0), hasThirdPlaceMatch: false };
    const matches = buildTournamentPhaseMatches(tournament, phase, 0, players(8));
    expect(matches).toHaveLength(7);
    expect(matches.filter((m) => m.round === 1)).toHaveLength(4);
    expect(matches.filter((m) => !m.next_match_id)).toHaveLength(1);
    expect(matches.every((m) => m.tournament_id === 't1' && m.phase_index === 0)).toBe(true);
    expect(matches.every((m) => m.game_mode === '501' && m.legs_to_win === 2)).toBe(true);
  });

  it('builds a single-elimination tree with 3rd place playoff match when hasThirdPlaceMatch is true', () => {
    const phase = { ...createTournamentPhase('single_elimination', 8, 0), hasThirdPlaceMatch: true };
    const matches = buildTournamentPhaseMatches(tournament, phase, 0, players(8));
    // 8 players => 4 QF + 2 SF + 1 Final + 1 3rd place match = 8 matches
    expect(matches).toHaveLength(8);
    const finalRoundMatches = matches.filter((m) => m.round === 3);
    expect(finalRoundMatches).toHaveLength(2);

    const championshipFinal = finalRoundMatches.find((m) => m.match_order === 1);
    const thirdPlaceMatch = finalRoundMatches.find((m) => m.match_order === 2);
    expect(championshipFinal).toBeDefined();
    expect(thirdPlaceMatch).toBeDefined();
    expect(championshipFinal?.next_match_id).toBeNull();
    expect(thirdPlaceMatch?.next_match_id).toBeNull();

    // Verify semifinals route losers to 3rd place match
    const semis = matches.filter((m) => m.round === 2);
    expect(semis).toHaveLength(2);
    expect(semis[0].next_loser_match_id).toBe(thirdPlaceMatch?.id);
    expect(semis[0].next_loser_match_slot).toBe(1);
    expect(semis[1].next_loser_match_id).toBe(thirdPlaceMatch?.id);
    expect(semis[1].next_loser_match_slot).toBe(2);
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

  it('guarantees every Round 1 pending match has two opponents (no missing opponent)', () => {
    for (const count of [2, 3, 4, 5, 6, 7, 8, 9, 12, 16]) {
      const phase = createTournamentPhase('single_elimination', count, 0);
      const matches = buildTournamentPhaseMatches(tournament, phase, 0, players(count));
      const r1 = matches.filter((m) => m.round === 1);
      for (const m of r1) {
        if (m.status === 'pending') {
          expect(m.player1_id).toBeTruthy();
          expect(m.player2_id).toBeTruthy();
        } else if (m.status === 'bye') {
          const assignedCount = Number(Boolean(m.player1_id)) + Number(Boolean(m.player2_id));
          expect(assignedCount).toBe(1);
          expect(m.winner_id).toBeTruthy();
        }
      }
    }
  });

  it('correctly seeds doubles tournament teams into bracket matches', () => {
    const doublesTournament = { ...tournament, team_format: 'doubles' } as TournamentRow;
    const doublesTeams = [
      playerRow('t1', { team_name: 'Team Alpha', team_player1_name: 'Alice', team_player2_name: 'Bob', seed_number: 1 }),
      playerRow('t2', { team_name: 'Team Beta', team_player1_name: 'Charlie', team_player2_name: 'Dave', seed_number: 2 }),
      playerRow('t3', { team_name: 'Team Gamma', team_player1_name: 'Eve', team_player2_name: 'Frank', seed_number: 3 }),
    ];
    const phase = createTournamentPhase('single_elimination', 3, 0);
    const matches = buildTournamentPhaseMatches(doublesTournament, phase, 0, doublesTeams);
    const r1 = matches.filter((m) => m.round === 1);
    expect(r1).toHaveLength(2);

    const byeMatch = r1.find((m) => m.status === 'bye');
    const contestedMatch = r1.find((m) => m.status === 'pending');

    expect(byeMatch).toBeDefined();
    expect(byeMatch?.winner_id).toBe('t1');

    expect(contestedMatch).toBeDefined();
    expect(contestedMatch?.player1_id).toBe('t2');
    expect(contestedMatch?.player2_id).toBe('t3');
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

  it('builds double elimination with single elimination cutoff (Top 8 for 16 players)', () => {
    const phase = { ...createTournamentPhase('double_elimination', 16, 0), hasThirdPlaceMatch: false };
    expect(phase.singleEliminationCutoff).toBe(true);

    const matches = buildTournamentPhaseMatches(tournament, phase, 0, players(16));
    // 16 players: WB R1 (8), WB R2 (4), LB R1 (4), LB R2 (4), QF (4), SF (2), Final (1) = 27 matches
    expect(matches).toHaveLength(27);

    // Terminal match has next_match_id = null and next_loser_match_id = null
    const finalMatch = matches.find((m) => m.next_match_id === null);
    expect(finalMatch).toBeDefined();
    expect(finalMatch?.next_loser_match_id).toBeNull();

    // Knockout rounds: QF (4), SF (2), Final (1). All have next_loser_match_id === null
    const knockoutMatches = matches.filter((m) => m.round >= 3);
    expect(knockoutMatches).toHaveLength(7);
    expect(knockoutMatches.every((m) => m.next_loser_match_id === null)).toBe(true);

    // WB prelim matches: round 1 (8 matches) and round 2 (4 matches) all have next_loser_match_id !== null
    const wbMatches = matches.filter((m) => m.round <= 2 && m.next_loser_match_id !== null);
    expect(wbMatches).toHaveLength(12);
  });

  it('builds traditional full double elimination when singleEliminationCutoff is false', () => {
    const phase = {
      ...createTournamentPhase('double_elimination', 16, 0),
      singleEliminationCutoff: false,
    };
    const matches = buildTournamentPhaseMatches(tournament, phase, 0, players(16));
    // Full double elimination: 15 WB + 14 LB + Grand Final + Reset Final = 31 matches
    expect(matches).toHaveLength(31);

    const grandFinal = matches.find(
      (m) => Boolean(m.next_match_id && m.next_match_id === m.next_loser_match_id)
    );
    expect(grandFinal).toBeDefined();

    const resetFinal = matches.find((m) => m.id === grandFinal?.next_match_id);
    expect(resetFinal).toBeDefined();
    expect(resetFinal?.status).toBe('cancelled');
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

  it('assigns referees to Round 1 after groups using eliminated group players', () => {
    // 4 qualifiers in semi-finals (phaseIndex 1)
    const phase = createTournamentPhase('single_elimination', 4, 1);
    const qualifiers = [
      playerRow('q_a1', { seed_number: 1 }),
      playerRow('q_a2', { seed_number: 2 }),
      playerRow('q_b1', { seed_number: 3 }),
      playerRow('q_b2', { seed_number: 4 }),
    ];
    const playerGroupMap = new Map([
      ['q_a1', 1],
      ['q_a2', 1],
      ['q_b1', 2],
      ['q_b2', 2],
    ]);
    const eliminatedByGroup = new Map([
      [1, [playerRow('elim_a1'), playerRow('elim_a2')]],
      [2, [playerRow('elim_b1')]],
    ]);

    const matches = buildTournamentPhaseMatches(
      { ...tournament, has_group_referees: true } as TournamentRow,
      phase,
      1,
      qualifiers,
      undefined,
      { playerGroupMap, eliminatedByGroup }
    );

    const r1 = matches.filter((m) => m.round === 1);
    expect(r1).toHaveLength(2);
    // Both round 1 matches should have a referee assigned from the eliminated players
    const allElimIds = new Set(['elim_a1', 'elim_a2', 'elim_b1']);
    expect(r1.every((m) => m.referee_id && allElimIds.has(m.referee_id))).toBe(true);
  });

  it('assigns bye players as referees for direct elimination Round 1 when byes exist', () => {
    // 6 players in an 8-bracket => 2 byes (seed 1 and seed 2 get byes)
    const phase = createTournamentPhase('single_elimination', 6, 0);
    const matches = buildTournamentPhaseMatches(
      { ...tournament, has_group_referees: true } as TournamentRow,
      phase,
      0,
      players(6)
    );

    const r1Contested = matches.filter((m) => m.round === 1 && m.status !== 'bye');
    expect(r1Contested).toHaveLength(2);
    // Bye winners are p1 and p2; they should be assigned as referees to the 2 contested matches
    const refs = r1Contested.map((m) => m.referee_id);
    expect(refs).toContain('p1');
    expect(refs).toContain('p2');
  });

  it('assigns later wave players as referees for direct elimination Round 1 when boards are limited', () => {
    // 8 players, 4 matches, but only 2 boards => 2 waves in Round 1
    const phase = createTournamentPhase('single_elimination', 8, 0);
    const matches = buildTournamentPhaseMatches(
      { ...tournament, has_group_referees: true, boards_count: 2 } as TournamentRow,
      phase,
      0,
      players(8)
    );

    const r1 = matches.filter((m) => m.round === 1);
    expect(r1).toHaveLength(4);
    // Wave 1 matches (first 2) have referees assigned from wave 2 players
    expect(r1[0].referee_id).toBeDefined();
    expect(r1[1].referee_id).toBeDefined();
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

describe('rankWildcardCandidates and wildcards integration', () => {
  it('correctly extracts and ranks 3rd-place candidates across 3 groups', () => {
    // 3 groups of 4 players (12 players total, p1..p12)
    // Group 1: p1 (1st), p2 (2nd), p3 (3rd), p4 (4th)
    // Group 2: p5 (1st), p6 (2nd), p7 (3rd), p8 (4th)
    // Group 3: p9 (1st), p10 (2nd), p11 (3rd), p12 (4th)
    const pl = players(12);

    // Group 1 matches
    const g1 = [
      { group_number: 1, player1_id: 'p1', player2_id: 'p2', winner_id: 'p1', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      { group_number: 1, player1_id: 'p1', player2_id: 'p3', winner_id: 'p1', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      { group_number: 1, player1_id: 'p1', player2_id: 'p4', winner_id: 'p1', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      { group_number: 1, player1_id: 'p2', player2_id: 'p3', winner_id: 'p2', player1_legs_won: 2, player2_legs_won: 1, status: 'completed' },
      { group_number: 1, player1_id: 'p2', player2_id: 'p4', winner_id: 'p2', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      // p3 wins against p4 (2:0) -> 1 win, 3 legs for, 4 legs against (diff -1)
      { group_number: 1, player1_id: 'p3', player2_id: 'p4', winner_id: 'p3', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
    ];

    // Group 2 matches
    const g2 = [
      { group_number: 2, player1_id: 'p5', player2_id: 'p6', winner_id: 'p5', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      { group_number: 2, player1_id: 'p5', player2_id: 'p7', winner_id: 'p5', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      { group_number: 2, player1_id: 'p5', player2_id: 'p8', winner_id: 'p5', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      { group_number: 2, player1_id: 'p6', player2_id: 'p7', winner_id: 'p6', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      { group_number: 2, player1_id: 'p6', player2_id: 'p8', winner_id: 'p6', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      // p7 wins against p8 (2:1) -> 1 win, 2 legs for, 5 legs against (diff -3)
      { group_number: 2, player1_id: 'p7', player2_id: 'p8', winner_id: 'p7', player1_legs_won: 2, player2_legs_won: 1, status: 'completed' },
    ];

    // Group 3 matches
    const g3 = [
      { group_number: 3, player1_id: 'p9', player2_id: 'p10', winner_id: 'p9', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      { group_number: 3, player1_id: 'p9', player2_id: 'p11', winner_id: 'p9', player1_legs_won: 2, player2_legs_won: 1, status: 'completed' },
      { group_number: 3, player1_id: 'p9', player2_id: 'p12', winner_id: 'p9', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      { group_number: 3, player1_id: 'p10', player2_id: 'p11', winner_id: 'p10', player1_legs_won: 2, player2_legs_won: 1, status: 'completed' },
      { group_number: 3, player1_id: 'p10', player2_id: 'p12', winner_id: 'p10', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      // p11 wins against p12 (2:0) -> 1 win, 4 legs for, 4 legs against (diff 0)
      { group_number: 3, player1_id: 'p11', player2_id: 'p12', winner_id: 'p11', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
    ];

    const allMatches = [...g1, ...g2, ...g3];
    const standings = getGroupStandings(allMatches, pl, 3);

    // Rank 3rd-places across groups:
    // p11: 1 win, diff 0 (legs 4:4) -> ranks 1st among 3rds
    // p3: 1 win, diff -1 (legs 3:4) -> ranks 2nd among 3rds
    // p7: 1 win, diff -3 (legs 2:5) -> ranks 3rd among 3rds
    const candidates = rankWildcardCandidates(standings, 2);
    expect(candidates[0].player.id).toBe('p11');
    expect(candidates[1].player.id).toBe('p3');
    expect(candidates[2].player.id).toBe('p7');

    // 4th place candidates rank after all 3rd place candidates:
    expect(candidates[3].groupRank).toBe(4);
    expect(candidates[4].groupRank).toBe(4);
    expect(candidates[5].groupRank).toBe(4);

    // resolveWildcardPlayerIds with wildcardCount = 2 returns p11 and p3
    const wildcardIds = resolveWildcardPlayerIds(standings, 2, false, 2);
    expect(wildcardIds.has('p11')).toBe(true);
    expect(wildcardIds.has('p3')).toBe(true);
    expect(wildcardIds.has('p7')).toBe(false);

    // rankGroupPlayers with 2 wildcards returns 6 direct + 2 wildcards = 8 players total
    const qualifiers = rankGroupPlayers(allMatches, pl, 3, 2, false, 2);
    expect(qualifiers).toHaveLength(8);
    expect(qualifiers.map((p) => p.id)).toEqual([
      'p1', 'p2', // Group 1 direct
      'p5', 'p6', // Group 2 direct
      'p9', 'p10', // Group 3 direct
      'p11', 'p3', // 2 Wildcards
    ]);
  });

  it('detects statistical ties between candidates', () => {
    const pl = players(4);
    // Two groups where 2nd place players have exact identical stats
    const standings = [
      [
        { groupNumber: 1, player: pl[0], played: 1, wins: 1, legsFor: 2, legsAgainst: 0 },
        { groupNumber: 1, player: pl[1], played: 1, wins: 0, legsFor: 0, legsAgainst: 2 },
      ],
      [
        { groupNumber: 2, player: pl[2], played: 1, wins: 1, legsFor: 2, legsAgainst: 0 },
        { groupNumber: 2, player: pl[3], played: 1, wins: 0, legsFor: 0, legsAgainst: 2 },
      ],
    ];

    const candidates = rankWildcardCandidates(standings, 1);
    expect(candidates).toHaveLength(2);
    expect(candidates[0].isTiedWithNext).toBe(true);
  });

  it('ranks candidate with better stats higher even if group finish position was lower', () => {
    const pl = players(4);
    // Group 1: candidate at rank 3 has 1 win and leg diff -3
    // Group 2: candidate at rank 4 has 1 win and leg diff -1 (BETTER stats than rank 3 in group 1)
    const standings = [
      [
        { groupNumber: 1, player: pl[0], played: 3, wins: 3, legsFor: 6, legsAgainst: 0 },
        { groupNumber: 1, player: pl[1], played: 3, wins: 2, legsFor: 4, legsAgainst: 2 },
        { groupNumber: 1, player: pl[2], played: 3, wins: 1, legsFor: 2, legsAgainst: 5 }, // rank 3, -3 diff
      ],
      [
        { groupNumber: 2, player: pl[0], played: 3, wins: 3, legsFor: 6, legsAgainst: 0 },
        { groupNumber: 2, player: pl[1], played: 3, wins: 2, legsFor: 5, legsAgainst: 3 },
        { groupNumber: 2, player: pl[2], played: 3, wins: 2, legsFor: 4, legsAgainst: 4 },
        { groupNumber: 2, player: pl[3], played: 3, wins: 1, legsFor: 4, legsAgainst: 5 }, // rank 4, -1 diff
      ],
    ];

    // Qualifiers = 2 per group.
    // Group 1 non-qualifier: pl[2] (groupRank 3, diff -3)
    // Group 2 non-qualifiers: pl[2] (groupRank 3, 2 wins, diff 0) and pl[3] (groupRank 4, 1 win, diff -1)
    const candidates = rankWildcardCandidates(standings, 2);
    // Top candidate is Group 2 pl[2] (2 wins)
    expect(candidates[0].player.id).toBe('p3');
    expect(candidates[0].wins).toBe(2);

    // 2nd candidate should be Group 2 pl[3] (diff -1), outranking Group 1 pl[2] (diff -3), even though pl[3] was rank #4 and pl[2] was rank #3!
    expect(candidates[1].player.id).toBe('p4');
    expect(candidates[1].legDifference).toBe(-1);
    expect(candidates[2].player.id).toBe('p3');
    expect(candidates[2].legDifference).toBe(-3);
  });

  it('breaks tie in getGroupStandings using head-to-head match (winner higher)', () => {
    const pl = players(3);
    // p2 has seed 2, p3 has seed 3.
    // p1 wins all matches.
    // p2 and p3 both win 1 match (against each other / others) and have identical leg diff.
    // But p3 beat p2 head-to-head!
    const matches = [
      { group_number: 1, player1_id: 'p1', player2_id: 'p2', winner_id: 'p1', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      { group_number: 1, player1_id: 'p1', player2_id: 'p3', winner_id: 'p1', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      // Direct match between p2 and p3: p3 wins 2-1 against p2!
      { group_number: 1, player1_id: 'p2', player2_id: 'p3', winner_id: 'p3', player1_legs_won: 1, player2_legs_won: 2, status: 'completed' },
    ];

    const standings = getGroupStandings(matches, pl, 1)[0];
    // p1 is 1st (2 wins)
    expect(standings[0].player.id).toBe('p1');
    // p3 beat p2 head-to-head, so p3 MUST be 2nd, even though p2 has lower seed number (seed 2 vs seed 3)!
    expect(standings[1].player.id).toBe('p3');
    expect(standings[2].player.id).toBe('p2');
  });

  it('treats walkovers as official shutout wins in group standings and leg differential', () => {
    const pl = players(3);
    const matches = [
      // p1 wins by walkover against p2 (best of 5 -> first to 3 legs)
      {
        group_number: 1,
        player1_id: 'p1',
        player2_id: 'p2',
        winner_id: 'p1',
        player1_legs_won: 0,
        player2_legs_won: 0,
        status: 'walkover' as const,
        legs_to_win: 3,
      },
      // p3 wins normally against p2
      {
        group_number: 1,
        player1_id: 'p3',
        player2_id: 'p2',
        winner_id: 'p3',
        player1_legs_won: 3,
        player2_legs_won: 1,
        status: 'completed' as const,
        legs_to_win: 3,
      },
      // p1 plays p3: p1 wins 3-2
      {
        group_number: 1,
        player1_id: 'p1',
        player2_id: 'p3',
        winner_id: 'p1',
        player1_legs_won: 3,
        player2_legs_won: 2,
        status: 'completed' as const,
        legs_to_win: 3,
      },
    ];

    const [group1] = getGroupStandings(matches, pl, 1);
    expect(group1).toHaveLength(3);

    // p1: 2 wins (1 by walkover: 3:0, 1 normal: 3:2 -> total legsFor: 6, legsAgainst: 2, legDiff: +4)
    const p1Standing = group1.find((s) => s.player.id === 'p1')!;
    expect(p1Standing.wins).toBe(2);
    expect(p1Standing.points).toBe(2);
    expect(p1Standing.legsFor).toBe(6);
    expect(p1Standing.legsAgainst).toBe(2);

    // p2: 0 wins (0-3 walkover against p1, 1-3 against p3 -> total legsFor: 1, legsAgainst: 6, legDiff: -5)
    const p2Standing = group1.find((s) => s.player.id === 'p2')!;
    expect(p2Standing.wins).toBe(0);
    expect(p2Standing.legsFor).toBe(1);
    expect(p2Standing.legsAgainst).toBe(6);

    // p3: 1 win (3-1 against p2, 2-3 against p1 -> total legsFor: 5, legsAgainst: 4, legDiff: +1)
    const p3Standing = group1.find((s) => s.player.id === 'p3')!;
    expect(p3Standing.wins).toBe(1);
    expect(p3Standing.legsFor).toBe(5);
    expect(p3Standing.legsAgainst).toBe(4);
  });

  it('breaks tie in getGroupStandings using tiebreaker match without corrupting regular stats', () => {
    const pl = players(3);
    const matches: MatchStandingRecord[] = [
      // p1 beats p2 (2-0), p2 beats p3 (2-0), p3 beats p1 (2-0): 3-way tie
      { group_number: 1, player1_id: 'p1', player2_id: 'p2', winner_id: 'p1', player1_legs_won: 2, player2_legs_won: 0, status: 'completed', legs_to_win: 2 },
      { group_number: 1, player1_id: 'p2', player2_id: 'p3', winner_id: 'p2', player1_legs_won: 2, player2_legs_won: 0, status: 'completed', legs_to_win: 2 },
      { group_number: 1, player1_id: 'p3', player2_id: 'p1', winner_id: 'p3', player1_legs_won: 2, player2_legs_won: 0, status: 'completed', legs_to_win: 2 },
      // Shootout tiebreaker between p1 and p2: p2 wins shootout
      {
        group_number: 1,
        player1_id: 'p1',
        player2_id: 'p2',
        winner_id: 'p2',
        player1_legs_won: 0,
        player2_legs_won: 0,
        status: 'completed',
        legs_to_win: 1,
      },
    ];

    const [group1] = getGroupStandings(matches, pl, 1);
    const p1Index = group1.findIndex((s) => s.player.id === 'p1');
    const p2Index = group1.findIndex((s) => s.player.id === 'p2');
    expect(p2Index).toBeLessThan(p1Index);
    expect(group1.find((s) => s.player.id === 'p1')!.played).toBe(2);
    expect(group1.find((s) => s.player.id === 'p2')!.played).toBe(2);
  });

  it('breaks tie in rankWildcardCandidates using head-to-head match and does not flag as unresolved tie', () => {
    const pl = players(4);
    // Two candidates in the same group tied on stats, but p4 beat p3 head-to-head
    const standings = [
      [
        { groupNumber: 1, player: pl[0], played: 3, wins: 3, legsFor: 6, legsAgainst: 0 },
        { groupNumber: 1, player: pl[1], played: 3, wins: 2, legsFor: 4, legsAgainst: 2 },
        { groupNumber: 1, player: pl[2], played: 3, wins: 1, legsFor: 3, legsAgainst: 4 }, // p3: 1 win, diff -1, legs 3:4
        { groupNumber: 1, player: pl[3], played: 3, wins: 1, legsFor: 3, legsAgainst: 4 }, // p4: 1 win, diff -1, legs 3:4
      ],
    ];

    const matches = [
      { group_number: 1, player1_id: 'p3', player2_id: 'p4', winner_id: 'p4', player1_legs_won: 1, player2_legs_won: 2, status: 'completed' },
    ];

    // Qualifiers = 2. Non-qualifiers: p3 and p4.
    const candidates = rankWildcardCandidates(standings, 2, false, matches);
    expect(candidates).toHaveLength(2);
    // p4 won the direct match against p3, so p4 ranks higher!
    expect(candidates[0].player.id).toBe('p4');
    expect(candidates[1].player.id).toBe('p3');
    // Head-to-head resolved the tie, so isTiedWithNext is false!
    expect(candidates[0].isTiedWithNext).toBeFalsy();
  });

  it('promotes head-to-head winner into knockout qualifiers via rankGroupPlayers when wildcard is contested', () => {
    // 2 groups of 4 players (8 players, p1..p8)
    // qualifiersPerGroup = 1 (2 direct qualifiers: group winners)
    // wildcardCount = 1 (1 wildcard for top runner-up)
    // Total advancing: 3 players (2 direct + 1 wildcard)
    const pl = players(8);

    // Let's test tied contenders across groups:
    const matches = [
      // Group 1: p1 wins group (2-0)
      { group_number: 1, player1_id: 'p1', player2_id: 'p2', winner_id: 'p1', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      { group_number: 1, player1_id: 'p1', player2_id: 'p3', winner_id: 'p1', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
      // In Group 1, p3 beats p2 (2-1). They both have 1 win and identical stats:
      // p2 beat dummy match:
      { group_number: 1, player1_id: 'p2', player2_id: 'p3', winner_id: 'p3', player1_legs_won: 1, player2_legs_won: 2, status: 'completed' },
      // Group 2: p5 wins group (2-0)
      { group_number: 2, player1_id: 'p5', player2_id: 'p6', winner_id: 'p5', player1_legs_won: 2, player2_legs_won: 0, status: 'completed' },
    ];

    // p3 beat p2 head-to-head in Group 1
    const qualifiers = rankGroupPlayers(matches, pl.slice(0, 6), 2, 1, false, 1);
    // 2 direct qualifiers: p1 (G1 winner), p5 (G2 winner)
    // 1 wildcard: p3 (outranked p2 via head-to-head!)
    expect(qualifiers.map((p) => p.id)).toEqual(['p1', 'p5', 'p3']);
  });

  it('prevents players from the same group from playing each other in knockout round 1 when a wildcard is present', () => {
    // 2 groups: Group 1 (p1, p2, p3) and Group 2 (p4, p5, p6)
    // Direct qualifiers: p1 (G1 #1), p2 (G1 #2), p4 (G2 #1), p5 (G2 #2)
    // Wildcards: p3 (G1 #3), p6 (G2 #3)
    const pl = players(8);
    const playerGroupMap = new Map<string, number>([
      ['p1', 1],
      ['p2', 1],
      ['p3', 1],
      ['p4', 2],
      ['p5', 2],
      ['p6', 2],
    ]);

    const tournament = { id: 't1', name: 'T', boards_count: 4, game_mode: '501', legs_to_win: 3 } as unknown as TournamentRow;
    const knockoutPhase = {
      format: 'single_elimination',
      legsToWin: 3,
      gameMode: '501',
      hasThirdPlaceMatch: false,
    } as unknown as TournamentPhase;

    // Seed order for 8 players: [1, 8, 4, 5, 2, 7, 3, 6]
    // If ordered: [p1 (G1), p2 (G1), p4 (G2), p5 (G2), p3 (G1-wildcard), p6 (G2-wildcard)]
    // Seed 1: p1 (G1)
    // Seed 2: p2 (G1)
    // Seed 3: p4 (G2)
    // Seed 4: p5 (G2)
    // Seed 5: p3 (G1)
    // Seed 6: p6 (G2)
    // Seed 3 (p4, G2) vs Seed 6 (p6, G2) would be a SAME GROUP clash without separation!
    const matches = buildTournamentPhaseMatches(
      tournament,
      knockoutPhase,
      1,
      [pl[0], pl[1], pl[3], pl[4], pl[2], pl[5]],
      undefined,
      { playerGroupMap }
    );

    const round1 = matches.filter((m) => m.round === 1);
    expect(round1.length).toBe(4);

    for (const m of round1) {
      if (m.player1_id && m.player2_id) {
        const g1 = playerGroupMap.get(m.player1_id);
        const g2 = playerGroupMap.get(m.player2_id);
        expect(g1).not.toBe(g2);
      }
    }
  });
});

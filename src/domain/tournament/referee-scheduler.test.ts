import { describe, expect, it } from 'vitest';
import {
  assignGroupReferees,
  partitionGroupStandings,
  assignKnockoutRound1RefereesFromGroups,
  assignKnockoutRound1RefereesDirect,
  type RefereeCandidate,
  type MatchRefereeTarget,
} from './referee-scheduler';

describe('assignGroupReferees', () => {
  it('returns null referee when group has fewer than 3 players', () => {
    const players: RefereeCandidate[] = [
      { id: 'p1', seed_number: 1 },
      { id: 'p2', seed_number: 2 },
    ];
    const matches: MatchRefereeTarget[] = [
      { id: 'm1', round: 1, player1_id: 'p1', player2_id: 'p2' },
    ];

    const result = assignGroupReferees(players, matches);
    expect(result).toHaveLength(1);
    expect(result[0].referee_id).toBeNull();
  });

  it('assigns the bye player as referee in a 3-player round-robin', () => {
    const players: RefereeCandidate[] = [
      { id: 'p1', seed_number: 1 },
      { id: 'p2', seed_number: 2 },
      { id: 'p3', seed_number: 3 },
    ];
    // In 3 players:
    // Round 1: p1 vs p2 (p3 has bye)
    // Round 2: p1 vs p3 (p2 has bye)
    // Round 3: p2 vs p3 (p1 has bye)
    const matches: MatchRefereeTarget[] = [
      { id: 'm1', round: 1, player1_id: 'p1', player2_id: 'p2' },
      { id: 'm2', round: 2, player1_id: 'p1', player2_id: 'p3' },
      { id: 'm3', round: 3, player1_id: 'p2', player2_id: 'p3' },
    ];

    const result = assignGroupReferees(players, matches);
    expect(result[0].referee_id).toBe('p3');
    expect(result[1].referee_id).toBe('p2');
    expect(result[2].referee_id).toBe('p1');

    // All players referee exactly once
    const counts = result.map((m) => m.referee_id);
    expect(counts).toContain('p1');
    expect(counts).toContain('p2');
    expect(counts).toContain('p3');
  });

  it('assigns non-playing members fairly in a 4-player group', () => {
    const players: RefereeCandidate[] = [
      { id: 'p1', seed_number: 1 },
      { id: 'p2', seed_number: 2 },
      { id: 'p3', seed_number: 3 },
      { id: 'p4', seed_number: 4 },
    ];
    const matches: MatchRefereeTarget[] = [
      { id: 'm1', round: 1, player1_id: 'p1', player2_id: 'p4' },
      { id: 'm2', round: 1, player1_id: 'p2', player2_id: 'p3' },
      { id: 'm3', round: 2, player1_id: 'p1', player2_id: 'p3' },
      { id: 'm4', round: 2, player1_id: 'p4', player2_id: 'p2' },
      { id: 'm5', round: 3, player1_id: 'p1', player2_id: 'p2' },
      { id: 'm6', round: 3, player1_id: 'p3', player2_id: 'p4' },
    ];

    const result = assignGroupReferees(players, matches);

    // Ensure every match has a referee who is NOT playing in that match
    for (const match of result) {
      expect(match.referee_id).toBeTruthy();
      expect(match.referee_id).not.toBe(match.player1_id);
      expect(match.referee_id).not.toBe(match.player2_id);
    }

    // Check duty distribution across the 4 players (total 6 matches => duties should be 1 or 2 each)
    const dutyMap = new Map<string, number>();
    for (const match of result) {
      const ref = match.referee_id!;
      dutyMap.set(ref, (dutyMap.get(ref) ?? 0) + 1);
    }

    for (const player of players) {
      const count = dutyMap.get(player.id) ?? 0;
      expect(count).toBeGreaterThanOrEqual(1);
      expect(count).toBeLessThanOrEqual(2);
    }
  });

  it('assigns bye player priority in a 5-player group with multiple rounds', () => {
    const players: RefereeCandidate[] = [
      { id: 'p1', seed_number: 1 },
      { id: 'p2', seed_number: 2 },
      { id: 'p3', seed_number: 3 },
      { id: 'p4', seed_number: 4 },
      { id: 'p5', seed_number: 5 },
    ];
    // Round 1: p5 has bye, p1 vs p2 and p3 vs p4
    const matches: MatchRefereeTarget[] = [
      { id: 'm1', round: 1, player1_id: 'p1', player2_id: 'p2' },
      { id: 'm2', round: 1, player1_id: 'p3', player2_id: 'p4' },
    ];

    const result = assignGroupReferees(players, matches);
    const assignedRefs = result.map((m) => m.referee_id);
    // p5 was bye, so p5 should definitely be one of the referees
    expect(assignedRefs).toContain('p5');
  });
});

describe('partitionGroupStandings', () => {
  it('correctly partitions qualifiers and eliminated players', () => {
    const standings = [
      [
        { groupNumber: 1, player: { id: 'g1_p1', seed_number: 1 } },
        { groupNumber: 1, player: { id: 'g1_p2', seed_number: 2 } },
        { groupNumber: 1, player: { id: 'g1_p3', seed_number: 3 } },
        { groupNumber: 1, player: { id: 'g1_p4', seed_number: 4 } },
      ],
      [
        { groupNumber: 2, player: { id: 'g2_p1', seed_number: 1 } },
        { groupNumber: 2, player: { id: 'g2_p2', seed_number: 2 } },
        { groupNumber: 2, player: { id: 'g2_p3', seed_number: 3 } },
      ],
    ];

    const { playerGroupMap, eliminatedByGroup, qualifiers } = partitionGroupStandings(standings, 2);

    expect(qualifiers.map((p) => p.id)).toEqual(['g1_p1', 'g1_p2', 'g2_p1', 'g2_p2']);
    expect(playerGroupMap.get('g1_p3')).toBe(1);
    expect(playerGroupMap.get('g2_p3')).toBe(2);
    expect(eliminatedByGroup.get(1)?.map((p) => p.id)).toEqual(['g1_p3', 'g1_p4']);
    expect(eliminatedByGroup.get(2)?.map((p) => p.id)).toEqual(['g2_p3']);
  });
});

describe('assignKnockoutRound1RefereesFromGroups', () => {
  it('assigns eliminated players from the match players groups based on randomFn', () => {
    const playerGroupMap = new Map<string, number>([
      ['p_a1', 1],
      ['p_b2', 2],
    ]);
    const eliminatedByGroup = new Map<number, RefereeCandidate[]>([
      [1, [{ id: 'p_a3', seed_number: 3 }, { id: 'p_a4', seed_number: 4 }]],
      [2, [{ id: 'p_b3', seed_number: 3 }]],
    ]);

    const matches: MatchRefereeTarget[] = [
      { id: 'm1', round: 1, player1_id: 'p_a1', player2_id: 'p_b2' },
    ];

    // When randomFn returns 0.2 (< 0.5), it chooses group 1
    const resultG1 = assignKnockoutRound1RefereesFromGroups(matches, playerGroupMap, eliminatedByGroup, {
      randomFn: () => 0.2,
    });
    // Group 1 has p_a3 (3rd place) and p_a4 (4th place). Should pick p_a3 (higher rank in group)
    expect(resultG1[0].referee_id).toBe('p_a3');

    // When randomFn returns 0.8 (>= 0.5), it chooses group 2
    const resultG2 = assignKnockoutRound1RefereesFromGroups(matches, playerGroupMap, eliminatedByGroup, {
      randomFn: () => 0.8,
    });
    expect(resultG2[0].referee_id).toBe('p_b3');
  });

  it('balances duty counts across multiple matches', () => {
    const playerGroupMap = new Map<string, number>([
      ['p1', 1],
      ['p2', 1],
      ['p3', 1],
      ['p4', 1],
    ]);
    // Group 1 has two eliminated players: elim1 and elim2
    const eliminatedByGroup = new Map<number, RefereeCandidate[]>([
      [1, [{ id: 'elim1', seed_number: 3 }, { id: 'elim2', seed_number: 4 }]],
    ]);

    const matches: MatchRefereeTarget[] = [
      { id: 'm1', round: 1, player1_id: 'p1', player2_id: 'p2' },
      { id: 'm2', round: 1, player1_id: 'p3', player2_id: 'p4' },
    ];

    const result = assignKnockoutRound1RefereesFromGroups(matches, playerGroupMap, eliminatedByGroup);
    expect(result[0].referee_id).toBe('elim1');
    expect(result[1].referee_id).toBe('elim2');
  });

  it('leaves referee_id null when hasReferees is false', () => {
    const playerGroupMap = new Map([['p1', 1], ['p2', 2]]);
    const eliminatedByGroup = new Map([[1, [{ id: 'elim1' }]]]);
    const matches: MatchRefereeTarget[] = [{ id: 'm1', round: 1, player1_id: 'p1', player2_id: 'p2' }];

    const result = assignKnockoutRound1RefereesFromGroups(matches, playerGroupMap, eliminatedByGroup, {
      hasReferees: false,
    });
    expect(result[0].referee_id).toBeNull();
  });

  it('never assigns a player who is competing in Round 1 (e.g. wildcard qualifier erroneously in eliminated list)', () => {
    const playerGroupMap = new Map([
      ['p1', 1],
      ['p2', 2],
      ['p_wc', 1],
      ['p4', 2],
    ]);
    // Group 1 eliminatedByGroup erroneously contains p_wc, who is actually playing in m2
    const eliminatedByGroup = new Map<number, RefereeCandidate[]>([
      [1, [{ id: 'p_wc', seed_number: 3 }, { id: 'true_elim', seed_number: 4 }]],
    ]);

    const matches: MatchRefereeTarget[] = [
      { id: 'm1', round: 1, player1_id: 'p1', player2_id: 'p2' },
      { id: 'm2', round: 1, player1_id: 'p_wc', player2_id: 'p4' },
    ];

    const result = assignKnockoutRound1RefereesFromGroups(matches, playerGroupMap, eliminatedByGroup);
    // m1 should pick true_elim, NOT p_wc who is competing in m2
    expect(result[0].referee_id).toBe('true_elim');
    // m2 referee cannot be p_wc or p4
    expect(result[1].referee_id).not.toBe('p_wc');
    expect(result[1].referee_id).not.toBe('p4');
  });

  it('draws idle players still in the game (Round 1 BYE) before drawing eliminated players', () => {
    const playerGroupMap = new Map([
      ['p1', 1],
      ['p2', 2],
    ]);
    const eliminatedByGroup = new Map<number, RefereeCandidate[]>([
      [1, [{ id: 'elim1', seed_number: 3 }]],
    ]);

    const matches: MatchRefereeTarget[] = [
      { id: 'm_bye', round: 1, status: 'bye', player1_id: 'active_bye_player' },
      { id: 'm_contested', round: 1, status: 'pending', player1_id: 'p1', player2_id: 'p2' },
    ];

    const result = assignKnockoutRound1RefereesFromGroups(matches, playerGroupMap, eliminatedByGroup);
    const contested = result.find((m) => m.id === 'm_contested');
    // Active BYE player should be prioritized first
    expect(contested?.referee_id).toBe('active_bye_player');
  });
});

describe('assignKnockoutRound1RefereesDirect', () => {
  it('assigns bye players as referees to contested Round 1 matches', () => {
    const matches: MatchRefereeTarget[] = [
      { id: 'm1', round: 1, status: 'bye', player1_id: 'seed1' },
      { id: 'm2', round: 1, status: 'bye', player1_id: 'seed2' },
      { id: 'm3', round: 1, status: 'pending', player1_id: 'p3', player2_id: 'p4' },
      { id: 'm4', round: 1, status: 'pending', player1_id: 'p5', player2_id: 'p6' },
    ];

    const result = assignKnockoutRound1RefereesDirect(matches);
    expect(result.find((m) => m.id === 'm3')?.referee_id).toBe('seed1');
    expect(result.find((m) => m.id === 'm4')?.referee_id).toBe('seed2');
  });

  it('assigns players from later match waves when no byes exist and boards are limited', () => {
    const matches: MatchRefereeTarget[] = [
      { id: 'm1', round: 1, status: 'pending', player1_id: 'p1', player2_id: 'p2' },
      { id: 'm2', round: 1, status: 'pending', player1_id: 'p3', player2_id: 'p4' },
      { id: 'm3', round: 1, status: 'pending', player1_id: 'p5', player2_id: 'p6' },
      { id: 'm4', round: 1, status: 'pending', player1_id: 'p7', player2_id: 'p8' },
    ];

    // 2 boards for 4 matches: m1 and m2 in Wave 1, m3 and m4 in Wave 2
    const result = assignKnockoutRound1RefereesDirect(matches, { boardsCount: 2 });
    expect(result.find((m) => m.id === 'm1')?.referee_id).toBe('p5');
    expect(result.find((m) => m.id === 'm2')?.referee_id).toBe('p6');
    // Wave 2 matches wait until wave 1 finishes, so their referee_id starts null
    expect(result.find((m) => m.id === 'm3')?.referee_id).toBeUndefined();
  });

  it('leaves referee_id null/unset when all players compete simultaneously with 0 byes', () => {
    const matches: MatchRefereeTarget[] = [
      { id: 'm1', round: 1, status: 'pending', player1_id: 'p1', player2_id: 'p2' },
      { id: 'm2', round: 1, status: 'pending', player1_id: 'p3', player2_id: 'p4' },
    ];

    // 2 boards for 2 matches: everyone is playing
    const result = assignKnockoutRound1RefereesDirect(matches, { boardsCount: 2 });
    expect(result[0].referee_id).toBeUndefined();
    expect(result[1].referee_id).toBeUndefined();
  });
});

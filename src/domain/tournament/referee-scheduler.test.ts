import { describe, expect, it } from 'vitest';
import { assignGroupReferees, type RefereeCandidate, type MatchRefereeTarget } from './referee-scheduler';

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

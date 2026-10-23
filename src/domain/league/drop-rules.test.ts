import { describe, it, expect } from 'vitest';
import { applyDropRules } from './drop-rules';
import type { ParticipantRoundPerformance } from './types';

describe('Drop Rules', () => {
  const createMockRound = (
    roundNumber: number,
    totalPoints: number,
    basePoints: number = totalPoints,
    legsWon: number = 5
  ): ParticipantRoundPerformance => ({
    roundNumber,
    tournamentId: `tourn-${roundNumber}`,
    tournamentName: `Round ${roundNumber}`,
    placementKey: 'quarterfinals',
    basePoints,
    bonusPoints: totalPoints - basePoints,
    totalPoints,
    isDropped: false,
    legsWon,
    legsLost: 2,
  });

  it('does not drop any rounds if bestNRounds is null or not reached', () => {
    const rounds = [
      createMockRound(1, 20),
      createMockRound(2, 15),
      createMockRound(3, 25),
    ];

    const resultNull = applyDropRules(rounds, null);
    expect(resultNull.every((r) => !r.isDropped)).toBe(true);

    const resultNotReached = applyDropRules(rounds, 5);
    expect(resultNotReached.every((r) => !r.isDropped)).toBe(true);
  });

  it('drops the lowest scoring rounds when played rounds exceed bestNRounds', () => {
    const rounds = [
      createMockRound(1, 25),
      createMockRound(2, 5), // Lowest -> should drop
      createMockRound(3, 18),
      createMockRound(4, 8),  // Second lowest -> should drop
      createMockRound(5, 15),
    ];

    // Best 3 rounds count (2 lowest dropped)
    const result = applyDropRules(rounds, 3);

    expect(result[0].isDropped).toBe(false); // Round 1 (25)
    expect(result[1].isDropped).toBe(true);  // Round 2 (5) - dropped
    expect(result[2].isDropped).toBe(false); // Round 3 (18)
    expect(result[3].isDropped).toBe(true);  // Round 4 (8) - dropped
    expect(result[4].isDropped).toBe(false); // Round 5 (15)
  });

  it('uses tiebreakers when scores are equal (lower basePoints drops first)', () => {
    const rounds = [
      createMockRound(1, 10, 10), // Base 10
      createMockRound(2, 10, 6),  // Base 6 + 4 bonus -> drops first
      createMockRound(3, 25, 25),
    ];

    // Best 2 count (1 dropped)
    const result = applyDropRules(rounds, 2);
    expect(result[0].isDropped).toBe(false); // Round 1 kept
    expect(result[1].isDropped).toBe(true);  // Round 2 dropped
    expect(result[2].isDropped).toBe(false); // Round 3 kept
  });
});

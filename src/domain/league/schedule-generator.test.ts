import { describe, it, expect } from 'vitest';
import { generateProposedSchedule } from './schedule-generator';

describe('generateProposedSchedule', () => {
  it('generates weekly rounds correctly', () => {
    const rounds = generateProposedSchedule({
      startDate: '2026-11-06', // Friday
      totalRounds: 4,
      cadence: 'weekly',
      time: '19:30',
    });

    expect(rounds).toHaveLength(4);
    expect(rounds[0]).toEqual({
      roundNumber: 1,
      name: 'Round 1',
      date: '2026-11-06T19:30',
    });
    expect(rounds[1]).toEqual({
      roundNumber: 2,
      name: 'Round 2',
      date: '2026-11-13T19:30',
    });
    expect(rounds[2]).toEqual({
      roundNumber: 3,
      name: 'Round 3',
      date: '2026-11-20T19:30',
    });
    expect(rounds[3]).toEqual({
      roundNumber: 4,
      name: 'Round 4',
      date: '2026-11-27T19:30',
    });
  });

  it('generates biweekly rounds with 14-day intervals', () => {
    const rounds = generateProposedSchedule({
      startDate: '2026-11-01',
      totalRounds: 3,
      cadence: 'biweekly',
      time: '20:00',
    });

    expect(rounds).toHaveLength(3);
    expect(rounds[0]?.date).toBe('2026-11-01T20:00');
    expect(rounds[1]?.date).toBe('2026-11-15T20:00');
    expect(rounds[2]?.date).toBe('2026-11-29T20:00');
  });

  it('handles invalid date gracefully with null dates', () => {
    const rounds = generateProposedSchedule({
      startDate: 'invalid-date',
      totalRounds: 2,
      cadence: 'weekly',
    });

    expect(rounds).toHaveLength(2);
    expect(rounds[0]?.date).toBeNull();
    expect(rounds[1]?.date).toBeNull();
  });
});

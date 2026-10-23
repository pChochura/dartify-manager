import { describe, it, expect } from 'vitest';
import {
  calculatePlacementPoints,
  calculateBonusPoints,
  calculateRoundPoints,
} from './points-engine';
import { DEFAULT_POINTS_SCHEME } from './types';

describe('Points Engine', () => {
  it('calculates placement points correctly from scheme', () => {
    expect(calculatePlacementPoints('winner', DEFAULT_POINTS_SCHEME)).toBe(25);
    expect(calculatePlacementPoints('runner_up', DEFAULT_POINTS_SCHEME)).toBe(18);
    expect(calculatePlacementPoints('semifinals', DEFAULT_POINTS_SCHEME)).toBe(15);
    expect(calculatePlacementPoints('quarterfinals', DEFAULT_POINTS_SCHEME)).toBe(10);
    expect(calculatePlacementPoints('round_of_16', DEFAULT_POINTS_SCHEME)).toBe(6);
    expect(calculatePlacementPoints('group_stage', DEFAULT_POINTS_SCHEME)).toBe(1);
    expect(calculatePlacementPoints('participant', DEFAULT_POINTS_SCHEME)).toBe(1);
  });

  it('calculates bonus points accurately', () => {
    // 2x 180 (1pt each) + 120 checkout (1pt) + attendance (1pt) = 4pts
    const bonus = calculateBonusPoints(
      {
        count180: 2,
        highestCheckout: 120,
        attended: true,
      },
      DEFAULT_POINTS_SCHEME
    );
    expect(bonus).toBe(4);
  });

  it('awards best average bonus when flagged', () => {
    const bonus = calculateBonusPoints(
      {
        isBestAvg: true,
        attended: false,
      },
      DEFAULT_POINTS_SCHEME
    );
    expect(bonus).toBe(2);
  });

  it('combines base and bonus points into total points', () => {
    const res = calculateRoundPoints(
      'winner',
      {
        count180: 1,
        highestCheckout: 144,
        attended: true,
        isBestAvg: true,
      },
      DEFAULT_POINTS_SCHEME
    );

    // Base: 25. Bonus: 1 (180) + 1 (100+ CO) + 1 (attendance) + 2 (best avg) = 5. Total = 30.
    expect(res.basePoints).toBe(25);
    expect(res.bonusPoints).toBe(5);
    expect(res.totalPoints).toBe(30);
  });
});

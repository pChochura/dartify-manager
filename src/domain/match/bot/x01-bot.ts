import type { BotProfile } from './bot-profile';

export interface X01BotVisitResult {
  points: number;
  isCheckout: boolean;
  isBust: boolean;
  dartsUsed: 1 | 2 | 3;
}

const BOGEY_SCORES = new Set([169, 168, 166, 165, 163, 162, 159]);

/**
 * Standard Box-Muller transform for generating normally distributed values.
 */
function randomGaussian(mean: number, stdDev: number, randomFn = Math.random): number {
  let u1 = randomFn();
  let u2 = randomFn();
  while (u1 === 0) u1 = randomFn();
  while (u2 === 0) u2 = randomFn();
  const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return mean + z0 * stdDev;
}

/**
 * Quantizes a continuous normal score into realistic dart visit score clusters.
 */
function quantizeScore(rawScore: number, randomFn = Math.random): number {
  const rounded = Math.round(rawScore);
  if (rounded <= 0) return 0;
  if (rounded >= 180) return 180;

  // Realistic common dart visit buckets (weighted pull towards standard combinations)
  const commonBuckets = [
    { score: 26, min: 20, max: 29, weight: 0.35 },  // T20 miss into 1 & 5
    { score: 41, min: 38, max: 43, weight: 0.3 },   // S20, S1, S20
    { score: 45, min: 44, max: 48, weight: 0.3 },   // S5, S20, S20
    { score: 60, min: 55, max: 65, weight: 0.4 },   // 3x S20
    { score: 81, min: 78, max: 83, weight: 0.25 },  // T19 + S20 + S4
    { score: 85, min: 84, max: 88, weight: 0.25 },  // T15 + 2x S20
    { score: 100, min: 95, max: 105, weight: 0.45 }, // T20, S20, S20
    { score: 140, min: 135, max: 145, weight: 0.45 }, // 2x T20, 1x S20
  ];

  for (const bucket of commonBuckets) {
    if (rounded >= bucket.min && rounded <= bucket.max) {
      if (randomFn() < bucket.weight) {
        return bucket.score;
      }
    }
  }

  // Prevent impossible 3-dart scores
  if (rounded > 170 && rounded < 180) {
    // 171, 174, 177 are possible; others in 161-179 range are rare or impossible
    if (rounded >= 175) return 180;
    if (rounded >= 165) return 140;
    return 100;
  }

  return rounded;
}

export function generateX01BotVisit(
  remainingScore: number,
  botProfile: BotProfile,
  options?: {
    isDoubleOut?: boolean;
    randomFn?: () => number;
  }
): X01BotVisitResult {
  const isDoubleOut = options?.isDoubleOut ?? true;
  const randomFn = options?.randomFn ?? Math.random;

  // 1. Check if checkout is possible
  const canCheckout = isDoubleOut
    ? remainingScore <= 170 && !BOGEY_SCORES.has(remainingScore) && remainingScore >= 2
    : remainingScore <= 180 && remainingScore >= 1;

  if (canCheckout) {
    // Determine difficulty multiplier for this checkout
    let checkoutSuccessRate = botProfile.doubleRate;
    let dartsUsed: 1 | 2 | 3 = 3;

    if (isDoubleOut) {
      if (remainingScore <= 40 && remainingScore % 2 === 0) {
        // Direct double attempt with 1-3 darts
        dartsUsed = randomFn() < 0.4 ? 1 : randomFn() < 0.7 ? 2 : 3;
        // Higher chance if player has 3 darts in hand
        checkoutSuccessRate = Math.min(0.95, botProfile.doubleRate * (1 + (3 - dartsUsed) * 0.15));
      } else if (remainingScore <= 100) {
        // 2-dart combination (e.g. 60 -> S20 + D20)
        dartsUsed = randomFn() < 0.6 ? 2 : 3;
        checkoutSuccessRate = botProfile.doubleRate * 0.7;
      } else {
        // High finish (101 - 170)
        dartsUsed = 3;
        checkoutSuccessRate = botProfile.doubleRate * 0.35;
      }
    } else {
      // Single out
      checkoutSuccessRate = Math.min(0.98, botProfile.doubleRate * 1.5);
      dartsUsed = remainingScore <= 60 ? (randomFn() < 0.5 ? 1 : 2) : 3;
    }

    if (randomFn() < checkoutSuccessRate) {
      return {
        points: remainingScore,
        isCheckout: true,
        isBust: false,
        dartsUsed,
      };
    }

    // Checkout missed: simulate realistic miss/setup
    if (remainingScore <= 40 && isDoubleOut) {
      const roll = randomFn();
      if (roll < 0.35) {
        // Missed into inside single (e.g. aimed at D16, hit S16 -> leaves half)
        const singleHit = Math.floor(remainingScore / 2);
        if (remainingScore - singleHit === 1) {
          // In double-out darts, hitting inside wire on D1 leaving 1 is an immediate bust
          return {
            points: 0,
            isCheckout: false,
            isBust: true,
            dartsUsed: 3,
          };
        }
        return {
          points: singleHit,
          isCheckout: false,
          isBust: false,
          dartsUsed: 3,
        };
      }
      if (roll < 0.42 && remainingScore <= 4) {
        // Bust on very low finish (rare)
        return {
          points: 0,
          isCheckout: false,
          isBust: true,
          dartsUsed: 3,
        };
      }
      // Missed outside board / wire bounce: 0 scored, leaves same double
      return {
        points: 0,
        isCheckout: false,
        isBust: false,
        dartsUsed: 3,
      };
    }
  }

  // 2. Normal visit scoring
  const rawScore = randomGaussian(botProfile.targetAverage, botProfile.standardDeviation, randomFn);
  let visitPoints = quantizeScore(rawScore, randomFn);

  // If score is close to finish, bot sets up
  if (remainingScore <= 200) {
    // Cannot score more than remaining score - 2 (must leave at least 2 for double out)
    const maxSafeScore = isDoubleOut ? remainingScore - 2 : remainingScore - 1;

    if (visitPoints > remainingScore) {
      // Bust: points scored is 0
      return {
        points: 0,
        isCheckout: false,
        isBust: true,
        dartsUsed: 3,
      };
    }

    if (isDoubleOut && remainingScore - visitPoints === 1) {
      // Leaving 1 is a bust in double out
      visitPoints = Math.max(0, visitPoints - 1);
    }

    if (visitPoints > maxSafeScore && maxSafeScore >= 0) {
      // Cap at setting up a double (e.g., leaving 32 or 40)
      const preferredLeave = remainingScore > 72 ? 32 : remainingScore > 50 ? 40 : 16;
      if (remainingScore - preferredLeave > 0) {
        visitPoints = remainingScore - preferredLeave;
      } else {
        visitPoints = Math.max(0, maxSafeScore);
      }
    }
  }

  // Final validation against bust
  if (visitPoints >= remainingScore) {
    if (visitPoints === remainingScore) {
      // Cannot checkout on regular visit if not validated by checkout routine
      visitPoints = isDoubleOut ? Math.max(0, remainingScore - 2) : remainingScore;
    } else {
      return {
        points: 0,
        isCheckout: false,
        isBust: true,
        dartsUsed: 3,
      };
    }
  }

  if (isDoubleOut && remainingScore - visitPoints === 1) {
    visitPoints = Math.max(0, visitPoints - 1);
  }

  return {
    points: visitPoints,
    isCheckout: visitPoints === remainingScore,
    isBust: false,
    dartsUsed: 3,
  };
}

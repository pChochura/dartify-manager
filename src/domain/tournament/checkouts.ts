/**
 * Darts rules, checkout table, and 3-dart score validation helpers.
 */

// Standard 3-dart checkout combinations for 2 to 170 (Double Out)
export const CHECKOUT_TABLE: Record<number, string> = {
  170: 'T20 T20 Bull',
  167: 'T20 T19 Bull',
  164: 'T20 T18 Bull',
  161: 'T20 T17 Bull',
  160: 'T20 T20 D20',
  158: 'T20 T20 D19',
  157: 'T20 T19 D20',
  156: 'T20 T20 D18',
  155: 'T20 T19 D19',
  154: 'T20 T18 D20',
  153: 'T20 T19 D18',
  152: 'T20 T20 D16',
  151: 'T20 T17 D20',
  150: 'T20 T18 D18',
  149: 'T20 T19 D16',
  148: 'T20 T16 D20',
  147: 'T20 T17 D18',
  146: 'T20 T18 D16',
  145: 'T20 T15 D20',
  144: 'T20 T20 D12',
  143: 'T20 T17 D16',
  142: 'T20 T14 D20',
  141: 'T20 T19 D12',
  140: 'T20 T20 D10',
  139: 'T20 T13 D20',
  138: 'T20 T18 D12',
  137: 'T20 T15 D16',
  136: 'T20 T20 D8',
  135: 'T20 T15 D15',
  134: 'T20 T14 D16',
  133: 'T20 T19 D8',
  132: 'T20 T16 D12',
  131: 'T20 T13 D16',
  130: 'T20 T20 D5',
  129: 'T19 T16 D12',
  128: 'T18 T14 D16',
  127: 'T20 T17 D8',
  126: 'T19 T19 D6',
  125: '25 T20 D20',
  124: 'T20 T16 D8',
  123: 'T19 T16 D9',
  122: 'T18 T20 D4',
  121: 'T20 T11 D14',
  120: 'T20 S20 D20',
  119: 'T19 T10 D16',
  118: 'T20 S18 D20',
  117: 'T20 S17 D20',
  116: 'T20 S16 D20',
  115: 'T20 S15 D20',
  114: 'T20 S14 D20',
  113: 'T19 S16 D20',
  112: 'T20 S12 D20',
  111: 'T20 S19 D16',
  110: 'T20 S18 D16',
  109: 'T20 S17 D16',
  108: 'T20 S16 D16',
  107: 'T19 S18 D16',
  106: 'T20 S14 D16',
  105: 'T20 S13 D16',
  104: 'T18 S18 D16',
  103: 'T20 S11 D16',
  102: 'T20 S10 D16',
  101: 'T17 S18 D16',
  100: 'T20 D20',
  99: 'T19 S10 D16',
  98: 'T20 D19',
  97: 'T19 D20',
  96: 'T20 D18',
  95: 'T19 D19',
  94: 'T18 D20',
  93: 'T19 D18',
  92: 'T20 D16',
  91: 'T17 D20',
  90: 'T18 D18',
  89: 'T19 D16',
  88: 'T16 D20',
  87: 'T17 D18',
  86: 'T18 D16',
  85: 'T15 D20',
  84: 'T20 D12',
  83: 'T17 D16',
  82: 'Bull D16',
  81: 'T15 D18',
  80: 'T20 D10',
  79: 'T13 D20',
  78: 'T18 D12',
  77: 'T15 D16',
  76: 'T20 D8',
  75: 'T17 D12',
  74: 'T14 D16',
  73: 'T19 D8',
  72: 'T16 D12',
  71: 'T13 D16',
  70: 'T10 D20',
  69: 'T19 D6',
  68: 'T20 D4',
  67: 'T17 D8',
  66: 'T10 D18',
  65: '25 D20',
  64: 'T16 D8',
  63: 'T13 D12',
  62: 'T10 D16',
  61: 'T15 D8',
  60: 'S20 D20',
  59: 'S19 D20',
  58: 'S18 D20',
  57: 'S17 D20',
  56: 'S16 D20',
  55: 'S15 D20',
  54: 'S14 D20',
  53: 'S13 D20',
  52: 'S12 D20',
  51: 'S11 D20',
  50: 'Bull',
  49: 'S9 D20',
  48: 'S16 D16',
  47: 'S15 D16',
  46: 'S14 D16',
  45: 'S13 D16',
  44: 'S12 D16',
  43: 'S11 D16',
  42: 'S10 D16',
  41: 'S9 D16',
  40: 'D20',
  39: 'S7 D16',
  38: 'D19',
  37: 'S5 D16',
  36: 'D18',
  35: 'S3 D16',
  34: 'D17',
  33: 'S1 D16',
  32: 'D16',
  31: 'S15 D8',
  30: 'D15',
  29: 'S13 D8',
  28: 'D14',
  27: 'S11 D8',
  26: 'D13',
  25: 'S9 D8',
  24: 'D12',
  23: 'S7 D8',
  22: 'D11',
  21: 'S5 D8',
  20: 'D10',
  19: 'S3 D8',
  18: 'D9',
  17: 'S1 D8',
  16: 'D8',
  15: 'S7 D4',
  14: 'D7',
  13: 'S5 D4',
  12: 'D6',
  11: 'S3 D4',
  10: 'D5',
  9: 'S1 D4',
  8: 'D4',
  7: 'S3 D2',
  6: 'D3',
  5: 'S1 D2',
  4: 'D2',
  3: 'S1 D1',
  2: 'D1',
};

// Bogey scores that cannot be checked out in 3 darts (Double Out)
export const BOGEY_CHECKOUTS = new Set([169, 168, 166, 165, 163, 162, 159]);

// Scores impossible to achieve with 3 darts
export const IMPOSSIBLE_3DART_SCORES = new Set([
  163, 166, 169, 172, 173, 175, 176, 178, 179,
]);

/**
 * Returns suggested 3-dart checkout string or null if none available.
 */
export function getCheckoutGuide(remainingScore: number): string | null {
  if (remainingScore < 2 || remainingScore > 170) return null;
  if (BOGEY_CHECKOUTS.has(remainingScore)) return null;
  return CHECKOUT_TABLE[remainingScore] || null;
}

export interface ScoreValidationResult {
  isValid: boolean;
  isBust: boolean;
  isWinningCheckout: boolean;
  scoreAfter: number;
  reason?: string;
}

/**
 * Validates a round throw score against darts rules (Double Out).
 */
export function validateDartThrow(
  scoreBefore: number,
  pointsScored: number,
  isManualBust = false
): ScoreValidationResult {
  if (isManualBust) {
    return {
      isValid: true,
      isBust: true,
      isWinningCheckout: false,
      scoreAfter: scoreBefore,
      reason: 'Manual Bust recorded',
    };
  }

  // 1. Basic 3-dart input validation
  if (pointsScored < 0 || pointsScored > 180) {
    return {
      isValid: false,
      isBust: false,
      isWinningCheckout: false,
      scoreAfter: scoreBefore,
      reason: 'Score must be between 0 and 180.',
    };
  }

  if (IMPOSSIBLE_3DART_SCORES.has(pointsScored)) {
    return {
      isValid: false,
      isBust: false,
      isWinningCheckout: false,
      scoreAfter: scoreBefore,
      reason: `${pointsScored} is mathematically impossible in 3 darts.`,
    };
  }

  const scoreAfter = scoreBefore - pointsScored;

  // 2. Score drops below 0: Bust
  if (scoreAfter < 0) {
    return {
      isValid: true,
      isBust: true,
      isWinningCheckout: false,
      scoreAfter: scoreBefore,
      reason: 'Bust! Score cannot drop below 0.',
    };
  }

  // 3. Score drops to exactly 1: Bust in Double-Out
  if (scoreAfter === 1) {
    return {
      isValid: true,
      isBust: true,
      isWinningCheckout: false,
      scoreAfter: scoreBefore,
      reason: 'Bust! Cannot checkout on score of 1 in Double-Out.',
    };
  }

  // 4. Score drops to exactly 0: Checkout
  if (scoreAfter === 0) {
    // If starting score before this round was impossible to checkout in 3 darts:
    if (scoreBefore > 170 || BOGEY_CHECKOUTS.has(scoreBefore)) {
      return {
        isValid: true,
        isBust: true,
        isWinningCheckout: false,
        scoreAfter: scoreBefore,
        reason: `Bust! Cannot checkout from ${scoreBefore} in a single turn.`,
      };
    }

    return {
      isValid: true,
      isBust: false,
      isWinningCheckout: true,
      scoreAfter: 0,
      reason: 'Winning checkout!',
    };
  }

  // 5. Valid normal throw
  return {
    isValid: true,
    isBust: false,
    isWinningCheckout: false,
    scoreAfter,
  };
}

const VALID_DOUBLES = [
  2, 4, 6, 8, 10, 12, 14, 16, 18, 20,
  22, 24, 26, 28, 30, 32, 34, 36, 38, 40,
  50,
];

const VALID_SINGLE_DART_SCORES = new Set<number>([
  0, // miss
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
  2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40,
  3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42, 45, 48, 51, 54, 57, 60,
  25, // Outer Bull
  50, // Inner Bull
]);

/**
 * Calculates possible number of darts (1, 2, or 3) that could have been used
 * to finish a leg with the given checkout score in Double-Out 501.
 */
export function getPossibleCheckoutDarts(checkoutScore: number): number[] {
  if (checkoutScore < 2 || checkoutScore > 170 || BOGEY_CHECKOUTS.has(checkoutScore)) {
    return [3];
  }

  const options: number[] = [];

  // 1-dart checkout: must be a double (2..40 even) or bullseye (50)
  if (checkoutScore === 50 || (checkoutScore >= 2 && checkoutScore <= 40 && checkoutScore % 2 === 0)) {
    options.push(1);
  }

  // 2-dart checkout: can be achieved with (1 single dart) + (1 double)
  if (checkoutScore <= 110) {
    const canDoTwo = VALID_DOUBLES.some((d) => {
      const remaining = checkoutScore - d;
      return remaining >= 0 && VALID_SINGLE_DART_SCORES.has(remaining);
    });
    if (canDoTwo) {
      options.push(2);
    }
  }

  // 3-dart checkout: any valid checkout score <= 170
  options.push(3);

  return options;
}

/**
 * Calculates valid darts-at-double options for a turn based on the player's score before the throw.
 * - If it's a checkout: returns possible checkout darts (e.g. 59 -> [2, 3], 40 -> [1, 2, 3], 120 -> [3]).
 * - If not a checkout (when scoreBefore <= 50):
 *   - Player could throw 0 darts at double (e.g. set up or missed double).
 *   - If scoreBefore is odd (e.g. 41, 35, 17): dart 1 must be a single setup dart,
 *     so at most 2 darts could be thrown at double: [0, 1, 2].
 *   - If scoreBefore is even (<= 40) or 50 (Bull): all 3 darts could be at double: [0, 1, 2, 3].
 */
export function getDartsAtDoubleOptions(scoreBefore: number, isCheckout: boolean): number[] {
  if (isCheckout) {
    return getPossibleCheckoutDarts(scoreBefore);
  }
  if (scoreBefore <= 50) {
    if (scoreBefore === 50 || (scoreBefore <= 40 && scoreBefore % 2 === 0)) {
      return [0, 1, 2, 3];
    }
    return [0, 1, 2];
  }
  return [0];
}

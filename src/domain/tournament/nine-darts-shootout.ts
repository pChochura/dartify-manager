// Pure TypeScript domain logic for 9-darts shootout tie-breaker resolution.
// Rule: 9 darts per player (3 throws of 3 darts each, alternating).
// Higher total score wins. If tied after 3 throws each, sudden death throws alternate until a winner emerges.
// Zero imports from React, Next.js, or Supabase.

export interface ShootoutScoreSummary {
  p1Total: number;
  p2Total: number;
  currentRound: number;
  isComplete: boolean;
  winnerPlayerId: string | null;
  isSuddenDeath: boolean;
  nextThrowerPlayerId: string | null;
}

/**
 * Validates that a single turn (3 darts) score is valid in darts (0 to 180).
 */
export function isValidDartScore(score: number): boolean {
  return Number.isInteger(score) && score >= 0 && score <= 180;
}

/**
 * Evaluates the current state of a 9-darts shootout.
 */
export function evaluateNineDartsShootout(
  p1Throws: number[],
  p2Throws: number[],
  player1Id: string,
  player2Id: string
): ShootoutScoreSummary {
  const p1Total = p1Throws.reduce((sum, score) => sum + score, 0);
  const p2Total = p2Throws.reduce((sum, score) => sum + score, 0);

  const regularThrowsCount = 3;
  const p1Count = p1Throws.length;
  const p2Count = p2Throws.length;

  // Has the regular 3-throw (9 darts) phase finished?
  const regularComplete = p1Count >= regularThrowsCount && p2Count >= regularThrowsCount;

  // Determine current round (1-based)
  const maxThrows = Math.max(p1Count, p2Count);
  const currentRound = regularComplete
    ? Math.max(regularThrowsCount, p1Count === p2Count ? p1Count + 1 : maxThrows)
    : Math.min(regularThrowsCount, maxThrows + 1);

  // Next thrower: alternating, P1 always starts round 1
  let nextThrowerPlayerId: string | null = null;
  if (p1Count === p2Count) {
    nextThrowerPlayerId = player1Id;
  } else if (p1Count > p2Count) {
    nextThrowerPlayerId = player2Id;
  } else {
    nextThrowerPlayerId = player1Id;
  }

  // Check completion:
  // Both players have completed the same number of throws (at least 3), and scores are unequal.
  if (p1Count >= regularThrowsCount && p1Count === p2Count) {
    if (p1Total > p2Total) {
      return {
        p1Total,
        p2Total,
        currentRound: p1Count,
        isComplete: true,
        winnerPlayerId: player1Id,
        isSuddenDeath: p1Count > regularThrowsCount,
        nextThrowerPlayerId: null,
      };
    }
    if (p2Total > p1Total) {
      return {
        p1Total,
        p2Total,
        currentRound: p2Count,
        isComplete: true,
        winnerPlayerId: player2Id,
        isSuddenDeath: p2Count > regularThrowsCount,
        nextThrowerPlayerId: null,
      };
    }
  }

  const isSuddenDeath = p1Count >= regularThrowsCount && p2Count >= regularThrowsCount && p1Total === p2Total;

  return {
    p1Total,
    p2Total,
    currentRound,
    isComplete: false,
    winnerPlayerId: null,
    isSuddenDeath,
    nextThrowerPlayerId,
  };
}

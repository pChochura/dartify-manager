export const CRICKET_TARGETS = [20, 19, 18, 17, 16, 15, 25] as const;
export const MAX_CRICKET_DARTS_PER_TURN = 9;

export type CricketTarget = (typeof CRICKET_TARGETS)[number];

export type CricketMultiplier = 1 | 2 | 3;

export type CricketDart =
  | { target: CricketTarget; multiplier: CricketMultiplier }
  | 'miss';

export type CricketVariant = 'standard' | 'cut-throat' | 'no-score';

export type CricketPlayerMarks = Record<CricketTarget, number>;

export type CricketTargetStatus = 'open' | 'closed_p1' | 'closed_p2' | 'dead';

export interface CricketLegState {
  player1Marks: CricketPlayerMarks;
  player2Marks: CricketPlayerMarks;
  player1Score: number;
  player2Score: number;
  variant: CricketVariant;
}

export interface CricketTurnResult {
  updatedState: CricketLegState;
  pointsScoredByThrower: number;
  pointsGivenToOpponent: number;
  marksAddedThisTurn: number;
  dartSummaries: Array<{
    target: CricketTarget | 'miss';
    multiplier: CricketMultiplier | 0;
    marksAdded: number;
    points: number;
  }>;
  isLegWon: boolean;
}

export function createEmptyCricketMarks(): CricketPlayerMarks {
  return {
    20: 0,
    19: 0,
    18: 0,
    17: 0,
    16: 0,
    15: 0,
    25: 0,
  };
}

export function createInitialCricketLegState(
  variant: CricketVariant = 'standard'
): CricketLegState {
  return {
    player1Marks: createEmptyCricketMarks(),
    player2Marks: createEmptyCricketMarks(),
    player1Score: 0,
    player2Score: 0,
    variant,
  };
}

export function getTargetValue(target: CricketTarget): number {
  return target === 25 ? 25 : target;
}

export function isTargetClosed(marks: CricketPlayerMarks, target: CricketTarget): boolean {
  return (marks[target] ?? 0) >= 3;
}

export function hasPlayerClosedAll(marks: CricketPlayerMarks): boolean {
  return CRICKET_TARGETS.every((target) => isTargetClosed(marks, target));
}

export function getCricketTargetStatus(
  target: CricketTarget,
  p1Marks: CricketPlayerMarks,
  p2Marks: CricketPlayerMarks
): CricketTargetStatus {
  const p1Closed = isTargetClosed(p1Marks, target);
  const p2Closed = isTargetClosed(p2Marks, target);

  if (p1Closed && p2Closed) return 'dead';
  if (p1Closed) return 'closed_p1';
  if (p2Closed) return 'closed_p2';
  return 'open';
}

export function checkCricketLegWinner(
  p1Marks: CricketPlayerMarks,
  p1Score: number,
  p2Marks: CricketPlayerMarks,
  p2Score: number,
  variant: CricketVariant = 'standard'
): 1 | 2 | null {
  const p1AllClosed = hasPlayerClosedAll(p1Marks);
  const p2AllClosed = hasPlayerClosedAll(p2Marks);

  if (p1AllClosed && !p2AllClosed) {
    if (variant === 'no-score') return 1;
    if (variant === 'cut-throat' && p1Score <= p2Score) return 1;
    if (variant === 'standard' && p1Score >= p2Score) return 1;
  }

  if (p2AllClosed && !p1AllClosed) {
    if (variant === 'no-score') return 2;
    if (variant === 'cut-throat' && p2Score <= p1Score) return 2;
    if (variant === 'standard' && p2Score >= p1Score) return 2;
  }

  if (p1AllClosed && p2AllClosed) {
    if (variant === 'no-score') return 1; // First to reach
    if (variant === 'cut-throat') {
      if (p1Score < p2Score) return 1;
      if (p2Score < p1Score) return 2;
      return 1;
    }
    // Standard
    if (p1Score > p2Score) return 1;
    if (p2Score > p1Score) return 2;
    return 1;
  }

  return null;
}

export function processCricketTurn(
  currentState: CricketLegState,
  throwerSlot: 1 | 2,
  darts: CricketDart[]
): CricketTurnResult {
  const nextP1Marks = { ...currentState.player1Marks };
  const nextP2Marks = { ...currentState.player2Marks };
  let nextP1Score = currentState.player1Score;
  let nextP2Score = currentState.player2Score;

  let totalPointsScored = 0;
  let totalPointsGiven = 0;
  let totalMarksAdded = 0;

  const dartSummaries: CricketTurnResult['dartSummaries'] = [];

  for (const dart of darts) {
    if (dart === 'miss') {
      dartSummaries.push({
        target: 'miss',
        multiplier: 0,
        marksAdded: 0,
        points: 0,
      });
      continue;
    }

    const { target } = dart;
    // Bull multiplier can only be 1 (outer = 25) or 2 (inner = 50)
    const multiplier: CricketMultiplier =
      target === 25 ? (Math.min(dart.multiplier, 2) as 1 | 2) : dart.multiplier;

    const throwerMarks = throwerSlot === 1 ? nextP1Marks : nextP2Marks;
    const opponentMarks = throwerSlot === 1 ? nextP2Marks : nextP1Marks;

    const currentMarks = throwerMarks[target] ?? 0;
    const opponentClosed = isTargetClosed(opponentMarks, target);

    const neededToClose = Math.max(0, 3 - currentMarks);
    const marksToClose = Math.min(multiplier, neededToClose);
    const overflowMarks = multiplier - marksToClose;

    // Advance marks up to 3
    throwerMarks[target] = Math.min(3, currentMarks + marksToClose);
    totalMarksAdded += multiplier;

    let pointsAwarded = 0;
    if (overflowMarks > 0 && !opponentClosed && currentState.variant !== 'no-score') {
      const unitValue = getTargetValue(target);
      const points = overflowMarks * unitValue;

      if (currentState.variant === 'cut-throat') {
        if (throwerSlot === 1) {
          nextP2Score += points;
        } else {
          nextP1Score += points;
        }
        totalPointsGiven += points;
      } else {
        // Standard
        if (throwerSlot === 1) {
          nextP1Score += points;
        } else {
          nextP2Score += points;
        }
        totalPointsScored += points;
      }
      pointsAwarded = points;
    }

    dartSummaries.push({
      target,
      multiplier,
      marksAdded: multiplier,
      points: pointsAwarded,
    });
  }

  const updatedState: CricketLegState = {
    player1Marks: nextP1Marks,
    player2Marks: nextP2Marks,
    player1Score: nextP1Score,
    player2Score: nextP2Score,
    variant: currentState.variant,
  };

  const winner = checkCricketLegWinner(
    nextP1Marks,
    nextP1Score,
    nextP2Marks,
    nextP2Score,
    currentState.variant
  );

  return {
    updatedState,
    pointsScoredByThrower: totalPointsScored,
    pointsGivenToOpponent: totalPointsGiven,
    marksAddedThisTurn: totalMarksAdded,
    dartSummaries,
    isLegWon: winner === throwerSlot,
  };
}

export function calculateMPR(totalMarks: number, totalDarts: number): number {
  if (totalDarts <= 0) return 0;
  const mpr = (totalMarks / totalDarts) * 3;
  return Math.round(mpr * 100) / 100;
}

/**
 * Calculates the minimum physical darts required to produce the hits in this turn,
 * assuming maximum possible multipliers (triples on 15-20, doubles on Bull).
 */
export function calculateMinimumDartsForCricketHits(darts: CricketDart[]): number {
  let misses = 0;
  const targetMarks: Partial<Record<CricketTarget, number>> = {};

  for (const d of darts) {
    if (d === 'miss') {
      misses += 1;
    } else {
      targetMarks[d.target] = (targetMarks[d.target] ?? 0) + (d.multiplier ?? 1);
    }
  }

  let dartsRequired = misses;

  for (const [targetStr, marks] of Object.entries(targetMarks)) {
    if (!marks || marks <= 0) continue;
    const target = Number(targetStr) as CricketTarget;
    // Bull max per dart is 2 (Double Bull = 50 pts, 2 marks)
    // Non-bull targets (15-20) max per dart is 3 (Triple = 3 marks)
    const maxMarksPerDart = target === 25 ? 2 : 3;
    dartsRequired += Math.ceil(marks / maxMarksPerDart);
  }

  return dartsRequired;
}

/**
 * Returns the set of distinct non-miss target sectors hit in this turn.
 */
export function getDistinctCricketSectors(darts: CricketDart[]): Set<CricketTarget> {
  const sectors = new Set<CricketTarget>();
  for (const d of darts) {
    if (d !== 'miss') {
      sectors.add(d.target);
    }
  }
  return sectors;
}

/**
 * Validates whether a candidate dart or miss can physically be added to this turn:
 * 1. Total hits cannot exceed MAX_CRICKET_DARTS_PER_TURN (9).
 * 2. Cannot throw on more than 3 distinct target sectors.
 * 3. Cannot exceed a physical budget of 3 darts (accounting for multipliers).
 */
export function canAddCricketDart(currentDarts: CricketDart[], candidate: CricketDart): boolean {
  if (currentDarts.length >= MAX_CRICKET_DARTS_PER_TURN) {
    return false;
  }

  const nextDarts = [...currentDarts, candidate];

  // Distinct non-miss sectors cannot exceed 3
  const distinctSectors = getDistinctCricketSectors(nextDarts);
  if (distinctSectors.size > 3) {
    return false;
  }

  // Minimum darts requirement cannot exceed 3 physical darts
  return calculateMinimumDartsForCricketHits(nextDarts) <= 3;
}

export function reconstructCricketLegState(
  chronologicalThrows: Array<{
    playerId: string;
    pointsScored: number;
    cricketDarts?: CricketDart[];
  }>,
  player1Id: string,
  variant: CricketVariant = 'standard'
): CricketLegState {
  let currentState = createInitialCricketLegState(variant);

  for (const th of chronologicalThrows) {
    const throwerSlot = th.playerId === player1Id ? 1 : 2;
    if (th.cricketDarts && th.cricketDarts.length > 0) {
      const result = processCricketTurn(currentState, throwerSlot, th.cricketDarts);
      currentState = result.updatedState;
    } else if (th.pointsScored > 0) {
      if (throwerSlot === 1) {
        currentState = {
          ...currentState,
          player1Score: currentState.player1Score + th.pointsScored,
        };
      } else {
        currentState = {
          ...currentState,
          player2Score: currentState.player2Score + th.pointsScored,
        };
      }
    }
  }

  return currentState;
}

export function calculatePlayerMPR(
  throws: Array<{
    playerId: string;
    cricketDarts?: CricketDart[];
    dartsThrown?: number | null;
  }>,
  targetPlayerId: string
): number {
  let totalMarks = 0;
  let totalDarts = 0;

  for (const th of throws) {
    if (th.playerId !== targetPlayerId) continue;
    if (th.cricketDarts && th.cricketDarts.length > 0) {
      for (const d of th.cricketDarts) {
        if (d !== 'miss') {
          totalMarks += d.target === 25 ? Math.min(d.multiplier, 2) : d.multiplier;
        }
      }
      const dartsForThrow = th.dartsThrown ?? 3;
      totalDarts += dartsForThrow;
    }
  }

  return calculateMPR(totalMarks, totalDarts);
}

export function isCricketMode(gameMode: string | null | undefined): boolean {
  if (!gameMode) return false;
  const normalized = gameMode.trim().toLowerCase();
  return normalized.startsWith('cricket');
}

export function resolveCricketVariant(gameMode: string | null | undefined): CricketVariant {
  if (!gameMode) return 'standard';
  const normalized = gameMode.trim().toLowerCase();
  if (normalized.includes('cutthroat') || normalized.includes('cut-throat')) {
    return 'cut-throat';
  }
  if (normalized.includes('no-score') || normalized.includes('noscore') || normalized.includes('no_score')) {
    return 'no-score';
  }
  return 'standard';
}


/**
 * Pure domain logic for deriving live darts scores, leg counts, remaining scores,
 * and match statuses from throw/turn histories.
 */

export interface DerivedMatchScore {
  player1Legs: number;
  player2Legs: number;
  currentLeg: number;
  currentLegScoreP1: number;
  currentLegScoreP2: number;
  player1Average: number | null;
  player2Average: number | null;
  status: 'completed' | 'in_progress' | 'pending';
  winnerId: string | null;
  winnerSlot: 1 | 2 | null;
  isComplete: boolean;
}

export interface ThrowTurnInput {
  leg_number?: number | null;
  legNumber?: number | null;
  round_number?: number | null;
  roundNumber?: number | null;
  player_id?: string | null;
  playerId?: string | null;
  thrower_slot?: number | null;
  throwerSlot?: number | null;
  points_scored?: number | null;
  pointsScored?: number | null;
  score_before?: number | null;
  scoreBefore?: number | null;
  score_after?: number | null;
  scoreAfter?: number | null;
  is_bust?: boolean | null;
  isBust?: boolean | null;
  created_at?: string | null;
}

export interface DeriveScoreOptions {
  player1Id?: string | null;
  player2Id?: string | null;
  legsToWin?: number | null;
  startScore?: number | null;
  knownP1Legs?: number | null;
  knownP2Legs?: number | null;
}

/**
 * Derives the active score state from an array of throws.
 * Used whenever live streaming payloads or database match summaries lack updated leg scores.
 */
export function deriveScoreFromThrows(
  throws: ThrowTurnInput[],
  options?: DeriveScoreOptions
): DerivedMatchScore {
  const p1Id = options?.player1Id ?? null;
  const p2Id = options?.player2Id ?? null;
  const legsToWin = options?.legsToWin && options.legsToWin > 0 ? options.legsToWin : 3;
  const startScore = options?.startScore && options.startScore > 0 ? options.startScore : 501;

  if (!throws || throws.length === 0) {
    const knownP1 = options?.knownP1Legs ?? 0;
    const knownP2 = options?.knownP2Legs ?? 0;
    const isComplete = knownP1 >= legsToWin || knownP2 >= legsToWin;
    const winnerSlot = knownP1 >= legsToWin ? 1 : knownP2 >= legsToWin ? 2 : null;
    const winnerId = winnerSlot === 1 ? p1Id : winnerSlot === 2 ? p2Id : null;

    return {
      player1Legs: knownP1,
      player2Legs: knownP2,
      currentLeg: Math.max(1, knownP1 + knownP2 + (isComplete ? 0 : 1)),
      currentLegScoreP1: startScore,
      currentLegScoreP2: startScore,
      player1Average: null,
      player2Average: null,
      status: isComplete ? 'completed' : 'pending',
      winnerId,
      winnerSlot,
      isComplete,
    };
  }

  const p1WonLegs = new Set<number>();
  const p2WonLegs = new Set<number>();

  let maxLegSeen = 1;
  let p1TotalPoints = 0;
  let p1DartCount = 0;
  let p2TotalPoints = 0;
  let p2DartCount = 0;

  for (const t of throws) {
    const rawLeg = t.leg_number ?? t.legNumber;
    const legNum = rawLeg && rawLeg > 0 ? rawLeg : 1;
    if (legNum > maxLegSeen) {
      maxLegSeen = legNum;
    }

    const slot = t.thrower_slot ?? t.throwerSlot;
    const pid = t.player_id ?? t.playerId;

    const isP1 =
      slot === 1 ||
      (p1Id !== null && pid === p1Id);
    const isP2 =
      slot === 2 ||
      (p2Id !== null && pid === p2Id);

    const isBust = t.is_bust ?? t.isBust ?? false;
    const rawPts = t.points_scored ?? t.pointsScored;
    const pts = typeof rawPts === 'number' && !isBust ? rawPts : 0;
    const scoreAfter = t.score_after ?? t.scoreAfter;

    if (isP1) {
      p1TotalPoints += pts;
      p1DartCount += 3;
      if (scoreAfter === 0) {
        p1WonLegs.add(legNum);
      }
    } else if (isP2) {
      p2TotalPoints += pts;
      p2DartCount += 3;
      if (scoreAfter === 0) {
        p2WonLegs.add(legNum);
      }
    }
  }

  const calculatedP1Legs = p1WonLegs.size;
  const calculatedP2Legs = p2WonLegs.size;

  const player1Legs = Math.max(calculatedP1Legs, options?.knownP1Legs ?? 0);
  const player2Legs = Math.max(calculatedP2Legs, options?.knownP2Legs ?? 0);

  const isComplete =
    player1Legs >= legsToWin ||
    player2Legs >= legsToWin;

  const winnerSlot: 1 | 2 | null = isComplete
    ? player1Legs > player2Legs
      ? 1
      : 2
    : null;

  const winnerId = winnerSlot === 1 ? p1Id : winnerSlot === 2 ? p2Id : null;
  const status: 'completed' | 'in_progress' | 'pending' = isComplete
    ? 'completed'
    : throws.length > 0
    ? 'in_progress'
    : 'pending';

  // Determine active leg and current leg remaining scores
  const currentLeg = isComplete
    ? maxLegSeen
    : Math.max(maxLegSeen, player1Legs + player2Legs + 1);

  // Find latest throw in currentLeg for P1 and P2
  const currentLegThrows = throws.filter((t) => {
    const rawLeg = t.leg_number ?? t.legNumber;
    return (rawLeg && rawLeg > 0 ? rawLeg : 1) === currentLeg;
  });

  let p1Remaining = startScore;
  let p2Remaining = startScore;

  for (const t of currentLegThrows) {
    const slot = t.thrower_slot ?? t.throwerSlot;
    const pid = t.player_id ?? t.playerId;

    const isP1 =
      slot === 1 ||
      (p1Id !== null && pid === p1Id);
    const isP2 =
      slot === 2 ||
      (p2Id !== null && pid === p2Id);

    const scoreAfter = t.score_after ?? t.scoreAfter;

    if (isP1 && typeof scoreAfter === 'number') {
      p1Remaining = scoreAfter;
    } else if (isP2 && typeof scoreAfter === 'number') {
      p2Remaining = scoreAfter;
    }
  }

  const player1Average =
    p1DartCount > 0 ? Number(((p1TotalPoints / p1DartCount) * 3).toFixed(2)) : null;
  const player2Average =
    p2DartCount > 0 ? Number(((p2TotalPoints / p2DartCount) * 3).toFixed(2)) : null;

  return {
    player1Legs,
    player2Legs,
    currentLeg,
    currentLegScoreP1: p1Remaining,
    currentLegScoreP2: p2Remaining,
    player1Average,
    player2Average,
    status,
    winnerId,
    winnerSlot,
    isComplete,
  };
}

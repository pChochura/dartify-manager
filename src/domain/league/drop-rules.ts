// Pure TypeScript drop-round calculation rules for Dartify Leagues.
// Zero imports from React, Next.js, or Supabase.

import type { ParticipantRoundPerformance } from './types';

/**
 * Applies the "Best N of M rounds" rule.
 * Identifies the lowest-scoring rounds and marks them as dropped.
 * Returns the array of rounds with updated `isDropped` flags, preserving original order.
 */
export function applyDropRules(
  rounds: ParticipantRoundPerformance[],
  bestNRounds: number | null
): ParticipantRoundPerformance[] {
  if (
    bestNRounds === null ||
    bestNRounds === undefined ||
    bestNRounds <= 0 ||
    rounds.length <= bestNRounds
  ) {
    return rounds.map((r) => ({ ...r, isDropped: false }));
  }

  const dropCount = rounds.length - bestNRounds;

  // Create an indexed list to sort and pick which round indices to drop
  const indexedRounds = rounds.map((round, originalIndex) => ({
    round,
    originalIndex,
  }));

  // Sort ascending by score (lowest scores first)
  indexedRounds.sort((a, b) => {
    // 1. Total points ascending (lowest first)
    if (a.round.totalPoints !== b.round.totalPoints) {
      return a.round.totalPoints - b.round.totalPoints;
    }
    // 2. Base points ascending (round with lower placement drops first)
    if (a.round.basePoints !== b.round.basePoints) {
      return a.round.basePoints - b.round.basePoints;
    }
    // 3. Legs won ascending
    if (a.round.legsWon !== b.round.legsWon) {
      return a.round.legsWon - b.round.legsWon;
    }
    // 4. Earlier round number drops first
    return a.round.roundNumber - b.round.roundNumber;
  });

  const droppedIndices = new Set<number>();
  for (let i = 0; i < dropCount; i++) {
    droppedIndices.add(indexedRounds[i].originalIndex);
  }

  // Map back to original order with isDropped flag set
  return rounds.map((round, idx) => ({
    ...round,
    isDropped: droppedIndices.has(idx),
  }));
}

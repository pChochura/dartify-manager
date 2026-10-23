// Pure TypeScript points evaluation engine for Dartify Leagues.
// Zero imports from React, Next.js, or Supabase.

import type { PlacementKey } from '@/domain/player/stats';
import type { PointsScheme } from './types';

export interface BonusCalculationInput {
  count180?: number | null;
  highestCheckout?: number | null;
  isHighestCheckoutOverall?: boolean;
  isBestAvg?: boolean;
  attended?: boolean;
  legsWon?: number | null;
}

export interface RoundPointsCalculation {
  basePoints: number;
  bonusPoints: number;
  totalPoints: number;
}

/**
 * Calculates placement base points according to the given scheme.
 */
export function calculatePlacementPoints(
  placementKey: PlacementKey,
  scheme: PointsScheme
): number {
  if (scheme.placements[placementKey] !== undefined) {
    return Math.max(0, scheme.placements[placementKey]);
  }
  // Fallback default: if participant is recorded
  return scheme.placements.participant ? Math.max(0, scheme.placements.participant) : 0;
}

/**
 * Evaluates earned bonus points for a single round performance.
 */
export function calculateBonusPoints(
  input: BonusCalculationInput,
  scheme: PointsScheme
): number {
  const bonuses = scheme.bonuses;
  if (!bonuses) {
    return 0;
  }

  let bonusPoints = 0;

  // 180s bonus
  if (bonuses.count180 && input.count180 && input.count180 > 0) {
    bonusPoints += input.count180 * bonuses.count180;
  }

  // 100+ Checkout bonus
  if (
    bonuses.highCheckout100Plus &&
    input.highestCheckout !== undefined &&
    input.highestCheckout !== null &&
    input.highestCheckout >= 100
  ) {
    bonusPoints += bonuses.highCheckout100Plus;
  }

  // Highest checkout in the whole round bonus
  if (bonuses.highestCheckoutOverall && input.isHighestCheckoutOverall) {
    bonusPoints += bonuses.highestCheckoutOverall;
  }

  // Best average of the round bonus
  if (bonuses.bestThreeDartAvg && input.isBestAvg) {
    bonusPoints += bonuses.bestThreeDartAvg;
  }

  // Attendance bonus (earned simply for participating in the round)
  if (bonuses.attendance && input.attended !== false) {
    bonusPoints += bonuses.attendance;
  }

  // Per leg won bonus
  if (bonuses.perLegWon && input.legsWon && input.legsWon > 0) {
    bonusPoints += input.legsWon * bonuses.perLegWon;
  }

  return Math.max(0, bonusPoints);
}

/**
 * Calculates combined round points (base + bonus).
 */
export function calculateRoundPoints(
  placementKey: PlacementKey,
  bonusInput: BonusCalculationInput,
  scheme: PointsScheme
): RoundPointsCalculation {
  const basePoints = calculatePlacementPoints(placementKey, scheme);
  const bonusPoints = calculateBonusPoints(bonusInput, scheme);
  return {
    basePoints,
    bonusPoints,
    totalPoints: basePoints + bonusPoints,
  };
}

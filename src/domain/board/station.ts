export const MIN_BOARD_NUMBER = 1;
export const MAX_BOARD_NUMBER = 32;

/**
 * Validates and normalizes a board station number.
 * Returns null if the value is not a valid positive integer within allowed bounds.
 */
export function validateBoardNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isInteger(num)) return null;
  if (num < MIN_BOARD_NUMBER || num > MAX_BOARD_NUMBER) return null;
  return num;
}

export type StationOperationalState =
  | 'no_tournament'
  | 'unauthorized'
  | 'idle_station'
  | 'active_match';

export interface StationStateContext {
  hasActiveTournament: boolean;
  hasBoard: boolean;
  hasActiveMatch: boolean;
  isAuthorized: boolean;
}

/**
 * Resolves the operational lifecycle state of a venue board station.
 */
export function resolveStationState(ctx: StationStateContext): StationOperationalState {
  if (!ctx.hasActiveTournament || !ctx.hasBoard) {
    return 'no_tournament';
  }
  if (!ctx.isAuthorized) {
    return 'unauthorized';
  }
  if (ctx.hasActiveMatch) {
    return 'active_match';
  }
  return 'idle_station';
}

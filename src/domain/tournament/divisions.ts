export interface DivisionBoardConfig {
  /** If null or empty, boards are taken from the venue's shared dynamic pool */
  assignedBoards: number[] | null;
  /** Whether this division allows other divisions to use its assigned boards when it has no ready matches */
  allowFallback?: boolean;
}

export interface TournamentDivisionConfig {
  id?: string;
  name: string;
  gameMode: string;
  bracketType: string;
  legsToWin: number;
  maxPlayers: number;
  assignedBoards: number[] | null;
  isConsolation?: boolean;
  consolationSourceId?: string | null;
}

export const DIVISION_PRESETS = {
  OPEN: {
    key: 'open',
    defaultNameKey: 'divisionOpen',
    gameMode: '501',
    bracketType: 'single_elimination',
    legsToWin: 2,
    maxPlayers: 16,
  },
  WOMEN: {
    key: 'women',
    defaultNameKey: 'divisionWomen',
    gameMode: '501',
    bracketType: 'single_elimination',
    legsToWin: 2,
    maxPlayers: 16,
  },
  JUNIORS: {
    key: 'juniors',
    defaultNameKey: 'divisionJuniors',
    gameMode: '301',
    bracketType: 'single_elimination',
    legsToWin: 2,
    maxPlayers: 16,
  },
  LUCKY_LOSER: {
    key: 'lucky_loser',
    defaultNameKey: 'divisionLuckyLoser',
    gameMode: '301',
    bracketType: 'single_elimination',
    legsToWin: 2,
    maxPlayers: 16,
    isConsolation: true,
  },
} as const;

/**
 * Validates whether a specific physical board number can host a match for a division.
 * If assignedBoards is null or empty, the division can use any venue board (shared pool).
 */
export function isBoardEligibleForDivision(
  boardNumber: number,
  assignedBoards: number[] | null | undefined
): boolean {
  if (!assignedBoards || assignedBoards.length === 0) {
    return true; // Shared pool: eligible for all boards
  }
  return assignedBoards.includes(boardNumber);
}

/**
 * Given a list of active divisions and a physical board number,
 * returns the list of divisions that are explicitly assigned to this board,
 * or shared pool divisions if no division is explicitly assigned.
 */
export function resolveDivisionsForBoard(
  boardNumber: number,
  divisions: Array<{ id: string; assignedBoards: number[] | null | undefined }>
): string[] {
  const explicit = divisions.filter(
    (d) => d.assignedBoards && d.assignedBoards.includes(boardNumber)
  );

  if (explicit.length > 0) {
    return explicit.map((d) => d.id);
  }

  // If no division explicitly claims this board, it can take matches from any shared-pool division
  return divisions
    .filter((d) => !d.assignedBoards || d.assignedBoards.length === 0)
    .map((d) => d.id);
}

/**
 * Determines whether a player eliminated from a match is eligible
 * for automated transfer to a consolation (Lucky Loser) bracket.
 */
export function isEligibleForConsolation(params: {
  matchRound: number;
  phaseIndex: number;
  isMainTournament: boolean;
  hasConsolationEnabled: boolean;
}): boolean {
  if (!params.hasConsolationEnabled || !params.isMainTournament) {
    return false;
  }

  // In standard darts single elimination, losers of Round 1 flow into the consolation bracket
  return params.matchRound === 1 && params.phaseIndex === 0;
}

export type DivisionSemanticKey = 'open' | 'women' | 'juniors' | 'lucky_loser';

/**
 * Resolves semantic category key for standard tournament division names,
 * allowing UI layers to properly localize labels regardless of whether the
 * database stored English or Polish preset names.
 */
export function resolveDivisionSemanticKey(
  divisionName: string | null | undefined
): DivisionSemanticKey | null {
  if (!divisionName) return 'open';
  const lower = divisionName.trim().toLowerCase();
  if (
    lower === 'open' ||
    lower === 'main' ||
    lower === 'open / main' ||
    lower === 'open / główny' ||
    lower === 'główny' ||
    lower === 'glowny'
  ) {
    return 'open';
  }
  if (lower === 'women' || lower === 'kobiety') {
    return 'women';
  }
  if (lower === 'juniors' || lower === 'juniorzy') {
    return 'juniors';
  }
  if (
    lower === 'lucky loser' ||
    lower === 'lucky_loser' ||
    lower === 'turniej pocieszenia' ||
    lower === 'pocieszenia'
  ) {
    return 'lucky_loser';
  }
  return null;
}


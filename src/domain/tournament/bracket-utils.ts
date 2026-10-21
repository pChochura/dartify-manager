import { parseTournamentPhases } from './phases';

export interface BracketDimensions {
  playerCount: number;
  bracketSize: number;
  totalRounds: number;
  byes: number;
  competingInR1: number;
  matchesInR1: number;
}

export function getStartingScore(gameMode: string): number {
  if (gameMode === 'cricket') {
    return 0;
  }
  const parsed = parseInt(gameMode, 10);
  if (!isNaN(parsed) && parsed > 0) {
    return parsed;
  }
  return 501;
}

export function calculateBracketDimensions(playerCount: number): BracketDimensions {
  if (playerCount < 2) {
    throw new Error('At least 2 players are required to calculate a tournament bracket.');
  }

  const bracketSize = Math.pow(2, Math.ceil(Math.log2(playerCount)));
  const totalRounds = Math.log2(bracketSize);
  const byes = bracketSize - playerCount;
  const competingInR1 = playerCount - byes;
  const matchesInR1 = bracketSize / 2;

  return {
    playerCount,
    bracketSize,
    totalRounds,
    byes,
    competingInR1,
    matchesInR1,
  };
}

export function getBracketSeedOrder(size: number): number[] {
  if (size <= 1) return [1];
  const rounds = Math.log2(size) - 1;
  let seeds = [1, 2];

  for (let i = 0; i < rounds; i++) {
    const next: number[] = [];
    const sum = seeds.length * 2 + 1;
    for (const seed of seeds) {
      next.push(seed);
      next.push(sum - seed);
    }
    seeds = next;
  }

  return seeds;
}

export interface ResolveMatchGameModeParams {
  match?: {
    game_mode?: string | null;
    phase_index?: number | null;
  } | null;
  tournament?: {
    game_mode?: string | null;
    phases?: unknown;
  } | null;
  throws?: Array<{
    score_before?: number | null;
    round_number?: number | null;
  }> | null;
  overrideGameMode?: string | null;
}

export function resolveMatchGameMode(params: ResolveMatchGameModeParams): string {
  if (params.overrideGameMode && params.overrideGameMode.trim()) {
    return params.overrideGameMode.trim();
  }

  if (params.match?.game_mode === 'cricket') {
    return 'cricket';
  }

  // 1. If throws recorded for this match, infer from initial round_number 1 throw
  if (params.throws && params.throws.length > 0) {
    const round1Throw = params.throws.find(
      (th) => th.round_number === 1 && typeof th.score_before === 'number' && th.score_before > 0
    );
    if (round1Throw && round1Throw.score_before) {
      return String(round1Throw.score_before);
    }
    const maxBefore = Math.max(
      ...params.throws.map((th) => (typeof th.score_before === 'number' ? th.score_before : 0))
    );
    if (maxBefore > 0) {
      return String(maxBefore);
    }
  }

  // 2. Explicit match.game_mode if present
  if (params.match?.game_mode && params.match.game_mode.trim()) {
    return params.match.game_mode.trim();
  }

  // 3. Tournament phase gameMode if configured for this phase
  if (params.tournament?.phases && typeof params.match?.phase_index === 'number') {
    const phases = parseTournamentPhases(params.tournament.phases as Parameters<typeof parseTournamentPhases>[0]);
    const phase = phases[params.match.phase_index];
    if (phase?.gameMode && phase.gameMode.trim()) {
      return phase.gameMode.trim();
    }
  }

  // 4. Tournament base game_mode
  if (params.tournament?.game_mode && params.tournament.game_mode.trim()) {
    return params.tournament.game_mode.trim();
  }

  // 5. Default standard darts 501
  return '501';
}

export interface ResolveMatchLegsToWinParams {
  match?: {
    legs_to_win?: number | null;
    phase_index?: number | null;
    round?: number | null;
  } | null;
  tournament?: {
    legs_to_win?: number | null;
    phases?: unknown;
  } | null;
  overrideLegsToWin?: number | null;
}

export function resolveMatchLegsToWin(params: ResolveMatchLegsToWinParams): number {
  if (params.overrideLegsToWin && params.overrideLegsToWin > 0) {
    return params.overrideLegsToWin;
  }
  if (params.match?.legs_to_win && params.match.legs_to_win > 0) {
    return params.match.legs_to_win;
  }
  if (params.tournament?.phases && typeof params.match?.phase_index === 'number') {
    const phases = parseTournamentPhases(params.tournament.phases as Parameters<typeof parseTournamentPhases>[0]);
    const phase = phases[params.match.phase_index];
    if (phase) {
      if (typeof params.match?.round === 'number' && phase.roundLegsToWin?.[params.match.round]) {
        return phase.roundLegsToWin[params.match.round];
      }
      if (phase.legsToWin && phase.legsToWin > 0) {
        return phase.legsToWin;
      }
    }
  }
  if (params.tournament?.legs_to_win && params.tournament.legs_to_win > 0) {
    return params.tournament.legs_to_win;
  }
  return 2;
}

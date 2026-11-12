import { parseTournamentPhases } from './phases';
import { isCricketMode } from '@/domain/match/cricket-engine';

export interface BracketDimensions {
  playerCount: number;
  bracketSize: number;
  totalRounds: number;
  byes: number;
  competingInR1: number;
  matchesInR1: number;
}

export function getStartingScore(gameMode: string): number {
  if (isCricketMode(gameMode)) {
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
    round?: number | null;
  } | null;
  tournament?: {
    game_mode?: string | null;
    phases?: unknown;
  } | null;
  throws?: Array<{
    score_before?: number | null;
    scoreBefore?: number | null;
    round_number?: number | null;
    roundNumber?: number | null;
  }> | null;
  overrideGameMode?: string | null;
}

export function resolveMatchGameMode(params: ResolveMatchGameModeParams): string {
  if (params.overrideGameMode && params.overrideGameMode.trim()) {
    return params.overrideGameMode.trim();
  }

  // 1. Explicit match cricket
  if (isCricketMode(params.match?.game_mode)) {
    return params.match!.game_mode!.trim();
  }

  // 2. Tournament phase gameMode if configured for this phase / round
  if (params.tournament?.phases && typeof params.match?.phase_index === 'number') {
    const phases = parseTournamentPhases(params.tournament.phases as Parameters<typeof parseTournamentPhases>[0]);
    const phase = phases[params.match.phase_index];
    const roundMode = typeof params.match?.round === 'number'
      ? phase?.roundGameModes?.[params.match.round]
      : undefined;
    if (roundMode && roundMode.trim()) {
      return roundMode.trim();
    }
    if (phase?.gameMode && phase.gameMode.trim()) {
      return phase.gameMode.trim();
    }
  }

  // 3. Tournament base game_mode is cricket
  if (isCricketMode(params.tournament?.game_mode)) {
    return params.tournament!.game_mode!.trim();
  }

  // 4. Any throw contains cricketDarts -> cricket
  if (
    params.throws &&
    params.throws.some(
      (th) => 'cricketDarts' in th && Boolean((th as { cricketDarts?: unknown }).cricketDarts)
    )
  ) {
    return 'cricket';
  }

  // 5. If throws recorded for this match, infer from initial round_number 1 throw (X01 modes >= 101)
  if (params.throws && params.throws.length > 0) {
    const round1Throw = params.throws.find(
      (th) =>
        (th.round_number === 1 || th.roundNumber === 1) &&
        typeof (th.score_before ?? th.scoreBefore) === 'number' &&
        (th.score_before ?? th.scoreBefore)! >= 101
    );
    if (round1Throw) {
      const score = round1Throw.score_before ?? round1Throw.scoreBefore;
      if (score && score >= 101) return String(score);
    }
    const maxBefore = Math.max(
      ...params.throws.map((th) => {
        const score = th.score_before ?? th.scoreBefore;
        return typeof score === 'number' ? score : 0;
      })
    );
    if (maxBefore >= 101) {
      return String(maxBefore);
    }
  }

  // 6. Explicit match.game_mode if present
  if (params.match?.game_mode && params.match.game_mode.trim()) {
    return params.match.game_mode.trim();
  }

  // 7. Tournament base game_mode
  if (params.tournament?.game_mode && params.tournament.game_mode.trim()) {
    return params.tournament.game_mode.trim();
  }

  // 8. Default standard darts 501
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

export interface DoubleEliminationRoundPreview {
  roundNumber: number;
  roundName: string;
  roundTitleKey?: 'round' | 'round1' | 'quarterfinals' | 'semifinals' | 'final' | 'resetFinal';
  matchesCount: number;
}

export interface DoubleEliminationStructure {
  bracketSize: number;
  totalMatches: number;
  totalRounds: number;
  rounds: DoubleEliminationRoundPreview[];
}

/**
 * Calculates the exact matches, rounds breakdown and total count for double elimination,
 * matching phase-engine.ts for both cutoff mode and full double elimination.
 */
export function calculateDoubleEliminationStructure(
  bracketSize: number,
  singleEliminationCutoff: boolean = true
): DoubleEliminationStructure {
  const size = Math.max(2, bracketSize);
  const isCutoff = singleEliminationCutoff !== false;

  // If cutoff is disabled or size is 2, it is full double elimination
  if (!isCutoff || size === 2) {
    if (size === 2) {
      return {
        bracketSize: 2,
        totalMatches: 4,
        totalRounds: 3,
        rounds: [
          { roundNumber: 1, roundName: 'Round 1', roundTitleKey: 'round1', matchesCount: 2 },
          { roundNumber: 2, roundName: 'Final', roundTitleKey: 'final', matchesCount: 1 },
          { roundNumber: 3, roundName: 'Grand Final Reset', roundTitleKey: 'resetFinal', matchesCount: 1 },
        ],
      };
    }

    const fullWinnersRounds = Math.log2(size);
    const totalRounds = fullWinnersRounds + 2;
    const rounds: DoubleEliminationRoundPreview[] = [];
    let totalMatches = 0;

    for (let r = 1; r < fullWinnersRounds; r++) {
      const matchesInRound = Math.floor(size / Math.pow(2, r - 1));
      rounds.push({
        roundNumber: r,
        roundName: `Round ${r}`,
        roundTitleKey: r === 1 ? 'round1' : 'round',
        matchesCount: matchesInRound,
      });
      totalMatches += matchesInRound;
    }

    // Winners Final round
    rounds.push({
      roundNumber: fullWinnersRounds,
      roundName: `Round ${fullWinnersRounds}`,
      roundTitleKey: fullWinnersRounds === 2 ? 'semifinals' : 'round',
      matchesCount: 1,
    });
    totalMatches += 1;

    // Grand Final
    rounds.push({
      roundNumber: fullWinnersRounds + 1,
      roundName: 'Final',
      roundTitleKey: 'final',
      matchesCount: 1,
    });
    totalMatches += 1;

    // Reset Final
    rounds.push({
      roundNumber: fullWinnersRounds + 2,
      roundName: 'Grand Final Reset',
      roundTitleKey: 'resetFinal',
      matchesCount: 1,
    });
    totalMatches += 1;

    return {
      bracketSize: size,
      totalMatches,
      totalRounds,
      rounds,
    };
  }

  // Double Elimination with Single Elimination Cutoff (Top 8 / QF)
  const cutoffTarget = Math.min(8, Math.max(2, size / 2));
  const wbQualifiersCount = cutoffTarget / 2;
  const wbPrelimRounds = Math.log2(size / wbQualifiersCount);
  const knockoutRounds = Math.log2(cutoffTarget);
  const totalRounds = wbPrelimRounds + knockoutRounds;
  const rounds: DoubleEliminationRoundPreview[] = [];
  let totalMatches = 0;

  // Prelim rounds with both WB and LB
  for (let r = 1; r < wbPrelimRounds; r++) {
    const matchesInRound = Math.floor(size / Math.pow(2, r - 1));
    rounds.push({
      roundNumber: r,
      roundName: `Round ${r}`,
      roundTitleKey: r === 1 ? 'round1' : 'round',
      matchesCount: matchesInRound,
    });
    totalMatches += matchesInRound;
  }

  // Last prelim round (Winners advancing to knockout)
  rounds.push({
    roundNumber: wbPrelimRounds,
    roundName: `Round ${wbPrelimRounds}`,
    roundTitleKey: 'round',
    matchesCount: wbQualifiersCount,
  });
  totalMatches += wbQualifiersCount;

  // Single elimination knockout rounds
  for (let k = 1; k <= knockoutRounds; k++) {
    const roundNumber = wbPrelimRounds + k;
    const matchCount = Math.floor(cutoffTarget / Math.pow(2, k));
    const fromEnd = knockoutRounds - k + 1;
    let roundTitleKey: DoubleEliminationRoundPreview['roundTitleKey'] = 'round';
    let roundName = `Round ${roundNumber}`;
    if (fromEnd === 1) {
      roundTitleKey = 'final';
      roundName = 'Final';
    } else if (fromEnd === 2) {
      roundTitleKey = 'semifinals';
      roundName = 'Semifinals';
    } else if (fromEnd === 3) {
      roundTitleKey = 'quarterfinals';
      roundName = 'Quarterfinals';
    }
    rounds.push({
      roundNumber,
      roundName,
      roundTitleKey,
      matchesCount: matchCount,
    });
    totalMatches += matchCount;
  }

  return {
    bracketSize: size,
    totalMatches,
    totalRounds,
    rounds,
  };
}

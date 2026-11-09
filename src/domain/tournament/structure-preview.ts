import { calculateBracketDimensions, calculateDoubleEliminationStructure } from './bracket-utils';
import type { TournamentPhase, TournamentPhaseFormat } from './phases';

export interface GroupPreview {
  index: number;
  letter?: string;
  name: string;
  size: number;
  qualifiersCount: number;
  matchesCount: number;
}

export type EliminationRoundKey =
  | 'final'
  | 'semifinals'
  | 'quarterfinals'
  | 'round1'
  | 'round'
  | 'resetFinal';

export interface RoundPreview {
  roundNumber: number;
  roundName: string;
  roundTitleKey?: EliminationRoundKey;
  matchesCount: number;
}

export interface StagePreview {
  phaseIndex: number;
  name: string;
  format: TournamentPhaseFormat;
  gameMode: string;
  legsToWin: number;
  hasGroupReferees: boolean;
  incomingPlayers: number;
  advancingPlayers: number;
  wildcardCount?: number;
  totalMatches: number;
  groups?: GroupPreview[];
  bracket?: {
    bracketSize: number;
    totalRounds: number;
    byes: number;
    rounds: RoundPreview[];
  };
}

export interface PacingMetrics {
  totalMatches: number;
  boardsCount: number;
  estimatedRounds: number;
  estimatedMinutes: number;
}

export interface StructureWarning {
  code: 'tooManyGroups' | 'minEliminationPlayers';
  phaseIndex: number;
  params: Record<string, string | number>;
  message: string;
}

export interface StructurePreview {
  stages: StagePreview[];
  pacing: PacingMetrics;
  warnings: StructureWarning[];
}

export interface StructurePreviewInput {
  playerCount: number;
  boardsCount: number;
  phases: TournamentPhase[];
  baseGameMode?: string;
  baseLegsToWin?: number;
  tournamentHasGroupReferees?: boolean;
}

function getEliminationRoundInfo(roundIndex: number, totalRounds: number): {
  roundName: string;
  roundTitleKey: EliminationRoundKey;
} {
  const fromEnd = totalRounds - roundIndex;
  if (fromEnd === 1) return { roundName: 'Final', roundTitleKey: 'final' };
  if (fromEnd === 2) return { roundName: 'Semifinals', roundTitleKey: 'semifinals' };
  if (fromEnd === 3) return { roundName: 'Quarterfinals', roundTitleKey: 'quarterfinals' };
  if (roundIndex === 0) return { roundName: 'Round 1', roundTitleKey: 'round1' };
  return { roundName: `Round ${roundIndex + 1}`, roundTitleKey: 'round' };
}

/**
 * Computes a pure structure preview model for live visualization during tournament creation or editing.
 */
export function calculateStructurePreview(input: StructurePreviewInput): StructurePreview {
  const {
    playerCount,
    boardsCount,
    phases,
    baseGameMode = '501',
    baseLegsToWin = 2,
    tournamentHasGroupReferees = true,
  } = input;

  const warnings: StructureWarning[] = [];
  const stages: StagePreview[] = [];
  let currentIncomingPlayers = Math.max(2, playerCount);

  let grandTotalMatches = 0;
  let weightedLegsSum = 0;

  for (let phaseIndex = 0; phaseIndex < phases.length; phaseIndex++) {
    const phase = phases[phaseIndex];
    if (!phase) continue;
    const format = phase.format;
    const gameMode = phase.gameMode || baseGameMode;
    const legsToWin = phase.legsToWin || baseLegsToWin;
    const hasGroupReferees = phase.hasGroupReferees ?? tournamentHasGroupReferees;

    if (format === 'groups' || format === 'round_robin') {
      const groupCount = format === 'round_robin' ? 1 : Math.max(1, phase.groupCount);
      const qualifiersPerGroup = Math.max(1, phase.qualifiersPerGroup);

      if (groupCount > Math.floor(currentIncomingPlayers / 2)) {
        warnings.push({
          code: 'tooManyGroups',
          phaseIndex,
          params: {
            phase: phaseIndex + 1,
            groups: groupCount,
            players: currentIncomingPlayers,
          },
          message: `Phase ${phaseIndex + 1}: Too many groups (${groupCount}) for ${currentIncomingPlayers} players. Each group must have at least 2 players.`,
        });
      }

      // Distribute incoming players across groups
      const groups: GroupPreview[] = [];
      const baseGroupSize = Math.floor(currentIncomingPlayers / groupCount);
      const remainder = currentIncomingPlayers % groupCount;

      let phaseMatches = 0;
      let totalQualifiers = 0;

      for (let g = 0; g < groupCount; g++) {
        const size = baseGroupSize + (g < remainder ? 1 : 0);
        const isLarger = remainder > 0 && size > baseGroupSize;
        const qCount = isLarger && phase.extraQualifierForLargerGroups
          ? qualifiersPerGroup + 1
          : qualifiersPerGroup;
        const qualifiers = Math.min(size, qCount);
        const groupMatches = size >= 2 ? (size * (size - 1)) / 2 : 0;
        phaseMatches += groupMatches;
        totalQualifiers += qualifiers;

        const groupLetter = String.fromCharCode(65 + (g % 26)) + (g >= 26 ? Math.floor(g / 26) : '');
        groups.push({
          index: g + 1,
          letter: groupLetter,
          name: format === 'round_robin' ? 'Round Robin' : `Group ${groupLetter}`,
          size,
          qualifiersCount: qualifiers,
          matchesCount: groupMatches,
        });
      }

      const wildcardCount = Math.max(0, phase.wildcardCount || 0);
      const advancingPlayers = totalQualifiers + wildcardCount;
      grandTotalMatches += phaseMatches;
      weightedLegsSum += phaseMatches * legsToWin;

      stages.push({
        phaseIndex,
        name: phase.name || (format === 'round_robin' ? 'Round Robin' : 'Group Stage'),
        format,
        gameMode,
        legsToWin,
        hasGroupReferees,
        incomingPlayers: currentIncomingPlayers,
        advancingPlayers,
        wildcardCount,
        totalMatches: phaseMatches,
        groups,
      });

      currentIncomingPlayers = advancingPlayers;
    } else {
      // Elimination phases
      if (currentIncomingPlayers < 2) {
        warnings.push({
          code: 'minEliminationPlayers',
          phaseIndex,
          params: {
            phase: phaseIndex + 1,
          },
          message: `Phase ${phaseIndex + 1}: At least 2 players required for an elimination bracket.`,
        });
      }

      const dimensions = currentIncomingPlayers >= 2
        ? calculateBracketDimensions(currentIncomingPlayers)
        : { bracketSize: 2, totalRounds: 1, byes: 0, competingInR1: 2, matchesInR1: 1 };

      const rounds: RoundPreview[] = [];
      let roundMatches = dimensions.bracketSize / 2;
      let phaseMatches = 0;

      if (format === 'single_elimination') {
        for (let r = 0; r < dimensions.totalRounds; r++) {
          const roundNumber = r + 1;
          const rMatches = Math.max(1, roundMatches);
          const roundInfo = getEliminationRoundInfo(r, dimensions.totalRounds);
          const rLegs = phase.roundLegsToWin?.[roundNumber] ?? legsToWin;
          rounds.push({
            roundNumber,
            roundName: roundInfo.roundName,
            roundTitleKey: roundInfo.roundTitleKey,
            matchesCount: rMatches,
          });
          phaseMatches += rMatches;
          weightedLegsSum += rMatches * rLegs;
          roundMatches = Math.floor(roundMatches / 2);
        }

        if (phase.hasThirdPlaceMatch && dimensions.totalRounds >= 2) {
          const finalRoundNumber = dimensions.totalRounds;
          const finalRoundLegs = phase.roundLegsToWin?.[finalRoundNumber] ?? legsToWin;
          phaseMatches += 1;
          weightedLegsSum += 1 * finalRoundLegs;
          if (rounds.length > 0) {
            rounds[rounds.length - 1].matchesCount += 1;
          }
        }

        grandTotalMatches += phaseMatches;
      } else {
        const isCutoff = phase.singleEliminationCutoff !== false;
        const deStructure = calculateDoubleEliminationStructure(dimensions.bracketSize, isCutoff);
        phaseMatches = deStructure.totalMatches;
        const hasPlayoff = Boolean(isCutoff && phase.hasThirdPlaceMatch && dimensions.bracketSize >= 4);

        for (const deRound of deStructure.rounds) {
          const rLegs = phase.roundLegsToWin?.[deRound.roundNumber] ?? legsToWin;
          rounds.push({
            roundNumber: deRound.roundNumber,
            roundName: deRound.roundName,
            roundTitleKey: deRound.roundTitleKey,
            matchesCount: deRound.matchesCount,
          });
          weightedLegsSum += deRound.matchesCount * rLegs;
        }

        if (hasPlayoff && rounds.length > 0) {
          phaseMatches += 1;
          const finalRoundNumber = rounds[rounds.length - 1].roundNumber;
          const finalRoundLegs = phase.roundLegsToWin?.[finalRoundNumber] ?? legsToWin;
          weightedLegsSum += 1 * finalRoundLegs;
          rounds[rounds.length - 1].matchesCount += 1;
        }

        grandTotalMatches += phaseMatches;
      }

      stages.push({
        phaseIndex,
        name: phase.name || (format === 'double_elimination' ? 'Double Elimination' : 'Single Elimination'),
        format,
        gameMode,
        legsToWin,
        hasGroupReferees,
        incomingPlayers: currentIncomingPlayers,
        advancingPlayers: 1,
        totalMatches: phaseMatches,
        bracket: {
          bracketSize: dimensions.bracketSize,
          totalRounds: format === 'double_elimination' ? rounds.length : dimensions.totalRounds,
          byes: dimensions.byes,
          rounds,
        },
      });

      currentIncomingPlayers = 1;
    }
  }

  const effectiveBoards = Math.max(1, boardsCount);
  const estimatedRounds = Math.ceil(grandTotalMatches / effectiveBoards);
  const avgLegs = grandTotalMatches > 0 ? weightedLegsSum / grandTotalMatches : baseLegsToWin;
  // Estimated minutes: ~3.5 min per leg + 2 min changeover
  const minutesPerMatch = Math.round(avgLegs * 3.5 + 2);
  const estimatedMinutes = estimatedRounds * minutesPerMatch;

  return {
    stages,
    pacing: {
      totalMatches: grandTotalMatches,
      boardsCount: effectiveBoards,
      estimatedRounds,
      estimatedMinutes,
    },
    warnings,
  };
}

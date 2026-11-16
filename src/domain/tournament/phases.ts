import type { Json } from '@/types/database';
import { isCricketMode } from '@/domain/match/cricket-engine';

export type TournamentPhaseFormat =
  | 'groups'
  | 'single_elimination'
  | 'double_elimination'
  | 'round_robin';

export interface TournamentPhase {
  name: string;
  format: TournamentPhaseFormat;
  gameMode: string | null;
  legsToWin: number | null;
  groupCount: number;
  qualifiersPerGroup: number;
  extraQualifierForLargerGroups?: boolean;
  wildcardCount?: number;
  manualAdvancementReview?: boolean;
  roundLegsToWin?: Record<number, number> | null;
  roundGameModes?: Record<number, string> | null;
  hasGroupReferees?: boolean | null;
  singleEliminationCutoff?: boolean;
  hasThirdPlaceMatch?: boolean;
}

const validFormats = new Set<TournamentPhaseFormat>([
  'groups',
  'single_elimination',
  'double_elimination',
  'round_robin',
]);

export function isValidGameMode(mode: unknown): boolean {
  if (typeof mode !== 'string') return false;
  const trimmed = mode.trim();
  if (isCricketMode(trimmed)) return true;
  const num = parseInt(trimmed, 10);
  return !isNaN(num) && num >= 101 && num <= 9999 && String(num) === trimmed;
}

export function recommendGroupCount(playerCount: number): number {
  if (playerCount < 2) return 1;
  if (playerCount < 4) return 1;
  const nearestPowerOfTwo = 2 ** Math.round(Math.log2(playerCount / 4));
  return Math.min(Math.floor(playerCount / 2), Math.max(1, nearestPowerOfTwo));
}

export function createTournamentPhase(
  format: TournamentPhaseFormat,
  playerCount: number,
  index: number
): TournamentPhase {
  const names: Record<TournamentPhaseFormat, string> = {
    groups: 'Groups',
    single_elimination: 'Single elimination',
    double_elimination: 'Double elimination',
    round_robin: 'Round robin',
  };

  return {
    name: `${names[format]} ${index + 1}`,
    format,
    gameMode: null,
    legsToWin: null,
    groupCount: recommendGroupCount(playerCount),
    qualifiersPerGroup: Math.min(2, Math.max(1, Math.floor(playerCount / recommendGroupCount(playerCount)))),
    extraQualifierForLargerGroups: false,
    wildcardCount: 0,
    manualAdvancementReview: false,
    roundLegsToWin: null,
    roundGameModes: null,
    hasGroupReferees: format === 'groups' || format === 'round_robin' ? true : null,
    singleEliminationCutoff: format === 'double_elimination' ? true : undefined,
    hasThirdPlaceMatch: format === 'round_robin' ? false : true,
  };
}

export interface GroupDistribution {
  groupSizes: number[];
  largerGroupsCount: number;
  smallerGroupsCount: number;
  largerSize: number;
  smallerSize: number;
  totalQualifiers: number;
}

export function getGroupDistribution(
  playerCount: number,
  groupCount: number,
  qualifiersPerGroup: number,
  extraQualifierForLargerGroups = false
): GroupDistribution {
  const safeCount = Math.max(1, groupCount);
  const safePlayers = Math.max(0, playerCount);
  const baseSize = Math.floor(safePlayers / safeCount);
  const remainder = safePlayers % safeCount;

  const groupSizes: number[] = [];
  for (let i = 0; i < safeCount; i++) {
    groupSizes.push(baseSize + (i < remainder ? 1 : 0));
  }

  const largerGroupsCount = remainder;
  const smallerGroupsCount = safeCount - remainder;
  const largerSize = baseSize + 1;
  const smallerSize = baseSize;

  let totalQualifiers = 0;
  for (const size of groupSizes) {
    if (size === 0) continue;
    const isLarger = remainder > 0 && size > smallerSize;
    const q = isLarger && extraQualifierForLargerGroups
      ? Math.min(size, qualifiersPerGroup + 1)
      : Math.min(size, qualifiersPerGroup);
    totalQualifiers += q;
  }

  return {
    groupSizes,
    largerGroupsCount,
    smallerGroupsCount,
    largerSize,
    smallerSize,
    totalQualifiers: Math.max(2, totalQualifiers),
  };
}

export type EliminationRoundKey = 'final' | 'semifinals' | 'quarterfinals' | 'round1' | 'round';

export interface EliminationRoundInfo {
  roundNumber: number;
  roundTitleKey: EliminationRoundKey;
  roundNameFallback: string;
  roundIndexFromEnd: number;
  matchesCount: number;
}

export function getEliminationRounds(advancingPlayers: number): EliminationRoundInfo[] {
  const count = Math.max(2, advancingPlayers);
  const bracketSize = Math.pow(2, Math.ceil(Math.log2(count)));
  const totalRounds = Math.max(1, Math.round(Math.log2(bracketSize)));

  const rounds: EliminationRoundInfo[] = [];
  for (let roundNumber = 1; roundNumber <= totalRounds; roundNumber++) {
    const fromEnd = totalRounds - roundNumber + 1;
    let roundTitleKey: EliminationRoundKey = 'round';
    let roundNameFallback = `Round ${roundNumber}`;

    if (fromEnd === 1) {
      roundTitleKey = 'final';
      roundNameFallback = 'Final';
    } else if (fromEnd === 2) {
      roundTitleKey = 'semifinals';
      roundNameFallback = 'Semifinals';
    } else if (fromEnd === 3) {
      roundTitleKey = 'quarterfinals';
      roundNameFallback = 'Quarterfinals';
    } else if (roundNumber === 1) {
      roundTitleKey = 'round1';
      roundNameFallback = 'Round 1';
    }

    const matchesCount = bracketSize / Math.pow(2, roundNumber);
    rounds.push({
      roundNumber,
      roundTitleKey,
      roundNameFallback,
      roundIndexFromEnd: fromEnd,
      matchesCount,
    });
  }
  return rounds;
}

export function createDefaultTournamentPhases(
  format: TournamentPhaseFormat,
  playerCount: number
): TournamentPhase[] {
  const initial = createTournamentPhase(format, playerCount, 0);
  if (format === 'groups' || format === 'round_robin') {
    return [
      initial,
      createTournamentPhase('single_elimination', playerCount, 1),
    ];
  }
  return [initial];
}

export type PhaseNameResolution =
  | { kind: 'format'; format: TournamentPhaseFormat; number?: number }
  | { kind: 'phase'; number: number }
  | { kind: 'custom'; name: string };

const DEFAULT_PHASE_PATTERNS = [
  // format keys
  'single_elimination',
  'double_elimination',
  'round_robin',
  'groups',
  // English defaults
  'single elimination',
  'double elimination',
  'round robin',
  'round robin (groups)',
  'group stage',
  'groups stage',
  'groups',
  'group stage + knockout',
  'group + knockout',
  // Polish defaults
  'pojedyncza eliminacja',
  'pojedyncza eliminacja (pucharowy)',
  'podwójna eliminacja',
  'każdy z każdym',
  'każdy z każdym (grupowy)',
  'faza grupowa',
  'faza grupowa + pucharowa',
  'grupy',
];

export function isDefaultPhaseName(
  name: string | null | undefined,
  format?: TournamentPhaseFormat | null
): boolean {
  if (!name || !name.trim()) return true;
  const normalized = name.trim().toLowerCase();

  if (DEFAULT_PHASE_PATTERNS.includes(normalized)) return true;

  if (
    /^(single elimination|double elimination|round robin|groups?|group stage|groups stage|group stage \+ knockout|group \+ knockout|faza grupowa|faza grupowa \+ pucharowa|pojedyncza eliminacja|podwójna eliminacja|każdy z każdym|phase|faza)(\s*\(.*?\))?\s*\d*$/i.test(
      normalized
    )
  ) {
    return true;
  }

  if (format && normalized === format.toLowerCase()) return true;

  return false;
}

export function resolvePhaseSemanticName(phase?: {
  name?: string | null;
  format?: TournamentPhaseFormat | null;
} | null): PhaseNameResolution {
  if (!phase) {
    return {
      kind: 'format',
      format: 'single_elimination',
    };
  }

  const format = phase.format || 'single_elimination';
  const name = phase.name?.trim();
  if (!name) {
    return {
      kind: 'format',
      format,
    };
  }

  const phaseNumMatch = name.match(/^(?:phase|faza)\s*(\d+)$/i);
  if (phaseNumMatch) {
    return {
      kind: 'phase',
      number: parseInt(phaseNumMatch[1], 10),
    };
  }

  if (isDefaultPhaseName(name, format)) {
    const matchNumber = name.match(/\d+$/);
    return {
      kind: 'format',
      format,
      number: matchNumber ? parseInt(matchNumber[0], 10) : undefined,
    };
  }

  return {
    kind: 'custom',
    name,
  };
}

export function parseTournamentPhases(value: Json | null | undefined): TournamentPhase[] {
  let raw = value;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];

  return raw.flatMap((item, index) => {
    if (
      item === null ||
      typeof item !== 'object' ||
      Array.isArray(item) ||
      typeof item.name !== 'string' ||
      typeof item.format !== 'string' ||
      !validFormats.has(item.format as TournamentPhaseFormat)
    ) {
      return [];
    }

    const phase: TournamentPhase = {
      ...createTournamentPhase(item.format as TournamentPhaseFormat, 16, index),
      name: item.name.trim() || `Phase ${index + 1}`,
    };

    if (isValidGameMode(item.gameMode)) {
      phase.gameMode = (item.gameMode as string).trim();
    }
    if (typeof item.legsToWin === 'number' && Number.isInteger(item.legsToWin) && item.legsToWin >= 1 && item.legsToWin <= 21) {
      phase.legsToWin = item.legsToWin;
    }
    if (typeof item.groupCount === 'number' && Number.isInteger(item.groupCount) && item.groupCount >= 1 && item.groupCount <= 32) {
      phase.groupCount = item.groupCount;
    }
    if (typeof item.qualifiersPerGroup === 'number' && Number.isInteger(item.qualifiersPerGroup) && item.qualifiersPerGroup >= 1 && item.qualifiersPerGroup <= 32) {
      phase.qualifiersPerGroup = item.qualifiersPerGroup;
    }
    if (typeof item.extraQualifierForLargerGroups === 'boolean') {
      phase.extraQualifierForLargerGroups = item.extraQualifierForLargerGroups;
    }
    if (typeof item.wildcardCount === 'number' && Number.isInteger(item.wildcardCount) && item.wildcardCount >= 0 && item.wildcardCount <= 32) {
      phase.wildcardCount = item.wildcardCount;
    }
    if (typeof item.manualAdvancementReview === 'boolean') {
      phase.manualAdvancementReview = item.manualAdvancementReview;
    }
    if (item.roundLegsToWin && typeof item.roundLegsToWin === 'object' && !Array.isArray(item.roundLegsToWin)) {
      const parsedRounds: Record<number, number> = {};
      for (const [key, val] of Object.entries(item.roundLegsToWin as Record<string, unknown>)) {
        const roundNum = Number(key);
        const legsNum = Number(val);
        if (Number.isInteger(roundNum) && roundNum >= 1 && Number.isInteger(legsNum) && legsNum >= 1 && legsNum <= 21) {
          parsedRounds[roundNum] = legsNum;
        }
      }
      if (Object.keys(parsedRounds).length > 0) {
        phase.roundLegsToWin = parsedRounds;
      }
    }
    if (item.roundGameModes && typeof item.roundGameModes === 'object' && !Array.isArray(item.roundGameModes)) {
      const parsedModes: Record<number, string> = {};
      for (const [key, val] of Object.entries(item.roundGameModes as Record<string, unknown>)) {
        const roundNum = Number(key);
        if (Number.isInteger(roundNum) && roundNum >= 1 && isValidGameMode(val)) {
          parsedModes[roundNum] = String(val).trim();
        }
      }
      if (Object.keys(parsedModes).length > 0) {
        phase.roundGameModes = parsedModes;
      }
    }
    if (typeof item.hasGroupReferees === 'boolean') {
      phase.hasGroupReferees = item.hasGroupReferees;
    }
    if (typeof item.singleEliminationCutoff === 'boolean') {
      phase.singleEliminationCutoff = item.singleEliminationCutoff;
    } else if (item.format === 'double_elimination') {
      phase.singleEliminationCutoff = true;
    }
    if (typeof item.hasThirdPlaceMatch === 'boolean') {
      phase.hasThirdPlaceMatch = item.hasThirdPlaceMatch;
    }

    return [phase];
  });
}

export function serializeTournamentPhases(phases: TournamentPhase[]): Json {
  return phases.map((phase) => ({
    name: phase.name.trim(),
    format: phase.format,
    gameMode: phase.gameMode,
    legsToWin: phase.legsToWin,
    groupCount: phase.groupCount,
    qualifiersPerGroup: phase.qualifiersPerGroup,
    extraQualifierForLargerGroups: Boolean(phase.extraQualifierForLargerGroups),
    wildcardCount: typeof phase.wildcardCount === 'number' ? phase.wildcardCount : 0,
    manualAdvancementReview: Boolean(phase.manualAdvancementReview),
    roundLegsToWin: phase.roundLegsToWin ?? null,
    roundGameModes: phase.roundGameModes ?? null,
    hasGroupReferees: typeof phase.hasGroupReferees === 'boolean' ? phase.hasGroupReferees : null,
    singleEliminationCutoff: typeof phase.singleEliminationCutoff === 'boolean' ? phase.singleEliminationCutoff : (phase.format === 'double_elimination' ? true : undefined),
    hasThirdPlaceMatch: typeof phase.hasThirdPlaceMatch === 'boolean' ? phase.hasThirdPlaceMatch : undefined,
  }));
}

export function validateTournamentPhases(value: unknown): TournamentPhase[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 8) return null;

  const phases: TournamentPhase[] = [];
  for (let index = 0; index < value.length; index++) {
    const item = value[index];
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const phase = item as Record<string, unknown>;
    if (
      typeof phase.name !== 'string' ||
      phase.name.trim().length < 1 ||
      phase.name.trim().length > 40 ||
      typeof phase.format !== 'string' ||
      !validFormats.has(phase.format as TournamentPhaseFormat)
    ) {
      return null;
    }
    if (
      phase.gameMode !== null &&
      phase.gameMode !== undefined &&
      !isValidGameMode(phase.gameMode)
    ) {
      return null;
    }
    if (
      phase.legsToWin !== null &&
      phase.legsToWin !== undefined &&
      (!Number.isInteger(phase.legsToWin) || Number(phase.legsToWin) < 1 || Number(phase.legsToWin) > 21)
    ) {
      return null;
    }
    if (
      !Number.isInteger(phase.groupCount) ||
      Number(phase.groupCount) < 1 ||
      Number(phase.groupCount) > 32 ||
      !Number.isInteger(phase.qualifiersPerGroup) ||
      Number(phase.qualifiersPerGroup) < 1 ||
      Number(phase.qualifiersPerGroup) > 32
    ) {
      return null;
    }
    let validatedRoundLegs: Record<number, number> | null = null;
    if (phase.roundLegsToWin && typeof phase.roundLegsToWin === 'object' && !Array.isArray(phase.roundLegsToWin)) {
      validatedRoundLegs = {};
      for (const [key, val] of Object.entries(phase.roundLegsToWin as Record<string, unknown>)) {
        const roundNum = Number(key);
        const legsNum = Number(val);
        if (Number.isInteger(roundNum) && roundNum >= 1 && Number.isInteger(legsNum) && legsNum >= 1 && legsNum <= 21) {
          validatedRoundLegs[roundNum] = legsNum;
        }
      }
      if (Object.keys(validatedRoundLegs).length === 0) validatedRoundLegs = null;
    }
    let validatedRoundModes: Record<number, string> | null = null;
    if (phase.roundGameModes && typeof phase.roundGameModes === 'object' && !Array.isArray(phase.roundGameModes)) {
      validatedRoundModes = {};
      for (const [key, val] of Object.entries(phase.roundGameModes as Record<string, unknown>)) {
        const roundNum = Number(key);
        if (Number.isInteger(roundNum) && roundNum >= 1 && isValidGameMode(val)) {
          validatedRoundModes[roundNum] = String(val).trim();
        }
      }
      if (Object.keys(validatedRoundModes).length === 0) validatedRoundModes = null;
    }
    if (
      phase.hasGroupReferees !== null &&
      phase.hasGroupReferees !== undefined &&
      typeof phase.hasGroupReferees !== 'boolean'
    ) {
      return null;
    }
    phases.push({
      name: phase.name.trim(),
      format: phase.format as TournamentPhaseFormat,
      gameMode: (phase.gameMode as string | null | undefined) ? String(phase.gameMode).trim() : null,
      legsToWin: (phase.legsToWin as number | null | undefined) ?? null,
      groupCount: Number(phase.groupCount),
      qualifiersPerGroup: Number(phase.qualifiersPerGroup),
      extraQualifierForLargerGroups: Boolean(phase.extraQualifierForLargerGroups),
      wildcardCount: typeof phase.wildcardCount === 'number' && Number.isInteger(phase.wildcardCount) && phase.wildcardCount >= 0 ? phase.wildcardCount : 0,
      manualAdvancementReview: Boolean(phase.manualAdvancementReview),
      roundLegsToWin: validatedRoundLegs,
      roundGameModes: validatedRoundModes,
      hasGroupReferees: typeof phase.hasGroupReferees === 'boolean' ? phase.hasGroupReferees : null,
      singleEliminationCutoff: phase.format === 'double_elimination'
        ? (phase.singleEliminationCutoff !== undefined ? Boolean(phase.singleEliminationCutoff) : true)
        : undefined,
      hasThirdPlaceMatch: typeof phase.hasThirdPlaceMatch === 'boolean' ? phase.hasThirdPlaceMatch : undefined,
    });
  }

  if (phases.length === 0) return null;

  if (phases[0].format === 'groups' || phases[0].format === 'round_robin') {
    if (phases.length < 2) return null;
  }
  if (phases[phases.length - 1].format === 'groups' || phases[phases.length - 1].format === 'round_robin') {
    return null;
  }
  if (
    phases.slice(0, -1).some((phase) =>
      (phase.format === 'groups' || phase.format === 'round_robin') &&
      phase.groupCount * phase.qualifiersPerGroup < 2
    )
  ) {
    return null;
  }
  if (phases.slice(0, -1).some((phase) => phase.format === 'single_elimination' || phase.format === 'double_elimination')) {
    return null;
  }
  return phases;
}

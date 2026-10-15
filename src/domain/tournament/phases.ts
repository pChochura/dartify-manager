import type { Json } from '@/types/database';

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
  hasGroupReferees?: boolean | null;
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
  if (trimmed === 'cricket') return true;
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
    hasGroupReferees: format === 'groups' || format === 'round_robin' ? true : null,
  };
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
  // Polish defaults
  'pojedyncza eliminacja',
  'pojedyncza eliminacja (pucharowy)',
  'podwójna eliminacja',
  'każdy z każdym',
  'każdy z każdym (grupowy)',
  'faza grupowa',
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
    /^(single elimination|double elimination|round robin|groups?|group stage|groups stage|faza grupowa|pojedyncza eliminacja|podwójna eliminacja|każdy z każdym|phase|faza)(\s*\(.*?\))?\s*\d*$/i.test(
      normalized
    )
  ) {
    return true;
  }

  if (format && normalized === format.toLowerCase()) return true;

  return false;
}

export function resolvePhaseSemanticName(phase: {
  name?: string | null;
  format: TournamentPhaseFormat;
}): PhaseNameResolution {
  const name = phase.name?.trim();
  if (!name) {
    return {
      kind: 'format',
      format: phase.format,
    };
  }

  const phaseNumMatch = name.match(/^(?:phase|faza)\s*(\d+)$/i);
  if (phaseNumMatch) {
    return {
      kind: 'phase',
      number: parseInt(phaseNumMatch[1], 10),
    };
  }

  if (isDefaultPhaseName(name, phase.format)) {
    const matchNumber = name.match(/\d+$/);
    return {
      kind: 'format',
      format: phase.format,
      number: matchNumber ? parseInt(matchNumber[0], 10) : undefined,
    };
  }

  return {
    kind: 'custom',
    name,
  };
}

export function parseTournamentPhases(value: Json | null | undefined): TournamentPhase[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item, index) => {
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
    if (typeof item.legsToWin === 'number' && Number.isInteger(item.legsToWin) && item.legsToWin >= 1 && item.legsToWin <= 10) {
      phase.legsToWin = item.legsToWin;
    }
    if (typeof item.groupCount === 'number' && Number.isInteger(item.groupCount) && item.groupCount >= 1 && item.groupCount <= 32) {
      phase.groupCount = item.groupCount;
    }
    if (typeof item.qualifiersPerGroup === 'number' && Number.isInteger(item.qualifiersPerGroup) && item.qualifiersPerGroup >= 1 && item.qualifiersPerGroup <= 32) {
      phase.qualifiersPerGroup = item.qualifiersPerGroup;
    }
    if (typeof item.hasGroupReferees === 'boolean') {
      phase.hasGroupReferees = item.hasGroupReferees;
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
    hasGroupReferees: typeof phase.hasGroupReferees === 'boolean' ? phase.hasGroupReferees : null,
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
      (!Number.isInteger(phase.legsToWin) || Number(phase.legsToWin) < 1 || Number(phase.legsToWin) > 10)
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
      hasGroupReferees: typeof phase.hasGroupReferees === 'boolean' ? phase.hasGroupReferees : null,
    });
  }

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

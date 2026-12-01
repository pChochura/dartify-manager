import { err, ok, type Result } from '@/lib/result';
import { isValidGameMode, validateTournamentPhases, type TournamentPhase } from './phases';
import {
  parseRegistrationFieldsJson,
  type RegistrationFieldDefinition,
} from './registration-fields';

export interface TournamentSettingsInput {
  name?: string | null;
  gameMode?: string | null;
  boardsCount?: string | number | null;
  boardNumbers?: number[] | null;
  boardNumbersJson?: string | null;
  maxPlayers?: string | number | null;
  legsToWin?: string | number | null;
  phasesJson?: string | null;
  isPrivate?: boolean | string | null;
  password?: string | null;
  hasGroupReferees?: boolean | string | null;
  registrationFieldsJson?: string | null;
  registrationFields?: RegistrationFieldDefinition[] | null;
  parentTournamentId?: string | null;
  divisionName?: string | null;
  isConsolation?: boolean;
  consolationSourceId?: string | null;
  assignedBoards?: number[] | null;
  startsAt?: string | null;
  checkInDeadline?: string | null;
  allowLateRegistration?: boolean | string | null;
  requirePasswordForRegistration?: boolean | string | null;
  requiresFee?: boolean | string | null;
  entryFeeAmount?: string | null;
  maxTurnsPerLeg?: number | string | null;
  whoStartsResolver?: boolean | string | null;
  askDartsAtDouble?: boolean | string | null;
  teamFormat?: 'singles' | 'doubles' | string | null;
  doublesRegistrationMode?: 'pairs_only' | 'open_individuals' | string | null;
  doublesRotationMode?: 'leg_reset' | 'continuous' | string | null;
  clonedFromId?: string | null;
  clubId?: string | null;
  isDraft?: boolean | string | null;
  leagueSeasonId?: string | null;
  roundNumber?: number | string | null;
}

export interface TournamentSettings {
  name: string;
  gameMode: string;
  boardsCount: number;
  boardNumbers?: number[];
  maxPlayers: number;
  legsToWin: number;
  phases: TournamentPhase[];
  isPrivate: boolean;
  password: string | null;
  hasGroupReferees: boolean;
  registrationFields: RegistrationFieldDefinition[];
  parentTournamentId?: string | null;
  divisionName?: string | null;
  isConsolation?: boolean;
  consolationSourceId?: string | null;
  assignedBoards?: number[] | null;
  startsAt: string | null;
  checkInDeadline: string | null;
  allowLateRegistration: boolean;
  requirePasswordForRegistration: boolean;
  requiresFee: boolean;
  entryFeeAmount: string | null;
  maxTurnsPerLeg: number | null;
  whoStartsResolver: boolean;
  askDartsAtDouble?: boolean;
  teamFormat: 'singles' | 'doubles';
  doublesRegistrationMode: 'pairs_only' | 'open_individuals';
  doublesRotationMode: 'leg_reset' | 'continuous';
  clonedFromId?: string | null;
  clubId?: string | null;
  isDraft?: boolean;
  leagueSeasonId?: string | null;
  roundNumber?: number | null;
}

const toInt = (value: string | number | null | undefined, fallback: number) => {
  if (typeof value === 'number') return Math.trunc(value);
  return parseInt(value || String(fallback), 10);
};

const outOfRange = (value: number, min: number, max: number) => isNaN(value) || value < min || value > max;

export function parsePhasesJson(json: string | null | undefined, maxPlayers: number): TournamentPhase[] | null {
  if (typeof json !== 'string') return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }

  const phases = validateTournamentPhases(parsed);
  if (!phases) return null;

  const hasInvalidGrouping = phases.some(
    (phase) =>
      (phase.format === 'groups' || phase.format === 'round_robin') &&
      (phase.groupCount > Math.floor(maxPlayers / 2) ||
        phase.qualifiersPerGroup > Math.floor(maxPlayers / phase.groupCount))
  );
  return hasInvalidGrouping ? null : phases;
}

export function validateTournamentSettings(input: TournamentSettingsInput): Result<TournamentSettings> {
  const name = input.name?.trim();
  const gameMode = input.gameMode?.trim() || '501';
  if (!isValidGameMode(gameMode)) {
    return err('invalid_input', 'Invalid game mode. Expected cricket or a numeric score between 101 and 9999.');
  }

  let boardNumbers: number[] | undefined = undefined;
  if (Array.isArray(input.boardNumbers) && input.boardNumbers.length > 0) {
    boardNumbers = Array.from(new Set(input.boardNumbers.filter((n) => typeof n === 'number' && n >= 1 && n <= 64))).sort((a, b) => a - b);
  } else if (typeof input.boardNumbersJson === 'string') {
    try {
      const parsed = JSON.parse(input.boardNumbersJson);
      if (Array.isArray(parsed) && parsed.length > 0) {
        boardNumbers = Array.from(new Set(parsed.filter((n: unknown) => typeof n === 'number' && n >= 1 && n <= 64))).sort((a, b) => a - b);
      }
    } catch {
      // ignore
    }
  }

  const boardsCount = boardNumbers && boardNumbers.length > 0 ? boardNumbers.length : toInt(input.boardsCount, 2);
  const maxPlayers = toInt(input.maxPlayers, 16);
  const legsToWin = toInt(input.legsToWin, 2);
  const isPrivate = input.isPrivate === true || input.isPrivate === 'true' || input.isPrivate === 'on';
  const rawPassword = typeof input.password === 'string' ? input.password.trim() : null;
  const password = rawPassword && rawPassword.length > 0 ? rawPassword : null;
  const hasGroupReferees =
    input.hasGroupReferees === false ||
    input.hasGroupReferees === 'false' ||
    input.hasGroupReferees === 'off'
      ? false
      : true;

  if (!name || name.length < 3) return err('invalid_input', 'Tournament name must be at least 3 characters long.');
  if (outOfRange(boardsCount, 1, 32)) return err('invalid_input', 'Number of boards must be between 1 and 32.');
  if (outOfRange(maxPlayers, 2, 128)) return err('invalid_input', 'Max players must be between 2 and 128.');
  if (outOfRange(legsToWin, 1, 10)) return err('invalid_input', 'Legs to win must be between 1 and 10.');
  if (password && password.length > 64) return err('invalid_input', 'Password must not exceed 64 characters.');

  let startsAt: string | null = null;
  if (typeof input.startsAt === 'string' && input.startsAt.trim().length > 0) {
    const d = new Date(input.startsAt.trim());
    if (isNaN(d.getTime())) {
      return err('invalid_input', 'Invalid tournament start date and time.');
    }
    startsAt = d.toISOString();
  }

  let checkInDeadline: string | null = null;
  if (typeof input.checkInDeadline === 'string' && input.checkInDeadline.trim().length > 0) {
    const d = new Date(input.checkInDeadline.trim());
    if (isNaN(d.getTime())) {
      return err('invalid_input', 'Invalid check-in deadline date and time.');
    }
    checkInDeadline = d.toISOString();
  }

  if (startsAt && checkInDeadline) {
    if (new Date(checkInDeadline).getTime() > new Date(startsAt).getTime()) {
      return err('invalid_input', 'Check-in deadline cannot be after the tournament start time.');
    }
  }

  const allowLateRegistration =
    input.allowLateRegistration === true ||
    input.allowLateRegistration === 'true' ||
    input.allowLateRegistration === 'on';

  const requirePasswordForRegistration =
    input.requirePasswordForRegistration === true ||
    input.requirePasswordForRegistration === 'true' ||
    input.requirePasswordForRegistration === 'on';

  const requiresFee =
    input.requiresFee === false ||
    input.requiresFee === 'false' ||
    input.requiresFee === 'off'
      ? false
      : true;

  const entryFeeAmount = requiresFee && input.entryFeeAmount?.trim() ? input.entryFeeAmount.trim() : null;

  let maxTurnsPerLeg: number | null = null;
  if (input.maxTurnsPerLeg !== undefined && input.maxTurnsPerLeg !== null && String(input.maxTurnsPerLeg).trim() !== '') {
    const parsedMaxTurns = toInt(input.maxTurnsPerLeg, 0);
    if (parsedMaxTurns > 0) {
      if (outOfRange(parsedMaxTurns, 5, 100)) {
        return err('invalid_input', 'Max throws per leg must be between 5 and 100.');
      }
      maxTurnsPerLeg = parsedMaxTurns;
    }
  }

  const whoStartsResolver =
    input.whoStartsResolver === true ||
    input.whoStartsResolver === 'true' ||
    input.whoStartsResolver === 'on';

  const askDartsAtDouble =
    input.askDartsAtDouble === true ||
    input.askDartsAtDouble === 'true' ||
    input.askDartsAtDouble === 'on';

  const phases = parsePhasesJson(input.phasesJson, maxPlayers);
  if (!phases) {
    return err('invalid_input', 'Phase settings are invalid. Check phase order, match lengths, group counts, and qualifiers.');
  }

  const registrationFields =
    input.registrationFields ?? parseRegistrationFieldsJson(input.registrationFieldsJson);

  return ok({
    name,
    gameMode,
    boardsCount,
    boardNumbers,
    maxPlayers,
    legsToWin,
    phases,
    isPrivate,
    password,
    hasGroupReferees,
    registrationFields,
    parentTournamentId: input.parentTournamentId ?? null,
    divisionName: input.divisionName ?? null,
    isConsolation: Boolean(input.isConsolation),
    consolationSourceId: input.consolationSourceId ?? null,
    assignedBoards: input.assignedBoards ?? null,
    startsAt,
    checkInDeadline,
    allowLateRegistration,
    requirePasswordForRegistration,
    requiresFee,
    entryFeeAmount,
    maxTurnsPerLeg,
    whoStartsResolver,
    askDartsAtDouble,
    teamFormat: input.teamFormat === 'doubles' ? 'doubles' : 'singles',
    doublesRegistrationMode:
      input.doublesRegistrationMode === 'open_individuals' ? 'open_individuals' : 'pairs_only',
    doublesRotationMode: input.doublesRotationMode === 'continuous' ? 'continuous' : 'leg_reset',
    clonedFromId: typeof input.clonedFromId === 'string' && input.clonedFromId.trim() ? input.clonedFromId.trim() : null,
    clubId: typeof input.clubId === 'string' && input.clubId.trim() ? input.clubId.trim() : null,
    isDraft: input.isDraft === true || input.isDraft === 'true',
    leagueSeasonId: typeof input.leagueSeasonId === 'string' && input.leagueSeasonId.trim() ? input.leagueSeasonId.trim() : null,
    roundNumber: input.roundNumber !== undefined && input.roundNumber !== null && String(input.roundNumber).trim() !== '' ? toInt(input.roundNumber, 1) : null,
  });
}

/** Describes how the number of boards has to change to reach the desired count. */
export function planBoardCountChange(currentCount: number, desiredCount: number) {
  if (desiredCount > currentCount) {
    return { action: 'add' as const, boardNumbers: Array.from({ length: desiredCount - currentCount }, (_, i) => currentCount + i + 1) };
  }
  if (desiredCount < currentCount) {
    return { action: 'remove' as const, keepUpTo: desiredCount };
  }
  return { action: 'none' as const };
}

import { err, ok, type Result } from '@/lib/result';

export interface RosterLimits {
  status: string;
  maxPlayers: number;
}

export function validateNickname(nickname: string): Result<string> {
  const trimmed = nickname.trim();
  if (trimmed.length < 2) return err('invalid_input', 'Nickname must be at least 2 characters long.');
  if (trimmed.length > 30) return err('invalid_input', 'Nickname cannot exceed 30 characters.');
  return ok(trimmed);
}

export function planAddPlayer(limits: RosterLimits, currentCount: number): Result<{ seedNumber: number }> {
  if (limits.status !== 'open') return err('invalid_state', 'Cannot add players to a tournament that is not open.');
  if (currentCount >= limits.maxPlayers) {
    return err('invalid_state', `Player capacity (${limits.maxPlayers}) has been reached.`);
  }
  return ok({ seedNumber: currentCount + 1 });
}

/** Splits free-form text into unique (case-insensitive) nicknames of at least two characters. */
export function parseNicknameList(rawText: string): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const name of rawText.split(/[\n,;]+/).map((n) => n.trim()).filter((n) => n.length >= 2)) {
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(name);
    }
  }
  return unique;
}

export function planBulkAddPlayers(
  limits: RosterLimits,
  names: string[],
  existingNicknames: string[]
): Result<{ records: { nickname: string; seedNumber: number }[] }> {
  if (limits.status !== 'open') return err('invalid_state', 'Cannot add players to a tournament that is not open.');

  const existingCount = existingNicknames.length;
  if (existingCount + names.length > limits.maxPlayers) {
    const availableSlots = limits.maxPlayers - existingCount;
    return err(
      'invalid_state',
      `Cannot add ${names.length} players. Only ${availableSlots} slot(s) remaining (max ${limits.maxPlayers}).`
    );
  }

  const taken = new Set(existingNicknames.map((n) => n.toLowerCase()));
  const duplicates = names.filter((name) => taken.has(name.toLowerCase()));
  if (duplicates.length > 0) {
    return err('invalid_input', `The following nicknames are already registered: ${duplicates.join(', ')}`);
  }

  return ok({ records: names.map((nickname, index) => ({ nickname, seedNumber: existingCount + index + 1 })) });
}

export type PlayerCheckInStatus = 'registered' | 'confirmed' | 'absent';

export interface RosterPlayerItem {
  id: string;
  nickname: string;
  seed_number?: number | null;
  check_in_status?: PlayerCheckInStatus | string | null;
  checked_in?: boolean | null;
  fee_paid?: boolean | null;
  checked_in_at?: string | null;
  created_at?: string | null;
  registration_data?: unknown;
  user_id?: string | null;
}

export function resolveCheckInStatus(player: {
  check_in_status?: string | null;
  checked_in?: boolean | null;
}): PlayerCheckInStatus {
  if (
    player.check_in_status === 'confirmed' ||
    player.check_in_status === 'absent' ||
    player.check_in_status === 'registered'
  ) {
    return player.check_in_status;
  }
  return player.checked_in ? 'confirmed' : 'registered';
}

export interface RosterStats {
  total: number;
  confirmed: number;
  registered: number;
  absent: number;
  feePaidCount: number;
  remainingSlots: number;
  isFull: boolean;
  canStart: boolean;
}

export function computeRosterStats(players: RosterPlayerItem[], maxPlayers: number): RosterStats {
  let confirmed = 0;
  let registered = 0;
  let absent = 0;
  let feePaidCount = 0;

  for (const p of players) {
    const status = resolveCheckInStatus(p);
    if (status === 'confirmed') confirmed++;
    else if (status === 'absent') absent++;
    else registered++;

    if (p.fee_paid) feePaidCount++;
  }

  const total = players.length;
  const remainingSlots = Math.max(0, maxPlayers - total);
  const isFull = total >= maxPlayers;
  const canStart = confirmed >= 2;

  return {
    total,
    confirmed,
    registered,
    absent,
    feePaidCount,
    remainingSlots,
    isFull,
    canStart,
  };
}

export interface CapacityThresholdAnalysis {
  isFull: boolean;
  willReachLimit: boolean;
  exceedsCapacity: boolean;
  remainingAfter: number;
}

export function analyzeCapacityThreshold(
  currentCount: number,
  addingCount: number,
  maxPlayers: number
): CapacityThresholdAnalysis {
  const totalAfter = currentCount + addingCount;
  return {
    isFull: currentCount >= maxPlayers,
    willReachLimit: addingCount > 0 && totalAfter === maxPlayers,
    exceedsCapacity: totalAfter > maxPlayers,
    remainingAfter: Math.max(0, maxPlayers - totalAfter),
  };
}

export interface BulkNameAnalysis {
  uniqueNames: string[];
  hasInternalDuplicates: boolean;
  conflictsWithExisting: string[];
  exceedsCapacity: boolean;
  willReachLimit: boolean;
}

/** Live validation of pasted nicknames against the current roster and free slots. */
export function analyzeBulkNames(
  rawText: string,
  existingNicknames: string[],
  remainingSlots: number
): BulkNameAnalysis {
  const uniqueNames = parseNicknameList(rawText);
  const validCount = rawText.split(/[\n,;]+/).filter((n) => n.trim().length >= 2).length;
  const existing = new Set(existingNicknames.map((n) => n.toLowerCase()));

  return {
    uniqueNames,
    hasInternalDuplicates: validCount > uniqueNames.length,
    conflictsWithExisting: uniqueNames.filter((n) => existing.has(n.toLowerCase())),
    exceedsCapacity: uniqueNames.length > remainingSlots,
    willReachLimit: uniqueNames.length > 0 && uniqueNames.length === remainingSlots,
  };
}

export type RosterFilterOption = 'all' | 'confirmed' | 'registered' | 'absent';

export function filterRosterPlayers<T extends RosterPlayerItem>(
  players: T[],
  filter: RosterFilterOption,
  searchQuery: string
): T[] {
  const query = searchQuery.trim().toLowerCase();
  return players.filter((p) => {
    const status = resolveCheckInStatus(p);
    if (filter !== 'all' && status !== filter) return false;
    if (query && !p.nickname.toLowerCase().includes(query)) return false;
    return true;
  });
}

/** Whether a nickname is already taken (case-insensitive). */
export function isNicknameTaken(nickname: string, existingNicknames: string[]): boolean {
  const key = nickname.trim().toLowerCase();
  return existingNicknames.some((n) => n.toLowerCase() === key);
}


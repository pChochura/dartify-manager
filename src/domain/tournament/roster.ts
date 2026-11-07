import { err, ok, type Result } from '@/lib/result';

export interface RosterLimits {
  status: string;
  maxPlayers: number;
  teamFormat?: 'singles' | 'doubles';
}

export function validateNickname(nickname: string): Result<string> {
  const trimmed = nickname.trim();
  if (trimmed.length < 2) return err('invalid_input', 'Nickname must be at least 2 characters long.');
  if (trimmed.length > 30) return err('invalid_input', 'Nickname cannot exceed 30 characters.');
  return ok(trimmed);
}

export function planAddPlayer(
  limits: RosterLimits,
  currentCount: number,
  slotsNeeded: number = 1
): Result<{ seedNumber: number }> {
  if (limits.status !== 'open') return err('invalid_state', 'Cannot add players to a tournament that is not open.');
  const maxCapacity = limits.teamFormat === 'doubles' ? limits.maxPlayers * 2 : limits.maxPlayers;
  if (currentCount + slotsNeeded > maxCapacity) {
    return err('invalid_state', `Player capacity (${maxCapacity}) has been reached.`);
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

export interface BulkPlayerRecord {
  nickname: string;
  seedNumber: number;
  extra?: {
    teamName?: string | null;
    teamPlayer1Name?: string | null;
    teamPlayer2Name?: string | null;
    isUnpaired?: boolean | null;
  };
}

export function planBulkAddPlayers(
  limits: RosterLimits,
  names: string[],
  existingNicknames: string[],
  currentUsedSlots?: number
): Result<{ records: BulkPlayerRecord[] }> {
  if (limits.status !== 'open') return err('invalid_state', 'Cannot add players to a tournament that is not open.');

  const isDoubles = limits.teamFormat === 'doubles';
  const maxCapacity = isDoubles ? limits.maxPlayers * 2 : limits.maxPlayers;
  const usedSlots = currentUsedSlots !== undefined ? currentUsedSlots : existingNicknames.length;

  if (usedSlots + names.length > maxCapacity) {
    const availableSlots = Math.max(0, maxCapacity - usedSlots);
    return err(
      'invalid_state',
      `Cannot add ${names.length} players. Only ${availableSlots} slot(s) remaining (max ${maxCapacity}).`
    );
  }

  const taken = new Set(existingNicknames.map((n) => n.toLowerCase()));
  const duplicates = names.filter((name) => taken.has(name.toLowerCase()));
  if (duplicates.length > 0) {
    return err('invalid_input', `The following nicknames are already registered: ${duplicates.join(', ')}`);
  }

  const existingCount = existingNicknames.length;
  return ok({
    records: names.map((nickname, index) => ({
      nickname,
      seedNumber: existingCount + index + 1,
      extra: isDoubles
        ? {
            isUnpaired: true,
            teamPlayer1Name: nickname,
          }
        : undefined,
    })),
  });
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
  team_name?: string | null;
  team_player1_name?: string | null;
  team_player2_name?: string | null;
  team_player1_user_id?: string | null;
  team_player2_user_id?: string | null;
  is_unpaired?: boolean | null;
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
  completeTeamsCount?: number;
  confirmedTeamsCount?: number;
  unpairedCount?: number;
  confirmedSoloCount?: number;
  missingTeamsCount?: number;
  totalPlayers?: number;
  maxPlayerSlots?: number;
}

export function computeRosterStats(
  players: RosterPlayerItem[],
  maxPlayers: number,
  teamFormat: 'singles' | 'doubles' = 'singles',
  doublesRegistrationMode: 'pairs_only' | 'open_individuals' = 'pairs_only'
): RosterStats {
  if (teamFormat === 'doubles') {
    const completeTeams = players.filter((p) => !p.is_unpaired);
    const soloPlayers = players.filter((p) => p.is_unpaired);

    let confirmedTeams = 0;
    let registeredTeams = 0;
    let absentTeams = 0;
    let feePaidCount = 0;

    for (const p of completeTeams) {
      const status = resolveCheckInStatus(p);
      if (status === 'confirmed') confirmedTeams++;
      else if (status === 'absent') absentTeams++;
      else registeredTeams++;

      if (p.fee_paid) feePaidCount++;
    }

    let confirmedSoloCount = 0;
    for (const p of soloPlayers) {
      if (resolveCheckInStatus(p) === 'confirmed') confirmedSoloCount++;
      if (p.fee_paid) feePaidCount++;
    }

    const maxPlayerSlots = maxPlayers * 2;
    const totalPlayerSlots = (completeTeams.length * 2) + soloPlayers.length;
    const remainingSlots = Math.max(0, maxPlayerSlots - totalPlayerSlots);
    const isFull = totalPlayerSlots >= maxPlayerSlots;
    const missingTeamsCount = Math.max(0, maxPlayers - confirmedTeams);
    const canStart = canStartDoublesTournament(players, doublesRegistrationMode).ok;

    return {
      total: completeTeams.length,
      confirmed: confirmedTeams,
      registered: registeredTeams,
      absent: absentTeams,
      feePaidCount,
      remainingSlots,
      isFull,
      canStart,
      completeTeamsCount: completeTeams.length,
      confirmedTeamsCount: confirmedTeams,
      unpairedCount: soloPlayers.length,
      confirmedSoloCount,
      missingTeamsCount,
      totalPlayers: totalPlayerSlots,
      maxPlayerSlots,
    };
  }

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

/** Generates pair nickname, respecting custom team name if provided. */
export function generatePairNickname(
  player1Name: string,
  player2Name: string,
  customTeamName?: string | null
): string {
  const custom = customTeamName?.trim();
  if (custom) return custom;
  const p1 = player1Name.trim() || 'Player 1';
  const p2 = player2Name.trim() || 'Player 2';
  return `${p1} / ${p2}`;
}

/** Plans the manual pairing of two solo free agents into one complete pair. */
export function planPairSoloPlayers(
  solo1: RosterPlayerItem,
  solo2: RosterPlayerItem,
  customTeamName?: string | null
): Result<{
  mergedRow: {
    nickname: string;
    team_name: string | null;
    team_player1_name: string;
    team_player2_name: string;
    team_player1_user_id: string | null;
    team_player2_user_id: string | null;
    is_unpaired: false;
  };
  removedId: string;
}> {
  const p1Name = solo1.team_player1_name || solo1.nickname;
  const p2Name = solo2.team_player1_name || solo2.nickname;

  const nickname = generatePairNickname(p1Name, p2Name, customTeamName);
  return ok({
    mergedRow: {
      nickname,
      team_name: customTeamName?.trim() || null,
      team_player1_name: p1Name,
      team_player2_name: p2Name,
      team_player1_user_id: solo1.team_player1_user_id || solo1.user_id || null,
      team_player2_user_id: solo2.team_player1_user_id || solo2.user_id || null,
      is_unpaired: false,
    },
    removedId: solo2.id,
  });
}

/** Plans random pairing (blind draw) of an array of solo players. */
export function planRandomlyPairSoloPlayers(
  soloPlayers: RosterPlayerItem[],
  randomFn: () => number = Math.random,
  maxPairsToForm?: number
): {
  pairsToMerge: Array<{
    targetPlayer: RosterPlayerItem;
    partnerPlayer: RosterPlayerItem;
    nickname: string;
  }>;
  unpairedRemaining: RosterPlayerItem[];
} {
  const pool = [...soloPlayers];
  // Fisher-Yates shuffle with randomFn
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const pairsToMerge: Array<{
    targetPlayer: RosterPlayerItem;
    partnerPlayer: RosterPlayerItem;
    nickname: string;
  }> = [];

  while (pool.length >= 2 && (maxPairsToForm === undefined || pairsToMerge.length < maxPairsToForm)) {
    const target = pool.shift()!;
    const partner = pool.shift()!;
    const p1Name = target.team_player1_name || target.nickname;
    const p2Name = partner.team_player1_name || partner.nickname;
    pairsToMerge.push({
      targetPlayer: target,
      partnerPlayer: partner,
      nickname: generatePairNickname(p1Name, p2Name),
    });
  }

  return {
    pairsToMerge,
    unpairedRemaining: pool, // Any single player left over if odd count
  };
}

/** Checks whether a doubles tournament is ready to start. */
export function canStartDoublesTournament(
  players: RosterPlayerItem[],
  doublesRegistrationMode: 'pairs_only' | 'open_individuals' = 'open_individuals'
): Result<void> {
  const completePairs = players.filter((p) => !p.is_unpaired);
  const unpaired = players.filter((p) => p.is_unpaired);

  if (doublesRegistrationMode === 'pairs_only') {
    const potentialPairs = completePairs.length + Math.floor(unpaired.length / 2);
    if (potentialPairs < 2) {
      return err('invalid_state', 'At least 2 complete pairs are required to start a doubles tournament.');
    }
    return ok(undefined);
  }

  if (unpaired.length > 0) {
    return err(
      'invalid_state',
      `Cannot start doubles tournament: ${unpaired.length} player(s) remain unpaired. Pair them or remove them before starting.`
    );
  }
  if (completePairs.length < 2) {
    return err('invalid_state', 'At least 2 complete pairs are required to start a doubles tournament.');
  }
  return ok(undefined);
}


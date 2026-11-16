import type { PlayerRow } from '@/types/rows';
import { getBracketSeedOrder } from './bracket-utils';
import { orderPlayersBySeed, shuffleAndSeedPlayers } from './phase-progression';

export type DraftGenerationMode = 'seeded' | 'random' | 'registration';

export interface BracketDraftSlot {
  player: PlayerRow | null;
  seedNumber: number; // 1-indexed position in standard bracket seed order
  isBye: boolean;
}

export interface BracketDraftMatch {
  matchIndex: number; // 0-indexed match within Round 1
  slot1: BracketDraftSlot;
  slot2: BracketDraftSlot;
  advancingPlayer: PlayerRow | null; // Player who receives a BYE straight to Round 2
}

export interface GroupDraft {
  groupIndex: number;
  groupLetter: string; // 'A', 'B', 'C', etc.
  players: PlayerRow[];
}

/**
 * Validates and parses a raw value into a DraftGenerationMode, or returns null.
 */
export function parseDraftGenerationMode(value: unknown): DraftGenerationMode | null {
  if (value === 'seeded' || value === 'random' || value === 'registration') {
    return value;
  }
  return null;
}

/**
 * Determines whether clicking a draft mode button should trigger an update/regeneration.
 * Clicking 'random' always triggers a fresh shuffle even when already in 'random' mode.
 */
export function shouldApplyDraftModeSelection(
  currentMode: DraftGenerationMode,
  requestedMode: DraftGenerationMode,
  hasManualCustomization: boolean
): boolean {
  if (requestedMode === 'random') return true;
  if (hasManualCustomization) return true;
  return requestedMode !== currentMode;
}

/**
 * Generates an initial ordered list of players based on the selected generation mode.
 */
export function generateOrderedPlayers(
  players: PlayerRow[],
  mode: DraftGenerationMode,
  random: () => number = Math.random
): PlayerRow[] {
  if (players.length === 0) return [];

  if (mode === 'random') {
    return shuffleAndSeedPlayers(players, random).players;
  }

  if (mode === 'registration') {
    return [...players].sort((a, b) => {
      const timeA = new Date(a.created_at || 0).getTime();
      const timeB = new Date(b.created_at || 0).getTime();
      return timeA - timeB;
    });
  }

  // 'seeded': Sort by explicit seed_number asc, unseeded players last (ordered by registration)
  return orderPlayersBySeed(players);
}

/**
 * Generates a fresh ordering of players for the requested mode.
 * When mode is 'random' and there are multiple players, retries up to 5 times
 * to avoid producing the exact same order as `currentOrderedIds`.
 */
export function generateFreshOrderedPlayers(
  players: PlayerRow[],
  mode: DraftGenerationMode,
  currentOrderedIds: string[] = [],
  random: () => number = Math.random
): PlayerRow[] {
  let generated = generateOrderedPlayers(players, mode, random);
  if (mode === 'random' && players.length > 1 && currentOrderedIds.length === players.length) {
    let attempts = 0;
    while (
      attempts < 5 &&
      generated.length === currentOrderedIds.length &&
      generated.every((p, idx) => p.id === currentOrderedIds[idx])
    ) {
      generated = generateOrderedPlayers(players, mode, random);
      attempts++;
    }
  }
  return generated;
}

/**
 * Stably preserves already seated players in their current order/slots,
 * while ordering and appending newly arrived players according to the selected mode.
 * Any removed players are filtered out without disturbing the rest of the roster.
 */
export function stableAppendOrderedPlayers(
  currentOrdered: PlayerRow[],
  newEligible: PlayerRow[],
  mode: DraftGenerationMode,
  random: () => number = Math.random
): PlayerRow[] {
  const eligibleMap = new Map(newEligible.map((p) => [p.id, p]));
  const preserved = currentOrdered
    .filter((p) => eligibleMap.has(p.id))
    .map((p) => eligibleMap.get(p.id)!);

  const currentIds = new Set(currentOrdered.map((p) => p.id));
  const added = newEligible.filter((p) => !currentIds.has(p.id));
  if (added.length === 0) return preserved;

  const orderedNew = generateOrderedPlayers(added, mode, random);
  return [...preserved, ...orderedNew];
}

/**
 * Builds Round 1 bracket match pairings and BYE assignments for an ordered player list.
 */
export function buildBracketDraftMatches(
  bracketSize: number,
  orderedPlayers: PlayerRow[]
): BracketDraftMatch[] {
  const seeds = getBracketSeedOrder(bracketSize);
  const matchesInR1 = bracketSize / 2;
  const matches: BracketDraftMatch[] = [];

  for (let matchIndex = 0; matchIndex < matchesInR1; matchIndex++) {
    const seed1 = seeds[2 * matchIndex];
    const seed2 = seeds[2 * matchIndex + 1];

    const player1 = seed1 <= orderedPlayers.length ? orderedPlayers[seed1 - 1] : null;
    const player2 = seed2 <= orderedPlayers.length ? orderedPlayers[seed2 - 1] : null;

    const isSlot1Bye = !player1;
    const isSlot2Bye = !player2;

    const slot1: BracketDraftSlot = {
      player: player1,
      seedNumber: seed1,
      isBye: isSlot1Bye,
    };

    const slot2: BracketDraftSlot = {
      player: player2,
      seedNumber: seed2,
      isBye: isSlot2Bye,
    };

    let advancingPlayer: PlayerRow | null = null;
    if (isSlot1Bye && player2) {
      advancingPlayer = player2;
    } else if (isSlot2Bye && player1) {
      advancingPlayer = player1;
    }

    matches.push({
      matchIndex,
      slot1,
      slot2,
      advancingPlayer,
    });
  }

  return matches;
}

/**
 * Distributes players into groups using snake seeding (Pots).
 */
export function buildGroupDraft(
  groupCount: number,
  orderedPlayers: PlayerRow[]
): GroupDraft[] {
  const count = Math.max(1, groupCount);
  const groups: GroupDraft[] = Array.from({ length: count }, (_, i) => ({
    groupIndex: i,
    groupLetter: String.fromCharCode(65 + i),
    players: [],
  }));

  orderedPlayers.forEach((player, index) => {
    const groupIndex = index % count;
    const position = Math.floor(index / count);
    const targetGroup = position % 2 === 0 ? groupIndex : count - groupIndex - 1;
    groups[targetGroup].players.push(player);
  });

  return groups;
}

/**
 * Swaps two players in the ordered players array by their player IDs.
 * Returns a new array with the two players swapped.
 */
export function swapDraftPlayers(
  orderedPlayers: PlayerRow[],
  playerIdA: string,
  playerIdB: string
): PlayerRow[] {
  if (playerIdA === playerIdB) return orderedPlayers;

  const indexA = orderedPlayers.findIndex((p) => p.id === playerIdA);
  const indexB = orderedPlayers.findIndex((p) => p.id === playerIdB);

  if (indexA === -1 || indexB === -1) return orderedPlayers;

  const result = [...orderedPlayers];
  const temp = result[indexA];
  result[indexA] = result[indexB];
  result[indexB] = temp;

  return result;
}

export interface BracketDraftView {
  byes: Array<{
    player: PlayerRow;
    seedNumber: number;
    matchIndex: number;
  }>;
  round1Matches: Array<{
    matchNumber: number;
    matchIndex: number;
    slot1: { player: PlayerRow; seedNumber: number };
    slot2: { player: PlayerRow; seedNumber: number };
  }>;
}

/**
 * Builds a clear partitioned bracket view separating players who receive a direct BYE to Round 2
 * from pairings who actually compete in physical Round 1 matches.
 */
export function buildBracketDraftView(
  bracketSize: number,
  orderedPlayers: PlayerRow[]
): BracketDraftView {
  const matches = buildBracketDraftMatches(bracketSize, orderedPlayers);
  const byes: BracketDraftView['byes'] = [];
  const round1Matches: BracketDraftView['round1Matches'] = [];
  let r1Counter = 1;

  for (const match of matches) {
    if (match.advancingPlayer) {
      const slot = match.slot1.player ? match.slot1 : match.slot2;
      byes.push({
        player: match.advancingPlayer,
        seedNumber: slot.seedNumber,
        matchIndex: match.matchIndex,
      });
    } else if (match.slot1.player && match.slot2.player) {
      round1Matches.push({
        matchNumber: r1Counter++,
        matchIndex: match.matchIndex,
        slot1: { player: match.slot1.player, seedNumber: match.slot1.seedNumber },
        slot2: { player: match.slot2.player, seedNumber: match.slot2.seedNumber },
      });
    }
  }

  // Order byes by seed number ascending for clean top-seed presentation
  byes.sort((a, b) => a.seedNumber - b.seedNumber);

  return { byes, round1Matches };
}

/**
 * Moves a player from their current group into another target group.
 */
export function movePlayerToGroup(
  groups: GroupDraft[],
  playerId: string,
  targetGroupIndex: number
): GroupDraft[] {
  let movingPlayer: PlayerRow | null = null;

  const filtered = groups.map((group) => {
    const found = group.players.find((p) => p.id === playerId);
    if (found) {
      movingPlayer = found;
      return {
        ...group,
        players: group.players.filter((p) => p.id !== playerId),
      };
    }
    return group;
  });

  if (!movingPlayer) return groups;

  return filtered.map((group) => {
    if (group.groupIndex === targetGroupIndex) {
      return {
        ...group,
        players: [...group.players, movingPlayer!],
      };
    }
    return group;
  });
}

/**
 * Converts a GroupDraft[] back into an ordered list of players reflecting snake seeding order,
 * so that running `buildGroupDraft(groupCount, orderedPlayers)` perfectly reconstructs the groups.
 */
export function groupDraftToSnakeOrderedPlayers(groups: GroupDraft[]): PlayerRow[] {
  if (groups.length === 0) return [];
  const maxPlayersInGroup = Math.max(...groups.map((g) => g.players.length), 0);
  const result: PlayerRow[] = [];
  const count = groups.length;

  for (let pos = 0; pos < maxPlayersInGroup; pos++) {
    const isEven = pos % 2 === 0;
    if (isEven) {
      for (let g = 0; g < count; g++) {
        const player = groups[g].players[pos];
        if (player) result.push(player);
      }
    } else {
      for (let g = count - 1; g >= 0; g--) {
        const player = groups[g].players[pos];
        if (player) result.push(player);
      }
    }
  }

  return result;
}

/**
 * Formats a 1-indexed group number into an alphabet letter (1 -> 'A', 2 -> 'B', etc.).
 */
export function formatGroupLetter(groupNumber: number): string {
  if (groupNumber <= 0) return '';
  const zeroIndexed = groupNumber - 1;
  const letter = String.fromCharCode(65 + (zeroIndexed % 26));
  const suffix = zeroIndexed >= 26 ? Math.floor(zeroIndexed / 26).toString() : '';
  return `${letter}${suffix}`;
}

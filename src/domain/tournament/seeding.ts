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

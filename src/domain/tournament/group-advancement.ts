// Pure TypeScript domain logic for group stage advancement hints and Golden Leg tie-break detection.
// Zero imports from React, Next.js, or Supabase.

import type { MatchRow, PlayerRow } from '@/types/rows';
import type { GroupStanding } from './phase-engine';

const SETTLED_STATUSES = new Set(['completed', 'walkover', 'bye', 'cancelled']);

export type AdvancementStatus =
  | 'qualified'
  | 'guaranteed'
  | 'in_qualifying_spot'
  | 'needs_wins'
  | 'eliminated';

export interface GroupAdvancementHint {
  status: AdvancementStatus;
  rank: number;
  totalPlayers: number;
  qualifiersCount: number;
  remainingMatchesCount: number;
  winsNeeded?: number;
}

/**
 * Computes a deterministic advancement hint for a player in a group stage.
 */
export function getGroupAdvancementHint(
  playerId: string,
  standings: GroupStanding[],
  qualifiersPerGroup: number,
  groupMatches: MatchRow[]
): GroupAdvancementHint | null {
  const playerIndex = standings.findIndex((s) => s.player.id === playerId);
  if (playerIndex === -1) return null;

  const rank = playerIndex + 1;
  const totalPlayers = standings.length;
  const myStanding = standings[playerIndex];

  const remainingMyMatches = groupMatches.filter(
    (m) =>
      (m.player1_id === playerId || m.player2_id === playerId) &&
      !SETTLED_STATUSES.has(m.status)
  );
  const remainingGroupMatches = groupMatches.filter(
    (m) => !SETTLED_STATUSES.has(m.status)
  );

  // Scenario 1: All group matches are completed
  if (remainingGroupMatches.length === 0) {
    return {
      status: rank <= qualifiersPerGroup ? 'qualified' : 'eliminated',
      rank,
      totalPlayers,
      qualifiersCount: qualifiersPerGroup,
      remainingMatchesCount: 0,
    };
  }

  // Scenario 2: Matches still remaining
  const maxPossibleWins = myStanding.wins + remainingMyMatches.length;
  const cutoffIndex = Math.min(qualifiersPerGroup - 1, standings.length - 1);
  const cutoffStanding = standings[cutoffIndex];

  // Mathematically eliminated: even winning all remaining matches cannot reach cutoff
  if (maxPossibleWins < cutoffStanding.wins) {
    return {
      status: 'eliminated',
      rank,
      totalPlayers,
      qualifiersCount: qualifiersPerGroup,
      remainingMatchesCount: remainingMyMatches.length,
    };
  }

  // Guaranteed qualification: player cannot be overtaken into non-qualifying spot
  const firstNonQualifyingIndex = qualifiersPerGroup;
  if (firstNonQualifyingIndex < standings.length) {
    const firstNonQualifying = standings[firstNonQualifyingIndex];
    const nonQualRemainingMatches = groupMatches.filter(
      (m) =>
        (m.player1_id === firstNonQualifying.player.id ||
          m.player2_id === firstNonQualifying.player.id) &&
        !SETTLED_STATUSES.has(m.status)
    );
    const maxOpponentWins = firstNonQualifying.wins + nonQualRemainingMatches.length;

    if (myStanding.wins > maxOpponentWins) {
      return {
        status: 'guaranteed',
        rank,
        totalPlayers,
        qualifiersCount: qualifiersPerGroup,
        remainingMatchesCount: remainingMyMatches.length,
      };
    }
  }

  // Currently in qualifying spot
  if (rank <= qualifiersPerGroup) {
    return {
      status: 'in_qualifying_spot',
      rank,
      totalPlayers,
      qualifiersCount: qualifiersPerGroup,
      remainingMatchesCount: remainingMyMatches.length,
      winsNeeded: 1,
    };
  }

  // Below cutline: calculate wins needed to catch up
  const winsNeeded = Math.max(1, cutoffStanding.wins - myStanding.wins + 1);

  return {
    status: 'needs_wins',
    rank,
    totalPlayers,
    qualifiersCount: qualifiersPerGroup,
    remainingMatchesCount: remainingMyMatches.length,
    winsNeeded: Math.min(winsNeeded, remainingMyMatches.length),
  };
}

export type GroupTieBreakResolution = 'nine_darts' | 'bull_off' | 'golden_leg';

export const ALL_TIEBREAK_RESOLUTIONS: readonly GroupTieBreakResolution[] = [
  'nine_darts',
  'bull_off',
  'golden_leg',
] as const;

export interface TiedCutoffInfo {
  groupNumber: number;
  tiedPlayers: PlayerRow[];
  hasPendingGoldenLeg: boolean;
  completedGoldenLegWinnerId?: string | null;
  tiebreakMatch?: MatchRow | null;
  status: 'needed' | 'pending' | 'resolved';
  allowedForms: GroupTieBreakResolution[];
  selectedForm?: GroupTieBreakResolution | null;
  winnerId?: string | null;
}

/**
 * Detects whether players are tied across all ranking criteria at the qualification boundary,
 * requiring a tiebreak resolution (9 darts shootout, bull shootout, or golden leg) to decide who advances.
 */
export function detectGroupTieBreaks(
  groupNumber: number,
  standings: GroupStanding[],
  qualifiersPerGroup: number,
  groupMatches: MatchRow[]
): TiedCutoffInfo | null {
  if (standings.length <= qualifiersPerGroup || qualifiersPerGroup <= 0) return null;

  // Check if all regular group matches are completed
  const hasMultipleLegMatches = groupMatches.some((m) => (m.legs_to_win ?? 2) > 1);
  const regularMatches = groupMatches.filter(
    (m) => !m.is_tiebreaker && (hasMultipleLegMatches ? (m.legs_to_win ?? 2) > 1 : true)
  );
  const allRegularCompleted =
    regularMatches.length > 0 &&
    regularMatches.every((m) => SETTLED_STATUSES.has(m.status));

  if (!allRegularCompleted) return null;

  // Check the cutline: standing at qualifiersPerGroup - 1 (last qualifying) vs qualifiersPerGroup (first out)
  const cutIn = standings[qualifiersPerGroup - 1];
  const cutOut = standings[qualifiersPerGroup];

  if (!cutIn || !cutOut) return null;

  const cutInDiff = cutIn.legsFor - cutIn.legsAgainst;
  const cutOutDiff = cutOut.legsFor - cutOut.legsAgainst;

  // Check if they are tied on wins, leg diff, and legs for
  if (
    cutIn.wins !== cutOut.wins ||
    cutInDiff !== cutOutDiff ||
    cutIn.legsFor !== cutOut.legsFor
  ) {
    return null;
  }

  // Collect all players with this exact tied record
  const tiedStandings = standings.filter(
    (s) =>
      s.wins === cutIn.wins &&
      s.legsFor - s.legsAgainst === cutInDiff &&
      s.legsFor === cutIn.legsFor
  );

  if (tiedStandings.length < 2) return null;

  const tiedPlayerIds = new Set(tiedStandings.map((s) => s.player.id));
  const tiedPlayers = tiedStandings.map((s) => s.player);

  // Check if a tiebreak match exists for these players
  const tiebreakMatches = groupMatches.filter(
    (m) =>
      (Boolean(m.is_tiebreaker) || (m.legs_to_win === 1 && hasMultipleLegMatches)) &&
      m.player1_id &&
      m.player2_id &&
      tiedPlayerIds.has(m.player1_id) &&
      tiedPlayerIds.has(m.player2_id)
  );

  const pendingTiebreak = tiebreakMatches.find(
    (m) => m.status === 'pending' || m.status === 'calling' || m.status === 'in_progress'
  );
  const completedTiebreak = tiebreakMatches.find(
    (m) => (m.status === 'completed' || m.status === 'walkover') && m.winner_id
  );
  const activeTiebreak = completedTiebreak || pendingTiebreak || null;

  const rawForms = activeTiebreak?.tiebreaker_forms;
  const allowedForms: GroupTieBreakResolution[] =
    Array.isArray(rawForms) && rawForms.length > 0
      ? (rawForms as GroupTieBreakResolution[])
      : [...ALL_TIEBREAK_RESOLUTIONS];

  const selectedForm =
    (activeTiebreak?.selected_tiebreaker_form as GroupTieBreakResolution) ||
    (allowedForms.length === 1 ? allowedForms[0] : null);

  const status: 'needed' | 'pending' | 'resolved' = completedTiebreak
    ? 'resolved'
    : pendingTiebreak
    ? 'pending'
    : 'needed';

  return {
    groupNumber,
    tiedPlayers,
    hasPendingGoldenLeg: Boolean(pendingTiebreak),
    completedGoldenLegWinnerId: completedTiebreak?.winner_id ?? null,
    tiebreakMatch: activeTiebreak,
    status,
    allowedForms,
    selectedForm,
    winnerId: completedTiebreak?.winner_id ?? null,
  };
}

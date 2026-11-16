import type { PlayerRow, MatchRow } from '@/types/rows';
import type { GroupStanding } from './phase-engine';
import { getEffectiveMatchLegs } from './match-resolution';

export interface GroupMatrixMatchCell {
  opponentId: string;
  isDiagonal: boolean;
  matchId: string | null;
  round: number | null;
  matchOrder: number | null;
  status: MatchRow['status'] | null;
  myLegsWon: number | null;
  opponentLegsWon: number | null;
  isWinner: boolean;
  isWalkover?: boolean;
  boardId: string | null;
  refereeId: string | null;
  myAverage: number | null;
  opponentAverage: number | null;
}

export interface GroupMatrixRow {
  player: PlayerRow;
  rank: number;
  seed: number | null;
  isQualifying: boolean;
  isWildcardZone?: boolean;
  cells: GroupMatrixMatchCell[];
  played: number;
  wins: number;
  losses: number;
  legsFor: number;
  legsAgainst: number;
  legDifference: number;
  points: number;
  threeDartAvg: number | null;
  doublePercentage?: number | null;
  doublesHit?: number;
  doublesAttempts?: number;
}

export interface GroupMatrixModel {
  groupNumber: number;
  players: PlayerRow[];
  rows: GroupMatrixRow[];
  qualifiersPerGroup: number;
  wildcardPlayerIds?: Set<string>;
}

/**
 * Builds a round-robin crosstable matrix combining head-to-head match fixtures
 * and aggregate standings into a single tabular view.
 */
export function buildGroupMatrix(
  standings: GroupStanding[],
  matches: MatchRow[],
  qualifiersPerGroup = 2,
  wildcardPlayerIds?: Set<string>
): GroupMatrixModel {
  const targetGroupNumber = standings[0]?.groupNumber;
  const groupMatches = targetGroupNumber != null
    ? matches.filter((m) => m.group_number == null || m.group_number === targetGroupNumber)
    : matches;

  // Sort standings by rank: wins desc, leg diff desc, tiebreaker match, legs for desc, seed asc
  const sortedStandings = [...standings].sort((a, b) => {
    if (a.wins !== b.wins) return b.wins - a.wins;
    const diffA = a.legsFor - a.legsAgainst;
    const diffB = b.legsFor - b.legsAgainst;
    if (diffA !== diffB) return diffB - diffA;

    // Completed tiebreak match between tied players (winner higher)
    const tiebreak = groupMatches.find(
      (m) =>
        (Boolean(m.is_tiebreaker) || m.legs_to_win === 1) &&
        (m.status === 'completed' || m.status === 'walkover') &&
        ((m.player1_id === a.player.id && m.player2_id === b.player.id) ||
         (m.player1_id === b.player.id && m.player2_id === a.player.id))
    );
    if (tiebreak && tiebreak.winner_id) {
      if (tiebreak.winner_id === a.player.id) return -1;
      if (tiebreak.winner_id === b.player.id) return 1;
    }

    if (a.legsFor !== b.legsFor) return b.legsFor - a.legsFor;
    return (a.player.seed_number ?? Number.MAX_SAFE_INTEGER) - (b.player.seed_number ?? Number.MAX_SAFE_INTEGER);
  });

  // Establish deterministic summoning order for matches in this group
  const sortedMatches = [...groupMatches].sort((a, b) => {
    if (a.round !== b.round) return (a.round ?? 0) - (b.round ?? 0);
    if (a.match_order !== b.match_order) return (a.match_order ?? 0) - (b.match_order ?? 0);
    return (a.id ?? '').localeCompare(b.id ?? '');
  });

  const groupMatchOrderMap = new Map<string, number>();
  sortedMatches.forEach((m, idx) => {
    if (m.id) {
      groupMatchOrderMap.set(m.id, idx + 1);
    }
  });

  const players = sortedStandings.map((s) => s.player);
  const rows: GroupMatrixRow[] = [];

  for (let i = 0; i < sortedStandings.length; i++) {
    const standing = sortedStandings[i];
    const p = standing.player;
    const rank = i + 1;
    const isQualifying = rank <= qualifiersPerGroup;
    const isWildcardZone = !isQualifying && Boolean(wildcardPlayerIds?.has(p.id));
    const cells: GroupMatrixMatchCell[] = [];

    for (let j = 0; j < players.length; j++) {
      const opponent = players[j];

      // Diagonal self-match
      if (p.id === opponent.id) {
        cells.push({
          opponentId: opponent.id,
          isDiagonal: true,
          matchId: null,
          round: null,
          matchOrder: null,
          status: null,
          myLegsWon: null,
          opponentLegsWon: null,
          isWinner: false,
          isWalkover: false,
          boardId: null,
          refereeId: null,
          myAverage: null,
          opponentAverage: null,
        });
        continue;
      }

      // Find match between p and opponent
      const match = matches.find(
        (m) =>
          (m.player1_id === p.id && m.player2_id === opponent.id) ||
          (m.player1_id === opponent.id && m.player2_id === p.id)
      );

      if (!match) {
        cells.push({
          opponentId: opponent.id,
          isDiagonal: false,
          matchId: null,
          round: null,
          matchOrder: null,
          status: null,
          myLegsWon: null,
          opponentLegsWon: null,
          isWinner: false,
          isWalkover: false,
          boardId: null,
          refereeId: null,
          myAverage: null,
          opponentAverage: null,
        });
        continue;
      }

      const { player1Legs, player2Legs, isWalkover } = getEffectiveMatchLegs(match);
      const isP1 = match.player1_id === p.id;
      const myLegs = isP1 ? player1Legs : player2Legs;
      const oppLegs = isP1 ? player2Legs : player1Legs;
      const isCompleted = match.status === 'completed' || match.status === 'walkover';
      const isWinner = isCompleted && match.winner_id === p.id;
      const matchOrder = groupMatchOrderMap.get(match.id) ?? match.match_order ?? null;

      const rawMyAvg = isP1 ? match.player1_average : match.player2_average;
      const rawOppAvg = isP1 ? match.player2_average : match.player1_average;
      const myAverage =
        rawMyAvg != null && !isNaN(Number(rawMyAvg)) && Number(rawMyAvg) > 0
          ? Number(Number(rawMyAvg).toFixed(1))
          : null;
      const opponentAverage =
        rawOppAvg != null && !isNaN(Number(rawOppAvg)) && Number(rawOppAvg) > 0
          ? Number(Number(rawOppAvg).toFixed(1))
          : null;

      cells.push({
        opponentId: opponent.id,
        isDiagonal: false,
        matchId: match.id,
        round: match.round,
        matchOrder,
        status: match.status,
        myLegsWon: myLegs,
        opponentLegsWon: oppLegs,
        isWinner,
        isWalkover,
        boardId: match.board_id,
        refereeId: match.referee_id,
        myAverage,
        opponentAverage,
      });
    }

    const losses = standing.played - standing.wins;
    const legDifference = standing.legsFor - standing.legsAgainst;

    // Collect all valid match averages for player p in this group (in-progress and completed)
    const playerMatchAvgs: number[] = [];
    for (const m of groupMatches) {
      if (m.player1_id !== p.id && m.player2_id !== p.id) continue;
      if (m.status === 'pending') continue;
      const rawAvg = m.player1_id === p.id ? m.player1_average : m.player2_average;
      if (rawAvg != null && !isNaN(Number(rawAvg)) && Number(rawAvg) > 0) {
        playerMatchAvgs.push(Number(rawAvg));
      }
    }
    const threeDartAvg =
      playerMatchAvgs.length > 0
        ? Number((playerMatchAvgs.reduce((sum, v) => sum + v, 0) / playerMatchAvgs.length).toFixed(1))
        : null;

    rows.push({
      player: p,
      rank,
      seed: p.seed_number ?? null,
      isQualifying,
      isWildcardZone,
      cells,
      played: standing.played,
      wins: standing.wins,
      losses: Math.max(0, losses),
      legsFor: standing.legsFor,
      legsAgainst: standing.legsAgainst,
      legDifference,
      points: standing.points ?? standing.wins,
      threeDartAvg,
      doublePercentage: standing.doublePercentage,
      doublesHit: standing.doublesHit,
      doublesAttempts: standing.doublesAttempts,
    });
  }

  return {
    groupNumber: standings[0]?.groupNumber ?? 1,
    players,
    rows,
    qualifiersPerGroup,
    wildcardPlayerIds,
  };
}

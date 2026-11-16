import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import { parseTournamentPhases, createDefaultTournamentPhases, type TournamentPhase } from './phases';
import { getGroupStandings, resolveWildcardPlayerIds, type GroupStanding } from './phase-engine';

export interface PlayerInPlayMatchSummary {
  id: string;
  round: number;
  matchOrder: number;
  status: MatchRow['status'];
  gameMode: string;
  legsToWin: number;
  groupNumber: number | null;
  phaseIndex: number;
  boardId: string | null;
  boardNumber: number | null;
  isPlayer1: boolean;
  opponent: PlayerRow | null;
  myLegsWon: number;
  opponentLegsWon: number;
  myScore: number;
  opponentScore: number;
  referee: PlayerRow | null;
  isMyTurn: boolean;
  isCompleted: boolean;
  winnerId: string | null;
  isWinner: boolean;
}

export interface PlayerRefereeMatchSummary {
  id: string;
  round: number;
  matchOrder: number;
  status: MatchRow['status'];
  groupNumber: number | null;
  phaseIndex: number;
  boardId: string | null;
  boardNumber: number | null;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  player1LegsWon: number;
  player2LegsWon: number;
  isCompleted: boolean;
  winnerId: string | null;
}

export interface GroupOverview {
  groupNumber: number;
  standings: GroupStanding[];
  matches: MatchRow[];
}

export interface PlayerGroupContext {
  phaseIndex: number;
  phaseName: string;
  groupNumber: number;
  rank: number;
  totalPlayers: number;
  standing: GroupStanding | null;
  standings: GroupStanding[];
  qualifiersPerGroup: number;
  wildcardPlayerIds?: string[];
  isQualifying: boolean;
  matches: MatchRow[];
}

export interface PlayerInPlayStats {
  matchesPlayed: number;
  matchesWon: number;
  legsWon: number;
  legsLost: number;
}

export interface PlayerInPlayState {
  player: PlayerRow;
  activeMatch: PlayerInPlayMatchSummary | null;
  activeRefereeDuty: PlayerRefereeMatchSummary | null;
  nextMatch: PlayerInPlayMatchSummary | null;
  upcomingRefereeDuty: PlayerRefereeMatchSummary | null;
  completedMatches: PlayerInPlayMatchSummary[];
  groupContext: PlayerGroupContext | null;
  allGroups: GroupOverview[];
  stats: PlayerInPlayStats;
  isEliminated: boolean;
}

const SETTLED_STATUSES = new Set(['completed', 'walkover']);

function summarizePlayerMatch(
  match: MatchRow,
  playerId: string,
  playerMap: Map<string, PlayerRow>,
  boardMap: Map<string, BoardRow>,
  defaultGameMode: string,
  defaultLegsToWin: number
): PlayerInPlayMatchSummary {
  const isPlayer1 = match.player1_id === playerId;
  const opponentId = isPlayer1 ? match.player2_id : match.player1_id;
  const opponent = opponentId ? playerMap.get(opponentId) ?? null : null;
  const referee = match.referee_id ? playerMap.get(match.referee_id) ?? null : null;
  const board = match.board_id ? boardMap.get(match.board_id) ?? null : null;

  const myLegsWon = isPlayer1 ? match.player1_legs_won : match.player2_legs_won;
  const opponentLegsWon = isPlayer1 ? match.player2_legs_won : match.player1_legs_won;
  const myScore = isPlayer1 ? match.player1_score : match.player2_score;
  const opponentScore = isPlayer1 ? match.player2_score : match.player1_score;

  const isCompleted = SETTLED_STATUSES.has(match.status);
  const isWinner = isCompleted && match.winner_id === playerId;

  return {
    id: match.id,
    round: match.round,
    matchOrder: match.match_order,
    status: match.status,
    gameMode: match.game_mode || defaultGameMode,
    legsToWin: match.legs_to_win || defaultLegsToWin,
    groupNumber: match.group_number,
    phaseIndex: match.phase_index ?? 0,
    boardId: match.board_id,
    boardNumber: board?.board_number ?? null,
    isPlayer1,
    opponent,
    myLegsWon,
    opponentLegsWon,
    myScore,
    opponentScore,
    referee,
    isMyTurn: match.current_turn_player_id === playerId,
    isCompleted,
    winnerId: match.winner_id,
    isWinner,
  };
}

function summarizeRefereeMatch(
  match: MatchRow,
  playerMap: Map<string, PlayerRow>,
  boardMap: Map<string, BoardRow>
): PlayerRefereeMatchSummary {
  const player1 = match.player1_id ? playerMap.get(match.player1_id) ?? null : null;
  const player2 = match.player2_id ? playerMap.get(match.player2_id) ?? null : null;
  const board = match.board_id ? boardMap.get(match.board_id) ?? null : null;

  return {
    id: match.id,
    round: match.round,
    matchOrder: match.match_order,
    status: match.status,
    groupNumber: match.group_number,
    phaseIndex: match.phase_index ?? 0,
    boardId: match.board_id,
    boardNumber: board?.board_number ?? null,
    player1,
    player2,
    player1LegsWon: match.player1_legs_won,
    player2LegsWon: match.player2_legs_won,
    isCompleted: SETTLED_STATUSES.has(match.status),
    winnerId: match.winner_id,
  };
}

/**
 * Derives a player's real-time perspective of their tournament standing, active matches,
 * refereeing duties, and group standings.
 */
export function derivePlayerInPlayState(
  playerId: string,
  tournament: TournamentRow,
  matches: MatchRow[],
  players: PlayerRow[],
  boards: BoardRow[],
  phases?: TournamentPhase[]
): PlayerInPlayState | null {
  const player = players.find((p) => p.id === playerId);
  if (!player) return null;

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const boardMap = new Map(boards.map((b) => [b.id, b]));

  const resolvedPhases =
    phases && phases.length > 0
      ? phases
      : (() => {
          const stored = parseTournamentPhases(tournament.phases);
          return stored.length ? stored : createDefaultTournamentPhases('single_elimination', tournament.max_players);
        })();

  // Filter player matches
  const myMatches = matches.filter(
    (m) => m.player1_id === playerId || m.player2_id === playerId
  );

  // Filter matches where this player is assigned as referee
  const myRefereeMatches = matches.filter((m) => m.referee_id === playerId);

  // Active match: currently in_progress or calling (prefer in_progress)
  const activeMatchRow =
    myMatches.find((m) => m.status === 'in_progress') ||
    myMatches.find((m) => m.status === 'calling') ||
    null;

  const activeMatch = activeMatchRow
    ? summarizePlayerMatch(activeMatchRow, playerId, playerMap, boardMap, tournament.game_mode, tournament.legs_to_win)
    : null;

  // Next match: first pending match
  const pendingMatches = myMatches
    .filter((m) => m.status === 'pending')
    .sort((a, b) => {
      const pDiff = (a.phase_index ?? 0) - (b.phase_index ?? 0);
      if (pDiff !== 0) return pDiff;
      if (a.round !== b.round) return a.round - b.round;
      return a.match_order - b.match_order;
    });

  const nextMatchRow = !activeMatch && pendingMatches.length > 0 ? pendingMatches[0] : null;
  const nextMatch = nextMatchRow
    ? summarizePlayerMatch(nextMatchRow, playerId, playerMap, boardMap, tournament.game_mode, tournament.legs_to_win)
    : null;

  // Active referee duty
  const activeRefRow =
    myRefereeMatches.find((m) => m.status === 'in_progress') ||
    myRefereeMatches.find((m) => m.status === 'calling') ||
    null;

  const activeRefereeDuty = activeRefRow
    ? summarizeRefereeMatch(activeRefRow, playerMap, boardMap)
    : null;

  // Upcoming referee duty: first pending referee match
  const pendingRefMatches = myRefereeMatches
    .filter((m) => m.status === 'pending')
    .sort((a, b) => {
      const pDiff = (a.phase_index ?? 0) - (b.phase_index ?? 0);
      if (pDiff !== 0) return pDiff;
      if (a.round !== b.round) return a.round - b.round;
      return a.match_order - b.match_order;
    });

  const upcomingRefRow = !activeRefereeDuty && pendingRefMatches.length > 0 ? pendingRefMatches[0] : null;
  const upcomingRefereeDuty = upcomingRefRow
    ? summarizeRefereeMatch(upcomingRefRow, playerMap, boardMap)
    : null;

  // Completed matches
  const completedMatches = myMatches
    .filter((m) => SETTLED_STATUSES.has(m.status))
    .sort((a, b) => {
      const pDiff = (b.phase_index ?? 0) - (a.phase_index ?? 0);
      if (pDiff !== 0) return pDiff;
      if (b.round !== a.round) return b.round - a.round;
      return b.match_order - a.match_order;
    })
    .map((m) => summarizePlayerMatch(m, playerId, playerMap, boardMap, tournament.game_mode, tournament.legs_to_win));

  // Compute stats across all completed matches
  let matchesWon = 0;
  let legsWon = 0;
  let legsLost = 0;
  for (const m of completedMatches) {
    if (m.isWinner) matchesWon++;
    legsWon += m.myLegsWon;
    legsLost += m.opponentLegsWon;
  }
  const stats: PlayerInPlayStats = {
    matchesPlayed: completedMatches.length,
    matchesWon,
    legsWon,
    legsLost,
  };

  // Group context & All groups overview
  // Find if there is an active/relevant group phase
  // Determine phaseIndex: check active match or next match or the latest group match
  const groupMatches = matches.filter((m) => m.group_number != null);
  const myGroupMatch = myMatches.find((m) => m.group_number != null);

  let groupContext: PlayerGroupContext | null = null;
  const allGroups: GroupOverview[] = [];

  if (groupMatches.length > 0) {
    const targetPhaseIndex = myGroupMatch?.phase_index ?? groupMatches[0].phase_index ?? 0;
    const phase = resolvedPhases[targetPhaseIndex];
    const phaseMatches = matches.filter((m) => (m.phase_index ?? 0) === targetPhaseIndex);
    const groupCount = phase?.format === 'round_robin' ? 1 : (phase?.groupCount ?? 1);
    const qualifiersPerGroup = phase?.qualifiersPerGroup ?? 2;

    const groupStandings = getGroupStandings(phaseMatches, players, groupCount);

    groupStandings.forEach((standings, idx) => {
      const gNum = idx + 1;
      const gMatches = phaseMatches.filter((m) => m.group_number === gNum);
      allGroups.push({
        groupNumber: gNum,
        standings,
        matches: gMatches,
      });
    });

    if (myGroupMatch && myGroupMatch.group_number != null) {
      const myGroupNumber = myGroupMatch.group_number;
      const targetGroupOverview = allGroups.find((g) => g.groupNumber === myGroupNumber);
      const standings = targetGroupOverview?.standings ?? [];
      const rank = standings.findIndex((s) => s.player.id === playerId) + 1;
      const standing = rank > 0 ? standings[rank - 1] : null;

      const wildcardIds = phase?.wildcardCount && phase.wildcardCount > 0
        ? Array.from(resolveWildcardPlayerIds(
            groupStandings,
            qualifiersPerGroup,
            Boolean(phase.extraQualifierForLargerGroups),
            phase.wildcardCount,
            phaseMatches
          ))
        : undefined;

      groupContext = {
        phaseIndex: targetPhaseIndex,
        phaseName: phase?.name ?? `Group Phase`,
        groupNumber: myGroupNumber,
        rank: rank > 0 ? rank : standings.length + 1,
        totalPlayers: standings.length,
        standing,
        standings,
        qualifiersPerGroup,
        wildcardPlayerIds: wildcardIds,
        isQualifying: rank > 0 && rank <= qualifiersPerGroup,
        matches: targetGroupOverview?.matches ?? [],
      };
    }
  }

  const isGroupFormatPhase = (phase: TournamentPhase | undefined) =>
    phase?.format === 'groups' || phase?.format === 'round_robin';

  const hasKnockoutMatches = myMatches.some(
    (m) => !isGroupFormatPhase(resolvedPhases[m.phase_index ?? 0])
  );

  let isEliminated = false;
  if (!activeMatch && !nextMatch && tournament.status === 'in_progress') {
    if (hasKnockoutMatches) {
      const knockoutCompleted = completedMatches.find(
        (m) => !isGroupFormatPhase(resolvedPhases[m.phaseIndex])
      );
      if (knockoutCompleted && !knockoutCompleted.isWinner) {
        isEliminated = true;
      }
    } else if (
      groupContext &&
      groupContext.matches.length > 0 &&
      groupContext.matches.every((m) => SETTLED_STATUSES.has(m.status))
    ) {
      const isWildcard = Boolean(groupContext.wildcardPlayerIds?.includes(playerId));
      if (!groupContext.isQualifying && !isWildcard) {
        isEliminated = true;
      }
    }
  }

  return {
    player,
    activeMatch,
    activeRefereeDuty,
    nextMatch,
    upcomingRefereeDuty,
    completedMatches,
    groupContext,
    allGroups,
    stats,
    isEliminated,
  };
}

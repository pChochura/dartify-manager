export interface RefereeSelectionPlayer {
  id: string;
  nickname: string;
  seed_number?: number | null;
}

export interface RefereeSelectionMatch {
  id: string;
  group_number?: number | null;
  round?: number | null;
  match_order?: number | null;
  player1_id?: string | null;
  player2_id?: string | null;
  referee_id?: string | null;
  status?: string | null;
  board_id?: string | null;
  winner_id?: string | null;
  ended_at?: string | null;
  updated_at?: string | null;
}

export interface RefereeSelectionBoard {
  id: string;
  board_number: number;
}

export interface RefereeOption {
  playerId: string;
  nickname: string;
  seedNumber: number | null;
  isRecommended: boolean;
  isSameGroup: boolean;
  isByeInRound: boolean;
  isCurrentlyPlaying: boolean;
  currentBoardNumber: number | null;
  dutyCount: number;
  isStillInGame: boolean;
  isRecentlyFinished: boolean;
  finishedAt: string | null;
}

export interface GroupedRefereeOptions {
  recommended: RefereeOption[];
  others: RefereeOption[];
}

export interface GetGroupedRefereeCandidatesParams {
  match: RefereeSelectionMatch;
  allMatches: RefereeSelectionMatch[];
  players: RefereeSelectionPlayer[];
  boards?: RefereeSelectionBoard[];
}

/**
 * Returns prioritized and grouped referee candidates for a given match:
 * 1. Recommended group:
 *    - For group stage matches: idle/bye players from the same group (excluding match players).
 *    - For knockout matches: players from the origin groups of player 1 / player 2 or idle/bye players.
 * 2. Other participants: all other tournament players (excluding match players).
 *
 * Within each group, candidates are prioritized:
 * 1. Availability: Not currently playing on an active board
 * 2. Bye status: Bye/idle in the current round
 * 3. Fairness: Lowest cumulative referee duty count
 * 4. Seed / alphabetical tiebreak
 */
export function getGroupedRefereeCandidates({
  match,
  allMatches,
  players,
  boards = [],
}: GetGroupedRefereeCandidatesParams): GroupedRefereeOptions {
  const matchPlayerIds = new Set(
    [match.player1_id, match.player2_id].filter(Boolean) as string[]
  );

  // Eligible players: all registered players except the 2 competing in this match
  const eligiblePlayers = players.filter((p) => !matchPlayerIds.has(p.id));

  // Map board IDs to board numbers for quick lookup
  const boardNumberMap = new Map<string, number>();
  for (const b of boards) {
    boardNumberMap.set(b.id, b.board_number);
  }

  // Find currently active matches ('calling' or 'in_progress')
  const activePlayingMap = new Map<string, number | null>();
  for (const m of allMatches) {
    if (m.status === 'calling' || m.status === 'in_progress') {
      const bNum = m.board_id ? boardNumberMap.get(m.board_id) ?? null : null;
      if (m.player1_id) activePlayingMap.set(m.player1_id, bNum);
      if (m.player2_id) activePlayingMap.set(m.player2_id, bNum);
    }
  }

  // Calculate cumulative referee duty count across all matches
  const dutyCounts = new Map<string, number>();
  for (const p of eligiblePlayers) {
    dutyCounts.set(p.id, 0);
  }
  for (const m of allMatches) {
    if (m.referee_id && dutyCounts.has(m.referee_id)) {
      dutyCounts.set(m.referee_id, (dutyCounts.get(m.referee_id) ?? 0) + 1);
    }
  }

  // Group membership resolution: map player ID -> Set of group numbers
  const playerGroupsMap = new Map<string, Set<number>>();
  for (const m of allMatches) {
    if (m.group_number !== null && m.group_number !== undefined) {
      if (m.player1_id) {
        let set = playerGroupsMap.get(m.player1_id);
        if (!set) {
          set = new Set();
          playerGroupsMap.set(m.player1_id, set);
        }
        set.add(m.group_number);
      }
      if (m.player2_id) {
        let set = playerGroupsMap.get(m.player2_id);
        if (!set) {
          set = new Set();
          playerGroupsMap.set(m.player2_id, set);
        }
        set.add(m.group_number);
      }
    }
  }

  // Determine players who have matches in the same round as this match
  const matchRound = match.round ?? 1;
  const matchGroup = match.group_number;
  const playingThisRoundPlayerIds = new Set<string>();

  for (const m of allMatches) {
    const isSameGroupOrBracket =
      matchGroup !== null && matchGroup !== undefined
        ? m.group_number === matchGroup
        : m.group_number === null || m.group_number === undefined;

    if (isSameGroupOrBracket && (m.round ?? 1) === matchRound) {
      if (m.player1_id) playingThisRoundPlayerIds.add(m.player1_id);
      if (m.player2_id) playingThisRoundPlayerIds.add(m.player2_id);
    }
  }

  // Target groups to consider "recommended"
  const recommendedGroupNumbers = new Set<number>();
  if (matchGroup !== null && matchGroup !== undefined) {
    recommendedGroupNumbers.add(matchGroup);
  } else {
    // For knockout matches, recommend players from player1's and player2's origin groups
    if (match.player1_id) {
      const g1 = playerGroupsMap.get(match.player1_id);
      if (g1) g1.forEach((g) => recommendedGroupNumbers.add(g));
    }
    if (match.player2_id) {
      const g2 = playerGroupsMap.get(match.player2_id);
      if (g2) g2.forEach((g) => recommendedGroupNumbers.add(g));
    }
  }

  const buildOption = (player: RefereeSelectionPlayer): RefereeOption => {
    const playerGroups = playerGroupsMap.get(player.id);
    const isSameGroup =
      matchGroup !== null && matchGroup !== undefined
        ? Boolean(playerGroups && playerGroups.has(matchGroup))
        : false;

    let hasRecommendedGroup = false;
    if (playerGroups && recommendedGroupNumbers.size > 0) {
      playerGroups.forEach((g) => {
        if (recommendedGroupNumbers.has(g)) hasRecommendedGroup = true;
      });
    }

    const isByeInRound = !playingThisRoundPlayerIds.has(player.id);
    const isCurrentlyPlaying = activePlayingMap.has(player.id);
    const currentBoardNumber = activePlayingMap.get(player.id) ?? null;
    const dutyCount = dutyCounts.get(player.id) ?? 0;

    const playerMatches = allMatches.filter(
      (m) => m.player1_id === player.id || m.player2_id === player.id
    );

    const hasSettledMatches = playerMatches.some(
      (m) => m.status === 'completed' || m.status === 'walkover'
    );
    const hasUnsettledMatches = playerMatches.some(
      (m) =>
        m.status !== 'completed' &&
        m.status !== 'walkover' &&
        m.status !== 'cancelled' &&
        m.status !== 'bye'
    );

    const isRecentlyFinished = hasSettledMatches && !hasUnsettledMatches;
    const isStillInGame = !isRecentlyFinished;

    let finishedAt: string | null = null;
    if (isRecentlyFinished) {
      for (const m of playerMatches) {
        if (m.status === 'completed' || m.status === 'walkover') {
          const t = m.ended_at || m.updated_at || null;
          if (t && (!finishedAt || t > finishedAt)) {
            finishedAt = t;
          }
        }
      }
    }

    const isRecommended =
      recommendedGroupNumbers.size > 0
        ? hasRecommendedGroup
        : (isByeInRound && isStillInGame) || isRecentlyFinished;

    return {
      playerId: player.id,
      nickname: player.nickname,
      seedNumber: player.seed_number ?? null,
      isRecommended,
      isSameGroup,
      isByeInRound,
      isCurrentlyPlaying,
      currentBoardNumber,
      dutyCount,
      isStillInGame,
      isRecentlyFinished,
      finishedAt,
    };
  };

  const sortCandidates = (a: RefereeOption, b: RefereeOption): number => {
    // 1. Availability: not currently playing on a board
    if (a.isCurrentlyPlaying !== b.isCurrentlyPlaying) {
      return a.isCurrentlyPlaying ? 1 : -1;
    }

    // 2. Players still in the game prioritized over players who finished
    if (a.isStillInGame !== b.isStillInGame) {
      return a.isStillInGame ? -1 : 1;
    }

    // 3. For players still in the game: prioritize bye/idle in this round
    if (a.isStillInGame && a.isByeInRound !== b.isByeInRound) {
      return a.isByeInRound ? -1 : 1;
    }

    // 4. For players who finished the tournament: prioritize who recently finished (latest finishedAt first)
    if (a.isRecentlyFinished && b.isRecentlyFinished) {
      if (a.finishedAt && b.finishedAt && a.finishedAt !== b.finishedAt) {
        return b.finishedAt.localeCompare(a.finishedAt);
      }
      if (a.finishedAt && !b.finishedAt) return -1;
      if (!a.finishedAt && b.finishedAt) return 1;
    }

    // 5. Fairness: Lowest cumulative referee duty count
    if (a.dutyCount !== b.dutyCount) {
      return a.dutyCount - b.dutyCount;
    }

    // 6. Seed number tiebreak
    const seedA = a.seedNumber ?? Number.MAX_SAFE_INTEGER;
    const seedB = b.seedNumber ?? Number.MAX_SAFE_INTEGER;
    if (seedA !== seedB) {
      return seedA - seedB;
    }

    // 7. Alphabetical tiebreak
    return a.nickname.localeCompare(b.nickname);
  };

  const recommended: RefereeOption[] = [];
  const others: RefereeOption[] = [];

  for (const player of eligiblePlayers) {
    const option = buildOption(player);
    if (option.isRecommended) {
      recommended.push(option);
    } else {
      others.push(option);
    }
  }

  recommended.sort(sortCandidates);
  others.sort(sortCandidates);

  return { recommended, others };
}

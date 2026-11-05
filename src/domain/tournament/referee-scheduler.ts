export interface RefereeCandidate {
  id: string;
  seed_number?: number | null;
}

export interface MatchRefereeTarget {
  id?: string;
  round?: number | null;
  match_order?: number | null;
  player1_id?: string | null;
  player2_id?: string | null;
  referee_id?: string | null;
  group_number?: number | null;
  status?: string | null;
}

/**
 * Assigns referees fairly to group stage matches from idle or bye players in the same group.
 * If a group has fewer than 3 players, refereeing cannot be self-hosted, so referee_id remains null.
 */
export function assignGroupReferees<T extends MatchRefereeTarget>(
  groupPlayers: RefereeCandidate[],
  matches: T[]
): T[] {
  if (groupPlayers.length < 3 || matches.length === 0) {
    return matches.map((match) => ({ ...match, referee_id: null }));
  }

  const dutyCounts = new Map<string, number>();
  for (const player of groupPlayers) {
    dutyCounts.set(player.id, 0);
  }

  // Group matches by round to identify bye players per round
  const matchesByRound = new Map<number, T[]>();
  for (const match of matches) {
    const round = match.round ?? 1;
    const roundList = matchesByRound.get(round) ?? [];
    roundList.push(match);
    matchesByRound.set(round, roundList);
  }

  const rounds = Array.from(matchesByRound.keys()).sort((a, b) => a - b);
  const updatedMatches: T[] = [];

  for (const round of rounds) {
    const roundMatches = matchesByRound.get(round)!;
    const playingPlayerIds = new Set<string>();
    for (const match of roundMatches) {
      if (match.player1_id) playingPlayerIds.add(match.player1_id);
      if (match.player2_id) playingPlayerIds.add(match.player2_id);
    }

    // Players with a bye in this round
    const byePlayerIds = new Set(
      groupPlayers
        .filter((player) => !playingPlayerIds.has(player.id))
        .map((player) => player.id)
    );

    const assignedThisRound = new Set<string>();

    for (const match of roundMatches) {
      const p1 = match.player1_id;
      const p2 = match.player2_id;

      // Candidates from the group who are not playing in THIS match
      const candidates = groupPlayers.filter(
        (p) => p.id !== p1 && p.id !== p2
      );

      if (candidates.length === 0) {
        updatedMatches.push({ ...match, referee_id: null });
        continue;
      }

      // Priority sorting:
      // 1. Bye player in this round who hasn't been assigned yet this round
      // 2. Player not yet assigned in this round
      // 3. Lowest total duty count
      // 4. Deterministic tiebreak: seed_number or player id
      candidates.sort((a, b) => {
        const aIsByeUnassigned = byePlayerIds.has(a.id) && !assignedThisRound.has(a.id);
        const bIsByeUnassigned = byePlayerIds.has(b.id) && !assignedThisRound.has(b.id);
        if (aIsByeUnassigned !== bIsByeUnassigned) {
          return aIsByeUnassigned ? -1 : 1;
        }

        const aNotAssigned = !assignedThisRound.has(a.id);
        const bNotAssigned = !assignedThisRound.has(b.id);
        if (aNotAssigned !== bNotAssigned) {
          return aNotAssigned ? -1 : 1;
        }

        const dutiesA = dutyCounts.get(a.id) ?? 0;
        const dutiesB = dutyCounts.get(b.id) ?? 0;
        if (dutiesA !== dutiesB) {
          return dutiesA - dutiesB;
        }

        const seedA = a.seed_number ?? Number.MAX_SAFE_INTEGER;
        const seedB = b.seed_number ?? Number.MAX_SAFE_INTEGER;
        if (seedA !== seedB) {
          return seedA - seedB;
        }

        return a.id.localeCompare(b.id);
      });

      const chosen = candidates[0];
      dutyCounts.set(chosen.id, (dutyCounts.get(chosen.id) ?? 0) + 1);
      assignedThisRound.add(chosen.id);

      updatedMatches.push({ ...match, referee_id: chosen.id });
    }
  }

  return updatedMatches;
}

export interface GroupPartitionResult<P extends RefereeCandidate = RefereeCandidate> {
  playerGroupMap: Map<string, number>;
  eliminatedByGroup: Map<number, P[]>;
  qualifiers: P[];
}

/**
 * Partitions group standings into qualifiers and eliminated players per group.
 */
export function partitionGroupStandings<P extends RefereeCandidate = RefereeCandidate>(
  standings: Array<Array<{ groupNumber: number; player: P }>>,
  qualifiersPerGroup: number,
  extraQualifierForLargerGroups = false
): GroupPartitionResult<P> {
  const playerGroupMap = new Map<string, number>();
  const eliminatedByGroup = new Map<number, P[]>();
  const qualifiers: P[] = [];

  const minGroupSize = standings.length > 0
    ? Math.min(...standings.map((g) => g.length))
    : Number.MAX_SAFE_INTEGER;

  for (const group of standings) {
    if (group.length === 0) continue;
    const groupNum = group[0].groupNumber;
    const isLarger = extraQualifierForLargerGroups && group.length > minGroupSize;
    const qCount = isLarger ? qualifiersPerGroup + 1 : qualifiersPerGroup;
    const limit = Math.min(group.length, qCount);

    const groupQualifiers = group.slice(0, limit);
    const groupEliminated = group.slice(limit);

    for (const standing of group) {
      playerGroupMap.set(standing.player.id, groupNum);
    }
    for (const standing of groupQualifiers) {
      qualifiers.push(standing.player);
    }
    eliminatedByGroup.set(
      groupNum,
      groupEliminated.map((s) => s.player)
    );
  }

  return { playerGroupMap, eliminatedByGroup, qualifiers };
}

export interface AssignKnockoutRound1Options {
  hasReferees?: boolean;
  randomFn?: () => number;
}

/**
 * Assigns referees to the first round of an elimination bracket immediately after groups.
 * Preference order:
 * 1. Players STILL IN THE GAME who are idle (e.g. Round 1 BYE players).
 * 2. Players who RECENTLY FINISHED the tournament (eliminated players from groups, balancing least duties and highest standings rank).
 * Guarantees that a referee is NEVER a player currently playing in that match or in Round 1.
 */
export function assignKnockoutRound1RefereesFromGroups<T extends MatchRefereeTarget, P extends RefereeCandidate = RefereeCandidate>(
  matches: T[],
  playerGroupMap: Map<string, number>,
  eliminatedByGroup: Map<number, P[]>,
  options: AssignKnockoutRound1Options = {}
): T[] {
  const { hasReferees = true, randomFn = Math.random } = options;
  if (!hasReferees) {
    return matches.map((match) => ({ ...match, referee_id: null }));
  }

  // Identify all players competing in Round 1
  const round1PlayingIds = new Set<string>();
  for (const m of matches) {
    if ((m.round ?? 1) === 1 && m.status !== 'bye') {
      if (m.player1_id) round1PlayingIds.add(m.player1_id);
      if (m.player2_id) round1PlayingIds.add(m.player2_id);
    }
  }

  // 1. Players still in the game who have a Round 1 BYE (idle in Round 1)
  const byePlayerIds: string[] = [];
  for (const m of matches) {
    if ((m.round ?? 1) === 1 && m.status === 'bye') {
      const winnerId = m.player1_id || m.player2_id;
      if (winnerId && !round1PlayingIds.has(winnerId)) {
        byePlayerIds.push(winnerId);
      }
    }
  }

  const dutyCounts = new Map<string, number>();
  for (const list of Array.from(eliminatedByGroup.values())) {
    for (const player of list) {
      dutyCounts.set(player.id, 0);
    }
  }
  for (const id of byePlayerIds) {
    if (!dutyCounts.has(id)) dutyCounts.set(id, 0);
  }

  // 2. Players who recently finished the tournament (eliminated in groups and not in round 1)
  const allEliminated: P[] = [];
  for (const list of Array.from(eliminatedByGroup.values())) {
    for (const player of list) {
      if (!round1PlayingIds.has(player.id)) {
        allEliminated.push(player);
      }
    }
  }

  const assignedThisRound = new Set<string>();

  return matches.map((match) => {
    // Only assign to Round 1 contested matches
    if ((match.round ?? 1) !== 1 || !match.player1_id || !match.player2_id || match.status === 'bye') {
      return match;
    }

    const p1 = match.player1_id;
    const p2 = match.player2_id;

    // First: draw someone STILL IN THE GAME (Round 1 BYE player) who is not playing currently
    const availableBye = byePlayerIds.find(
      (id) => id !== p1 && id !== p2 && !assignedThisRound.has(id)
    );
    if (availableBye) {
      dutyCounts.set(availableBye, (dutyCounts.get(availableBye) ?? 0) + 1);
      assignedThisRound.add(availableBye);
      return { ...match, referee_id: availableBye };
    }

    // If not possible to draw someone still in the game, draw a player who recently finished the tournament
    const g1 = playerGroupMap.get(p1);
    const g2 = playerGroupMap.get(p2);

    const filterEligible = (list: P[]) =>
      list.filter((p) => p.id !== p1 && p.id !== p2 && !round1PlayingIds.has(p.id) && !assignedThisRound.has(p.id));

    const filterEligibleAllowingRepeat = (list: P[]) =>
      list.filter((p) => p.id !== p1 && p.id !== p2 && !round1PlayingIds.has(p.id));

    let losers1 = g1 !== undefined ? filterEligible(eliminatedByGroup.get(g1) ?? []) : [];
    let losers2 = g2 !== undefined ? filterEligible(eliminatedByGroup.get(g2) ?? []) : [];

    // If all eliminated players in group were already assigned once this round, relax assignedThisRound
    if (losers1.length === 0 && g1 !== undefined) {
      losers1 = filterEligibleAllowingRepeat(eliminatedByGroup.get(g1) ?? []);
    }
    if (losers2.length === 0 && g2 !== undefined) {
      losers2 = filterEligibleAllowingRepeat(eliminatedByGroup.get(g2) ?? []);
    }

    let candidatePool: P[];
    if (losers1.length > 0 && losers2.length > 0) {
      candidatePool = randomFn() < 0.5 ? losers1 : losers2;
    } else if (losers1.length > 0) {
      candidatePool = losers1;
    } else if (losers2.length > 0) {
      candidatePool = losers2;
    } else {
      let fallback = filterEligible(allEliminated);
      if (fallback.length === 0) {
        fallback = filterEligibleAllowingRepeat(allEliminated);
      }
      candidatePool = fallback;
    }

    if (candidatePool.length === 0) {
      return { ...match, referee_id: null };
    }

    // Rank candidates by:
    // 1. Lowest duty count in this round
    // 2. Rank in group (original index in candidatePool, e.g. 3rd place before 4th place)
    // 3. Lowest seed_number
    // 4. Player id
    const candidateRankMap = new Map<string, number>();
    candidatePool.forEach((p, idx) => candidateRankMap.set(p.id, idx));

    const sorted = [...candidatePool].sort((a, b) => {
      const dutiesA = dutyCounts.get(a.id) ?? 0;
      const dutiesB = dutyCounts.get(b.id) ?? 0;
      if (dutiesA !== dutiesB) return dutiesA - dutiesB;

      const rankA = candidateRankMap.get(a.id) ?? 0;
      const rankB = candidateRankMap.get(b.id) ?? 0;
      if (rankA !== rankB) return rankA - rankB;

      const seedA = a.seed_number ?? Number.MAX_SAFE_INTEGER;
      const seedB = b.seed_number ?? Number.MAX_SAFE_INTEGER;
      if (seedA !== seedB) return seedA - seedB;

      return a.id.localeCompare(b.id);
    });

    const chosen = sorted[0];
    dutyCounts.set(chosen.id, (dutyCounts.get(chosen.id) ?? 0) + 1);
    assignedThisRound.add(chosen.id);

    return { ...match, referee_id: chosen.id };
  });
}

export interface AssignDirectRound1Options {
  hasReferees?: boolean;
  boardsCount?: number;
}

/**
 * Assigns referees for Round 1 of direct elimination brackets (no prior groups).
 * Prioritizes players with a Round 1 BYE. If none exist and boards are limited,
 * assigns players scheduled in later match waves.
 */
export function assignKnockoutRound1RefereesDirect<T extends MatchRefereeTarget>(
  matches: T[],
  options: AssignDirectRound1Options = {}
): T[] {
  const { hasReferees = true, boardsCount } = options;
  if (!hasReferees) {
    return matches.map((match) => ({ ...match, referee_id: null }));
  }

  const round1Contested = matches.filter(
    (m) => (m.round ?? 1) === 1 && m.status !== 'bye' && m.player1_id && m.player2_id
  );

  const round1ContestedPlayers = new Set<string>();
  for (const m of round1Contested) {
    if (m.player1_id) round1ContestedPlayers.add(m.player1_id);
    if (m.player2_id) round1ContestedPlayers.add(m.player2_id);
  }

  // Identify players with a Round 1 BYE
  const byePlayerIds: string[] = [];
  for (const m of matches) {
    if ((m.round ?? 1) === 1 && m.status === 'bye') {
      const winnerId = m.player1_id || m.player2_id;
      if (winnerId && !round1ContestedPlayers.has(winnerId)) {
        byePlayerIds.push(winnerId);
      }
    }
  }

  const updatedMatches = matches.map((m) => ({ ...m }));
  const matchMap = new Map<string, T>();
  for (const m of updatedMatches) {
    if (m.id) matchMap.set(m.id, m);
  }

  if (byePlayerIds.length > 0) {
    round1Contested.forEach((m, idx) => {
      const eligibleByes = byePlayerIds.filter((id) => id !== m.player1_id && id !== m.player2_id);
      if (eligibleByes.length > 0) {
        const refId = eligibleByes[idx % eligibleByes.length];
        const target = m.id ? matchMap.get(m.id) : null;
        if (target) target.referee_id = refId;
      }
    });
    return updatedMatches;
  }

  // If no byes exist, but boards are limited (boardsCount < contested matches count):
  // Later match wave players referee earlier wave matches
  if (boardsCount && boardsCount > 0 && boardsCount < round1Contested.length) {
    const wave1 = round1Contested.slice(0, boardsCount);
    const wave2 = round1Contested.slice(boardsCount);

    const wave2PlayerIds: string[] = [];
    for (const m of wave2) {
      if (m.player1_id) wave2PlayerIds.push(m.player1_id);
      if (m.player2_id) wave2PlayerIds.push(m.player2_id);
    }

    if (wave2PlayerIds.length > 0) {
      wave1.forEach((m, idx) => {
        const eligibleWave2 = wave2PlayerIds.filter((id) => id !== m.player1_id && id !== m.player2_id);
        if (eligibleWave2.length > 0) {
          const refId = eligibleWave2[idx % eligibleWave2.length];
          const target = m.id ? matchMap.get(m.id) : null;
          if (target) target.referee_id = refId;
        }
      });
    }
  }

  return updatedMatches;
}

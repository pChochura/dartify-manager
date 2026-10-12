export interface RefereeCandidate {
  id: string;
  seed_number?: number | null;
}

export interface MatchRefereeTarget {
  id?: string;
  round?: number | null;
  player1_id?: string | null;
  player2_id?: string | null;
  referee_id?: string | null;
  group_number?: number | null;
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

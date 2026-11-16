import type { MatchRow, PlayerRow } from '@/types/rows';
import { getGroupStandings } from './phase-engine';
import { isGroupFormat } from './bracket-view';
import type { TournamentPhase } from './phases';
import { getFinalMatch } from './tv-view';

export interface PodiumEntry {
  rank: 1 | 2 | 3 | 4;
  placeKey: 'champion' | 'runnerUp' | 'thirdPlace' | 'fourthPlace';
  player: PlayerRow;
  legsWon?: number;
  legsLost?: number;
  average?: number | null;
  matchId?: string;
  photoUrl?: string | null;
}

export interface TournamentPodium {
  champion: PodiumEntry | null;
  runnerUp: PodiumEntry | null;
  thirdA: PodiumEntry | null;
  thirdB: PodiumEntry | null;
  all: PodiumEntry[];
  hasPlayoff?: boolean;
}

const phaseOf = (match: MatchRow) => match.phase_index ?? 0;

/**
 * Extracts player photo / avatar URL if present in registration data or profile.
 */
export function extractPlayerPhotoUrl(player?: PlayerRow | null): string | null {
  if (!player || !player.registration_data || typeof player.registration_data !== 'object') {
    return null;
  }
  const reg = player.registration_data as Record<string, unknown>;
  if (typeof reg.photo_url === 'string' && reg.photo_url.trim()) {
    return reg.photo_url;
  }
  if (typeof reg.avatar_url === 'string' && reg.avatar_url.trim()) {
    return reg.avatar_url;
  }
  return null;
}

/**
 * Derives the top 4 podium positions (1st Champion, 2nd Runner-up, two 3rd places)
 * for TV victory ceremony and photo backdrop display.
 */
export function getTournamentPodium(
  matches: MatchRow[],
  players: PlayerRow[],
  phases: TournamentPhase[] = []
): TournamentPodium {
  const playerMap = new Map<string, PlayerRow>(players.map((p) => [p.id, p]));
  const defaultResult: TournamentPodium = {
    champion: null,
    runnerUp: null,
    thirdA: null,
    thirdB: null,
    all: [],
  };

  if (players.length === 0 || matches.length === 0) {
    return defaultResult;
  }

  // 1. Check if the final phase of the tournament is a group/round-robin format without knockout bracket
  const overallFinalPhase = phases.length > 0 ? phases[phases.length - 1] : null;
  const isFinalPhaseGroup = overallFinalPhase ? isGroupFormat(overallFinalPhase) : (phases[0] ? isGroupFormat(phases[0]) : false);

  if (isFinalPhaseGroup) {
    const finalPhaseIndex = phases.length > 0 ? phases.length - 1 : 0;
    const finalPhaseMatches = matches
      .filter((m) => phaseOf(m) === finalPhaseIndex)
      .map((m) => ({
        ...m,
        group_number: m.group_number ?? 1,
      }));

    if (
      finalPhaseMatches.length === 0 ||
      finalPhaseMatches.some((m) => m.status === 'pending' || m.status === 'in_progress' || m.status === 'calling') ||
      !finalPhaseMatches.some((m) => m.status === 'completed' || m.status === 'walkover')
    ) {
      return defaultResult;
    }

    const finalPhase = overallFinalPhase || phases[0];
    const groupCount = finalPhase?.format === 'round_robin' ? 1 : (finalPhase?.groupCount ?? 1);
    const standings = getGroupStandings(finalPhaseMatches, players, groupCount);
    const flatStandings = standings.flat().sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      const legDiffA = a.legsFor - a.legsAgainst;
      const legDiffB = b.legsFor - b.legsAgainst;
      if (legDiffB !== legDiffA) return legDiffB - legDiffA;
      return b.legsFor - a.legsFor;
    });

    const isSingleThird = Boolean(finalPhase?.hasThirdPlaceMatch);
    const entries: PodiumEntry[] = flatStandings
      .filter((st) => Boolean(st.player))
      .slice(0, 4)
      .map((st, idx) => {
        const player = st.player;
        const rank = (idx === 0 ? 1 : idx === 1 ? 2 : idx === 2 ? 3 : 4) as 1 | 2 | 3 | 4;
        const placeKey = (idx === 0 ? 'champion' : idx === 1 ? 'runnerUp' : idx === 2 ? 'thirdPlace' : 'fourthPlace') as PodiumEntry['placeKey'];
        return {
          rank: isSingleThird && idx === 3 ? 4 : (idx === 3 ? 3 : rank),
          placeKey: isSingleThird && idx === 3 ? 'fourthPlace' : (idx === 3 ? 'thirdPlace' : placeKey),
          player,
          legsWon: st.legsFor,
          legsLost: st.legsAgainst,
          photoUrl: extractPlayerPhotoUrl(player),
        };
      });

    return {
      champion: entries[0] || null,
      runnerUp: entries[1] || null,
      thirdA: entries[2] || null,
      thirdB: entries[3] || null,
      all: entries,
      hasPlayoff: isSingleThird,
    };
  }

  // 2. Knockout bracket format (single elimination or double elimination)
  const finalMatch = getFinalMatch(matches, phases);
  if (!finalMatch || !finalMatch.winner_id) {
    return defaultResult;
  }

  const phaseIndexes = Array.from(new Set(matches.map(phaseOf))).sort((a, b) => a - b);
  const finalPhaseIndex = phaseIndexes[phaseIndexes.length - 1] ?? 0;
  const finalPhase = phases[finalPhaseIndex];

  const finalPhaseMatches = matches.filter((m) => phaseOf(m) === finalPhaseIndex);

  // In double elimination, if a repeat final is scheduled and still pending/active, tournament is not finished!
  if (finalPhase?.format === 'double_elimination') {
    const maxRound = Math.max(1, ...finalPhaseMatches.map((m) => m.round));
    const hasResetFinal =
      finalPhase.singleEliminationCutoff === false ||
      finalPhaseMatches.some((m) => Boolean(m.next_match_id && m.next_match_id === m.next_loser_match_id)) ||
      (finalPhaseMatches.filter((m) => m.round === maxRound).length === 1 &&
       finalPhaseMatches.filter((m) => m.round === maxRound - 1).length === 1);

    if (hasResetFinal) {
      const resetMatch = finalPhaseMatches.find((m) => m.round === maxRound);
      if (
        resetMatch &&
        resetMatch.status !== 'cancelled' &&
        resetMatch.status !== 'completed' &&
        resetMatch.status !== 'walkover'
      ) {
        return defaultResult;
      }
    }
  }

  let championEntry: PodiumEntry | null = null;
  let runnerUpEntry: PodiumEntry | null = null;

  if (finalMatch.winner_id) {
    const champPlayer = playerMap.get(finalMatch.winner_id);
    if (champPlayer) {
      const isP1 = finalMatch.winner_id === finalMatch.player1_id;
      championEntry = {
        rank: 1,
        placeKey: 'champion',
        player: champPlayer,
        legsWon: isP1 ? finalMatch.player1_legs_won : finalMatch.player2_legs_won,
        legsLost: isP1 ? finalMatch.player2_legs_won : finalMatch.player1_legs_won,
        average: isP1 ? finalMatch.player1_average : finalMatch.player2_average,
        matchId: finalMatch.id,
        photoUrl: extractPlayerPhotoUrl(champPlayer),
      };
    }

    const runnerUpId =
      finalMatch.winner_id === finalMatch.player1_id
        ? finalMatch.player2_id
        : finalMatch.player1_id;

    if (runnerUpId) {
      const runnerPlayer = playerMap.get(runnerUpId);
      if (runnerPlayer) {
        const isP1 = runnerUpId === finalMatch.player1_id;
        runnerUpEntry = {
          rank: 2,
          placeKey: 'runnerUp',
          player: runnerPlayer,
          legsWon: isP1 ? finalMatch.player1_legs_won : finalMatch.player2_legs_won,
          legsLost: isP1 ? finalMatch.player2_legs_won : finalMatch.player1_legs_won,
          average: isP1 ? finalMatch.player1_average : finalMatch.player2_average,
          matchId: finalMatch.id,
          photoUrl: extractPlayerPhotoUrl(runnerPlayer),
        };
      }
    }
  }

  // 3. Find 3rd place finishers:
  // Check if a 3rd place playoff match exists in the final round (round === finalMatch.round, match_order === 2)
  const playoffMatch = finalPhaseMatches.find(
    (m) =>
      m.round === finalMatch.round &&
      m.match_order === 2 &&
      m.id !== finalMatch.id &&
      (m.player1_id || m.player2_id)
  );

  // If a playoff match is scheduled or any matches in the tournament are still active, tournament is not finished!
  if (
    playoffMatch &&
    playoffMatch.status !== 'cancelled' &&
    playoffMatch.status !== 'completed' &&
    playoffMatch.status !== 'walkover'
  ) {
    return defaultResult;
  }

  if (matches.some((m) => m.status === 'in_progress' || m.status === 'calling')) {
    return defaultResult;
  }

  let thirdAEntry: PodiumEntry | null = null;
  let thirdBEntry: PodiumEntry | null = null;

  if (playoffMatch && playoffMatch.winner_id) {
    const thirdWinner = playerMap.get(playoffMatch.winner_id);
    const fourthId =
      playoffMatch.winner_id === playoffMatch.player1_id
        ? playoffMatch.player2_id
        : playoffMatch.player1_id;
    const thirdLoser = fourthId ? playerMap.get(fourthId) : null;

    if (thirdWinner) {
      const isP1 = playoffMatch.winner_id === playoffMatch.player1_id;
      thirdAEntry = {
        rank: 3,
        placeKey: 'thirdPlace',
        player: thirdWinner,
        legsWon: isP1 ? playoffMatch.player1_legs_won : playoffMatch.player2_legs_won,
        legsLost: isP1 ? playoffMatch.player2_legs_won : playoffMatch.player1_legs_won,
        average: isP1 ? playoffMatch.player1_average : playoffMatch.player2_average,
        matchId: playoffMatch.id,
        photoUrl: extractPlayerPhotoUrl(thirdWinner),
      };
    }

    if (thirdLoser) {
      const isP1 = fourthId === playoffMatch.player1_id;
      thirdBEntry = {
        rank: 4,
        placeKey: 'fourthPlace',
        player: thirdLoser,
        legsWon: isP1 ? playoffMatch.player1_legs_won : playoffMatch.player2_legs_won,
        legsLost: isP1 ? playoffMatch.player2_legs_won : playoffMatch.player1_legs_won,
        average: isP1 ? playoffMatch.player1_average : playoffMatch.player2_average,
        matchId: playoffMatch.id,
        photoUrl: extractPlayerPhotoUrl(thirdLoser),
      };
    }
  } else {
    // Standard darts knockout: Losers of the two semifinals are joint 3rd place
    const semiRound = finalMatch.round - 1;
    const semiMatches = finalPhaseMatches.filter((m) => m.round === semiRound);

    const semiLosers: Array<{ player: PlayerRow; match: MatchRow; isP1: boolean }> = [];

    for (const semi of semiMatches) {
      if (!semi.winner_id) continue;
      const loserId =
        semi.winner_id === semi.player1_id ? semi.player2_id : semi.player1_id;
      if (!loserId) continue;
      const player = playerMap.get(loserId);
      if (player) {
        semiLosers.push({
          player,
          match: semi,
          isP1: loserId === semi.player1_id,
        });
      }
    }

    if (semiLosers[0]) {
      const { player, match, isP1 } = semiLosers[0];
      thirdAEntry = {
        rank: 3,
        placeKey: 'thirdPlace',
        player,
        legsWon: isP1 ? match.player1_legs_won : match.player2_legs_won,
        legsLost: isP1 ? match.player2_legs_won : match.player1_legs_won,
        average: isP1 ? match.player1_average : match.player2_average,
        matchId: match.id,
        photoUrl: extractPlayerPhotoUrl(player),
      };
    }

    if (semiLosers[1]) {
      const { player, match, isP1 } = semiLosers[1];
      thirdBEntry = {
        rank: 3,
        placeKey: 'thirdPlace',
        player,
        legsWon: isP1 ? match.player1_legs_won : match.player2_legs_won,
        legsLost: isP1 ? match.player2_legs_won : match.player1_legs_won,
        average: isP1 ? match.player1_average : match.player2_average,
        matchId: match.id,
        photoUrl: extractPlayerPhotoUrl(player),
      };
    }
  }

  const all: PodiumEntry[] = [championEntry, runnerUpEntry, thirdAEntry, thirdBEntry].filter(
    (entry): entry is PodiumEntry => entry !== null
  );

  return {
    champion: championEntry,
    runnerUp: runnerUpEntry,
    thirdA: thirdAEntry,
    thirdB: thirdBEntry,
    all,
    hasPlayoff: Boolean(
      (playoffMatch && playoffMatch.winner_id) ||
      (finalPhase?.format === 'double_elimination' && finalPhase.singleEliminationCutoff === false) ||
      finalPhase?.hasThirdPlaceMatch
    ),
  };
}

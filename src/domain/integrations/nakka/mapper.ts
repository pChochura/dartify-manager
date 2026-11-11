import { err, ok, type Result } from '@/lib/result';
import type { TournamentPhase } from '@/domain/tournament/phases';
import { DEFAULT_POINTS_SCHEME, type PointsScheme } from '@/domain/league/types';
import type {
  NakkaTournamentApiResponse,
  PlannedNakkaImport,
  NakkaImportPlayer,
  NakkaPlayerStats,
  NakkaImportedMatch,
  PlannedNakkaLeagueImport,
  PlannedNakkaLeagueRound,
  PlannedNakkaLeaguePlayer,
  NakkaMatchDetailDto,
  NakkaMatchVisitDto,
  NakkaMatchTurn,
  NakkaMatchRichStats,
  NakkaHighCheckout,
} from './types';

/**
 * Extracts a valid Nakka tournament ID from a full URL, query string, or direct ID.
 * Examples:
 * - "https://n01darts.com/n01/tournament/comp.php?id=t_Ab1c_2345" -> "t_Ab1c_2345"
 * - "https://nakka.com/n01/tournament/comp.php?id=12345" -> "12345"
 * - "comp.php?id=t_test" -> "t_test"
 * - "t_Ab1c_2345" -> "t_Ab1c_2345"
 */
export function parseNakkaIdFromUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  try {
    if (trimmed.includes('http://') || trimmed.includes('https://') || trimmed.includes('comp.php')) {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://n01darts.com/n01/tournament/${trimmed}`);
      const idParam = url.searchParams.get('id');
      if (idParam && idParam.trim().length > 0) {
        return idParam.trim();
      }
    }
  } catch {
    // If URL parsing fails, continue to regex fallback
  }

  // Regex fallback: look for id=...
  const match = trimmed.match(/[?&]id=([^&#\s]+)/);
  if (match && match[1]) {
    return match[1].trim();
  }

  // Direct alphanumeric/underscored ID (e.g. "t_Ab1c_2345" or "12345")
  if (/^[a-zA-Z0-9_-]{3,64}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export interface ParsedNakkaResource {
  type: 'tournament' | 'match';
  id: string;
}

/**
 * Parses any Nakka URL, query parameter, or token into either a tournament or match resource.
 */
export function parseAnyNakkaResource(input: string): ParsedNakkaResource | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Direct station token (nakka:...)
  if (trimmed.startsWith('nakka:')) {
    const raw = trimmed.replace(/^nakka:/, '');
    return { type: 'match', id: raw };
  }

  try {
    if (trimmed.includes('http://') || trimmed.includes('https://') || trimmed.includes('n01_user_t.php') || trimmed.includes('comp.php')) {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://n01darts.com/n01/tournament/${trimmed}`);
      const tmidParam = url.searchParams.get('tmid');
      if (tmidParam && tmidParam.trim().length > 0) {
        return { type: 'match', id: tmidParam.trim() };
      }
      const idParam = url.searchParams.get('id');
      if (idParam && idParam.trim().length > 0) {
        return { type: 'tournament', id: idParam.trim() };
      }
    }
  } catch {
    // URL fallback
  }

  const tmidMatch = trimmed.match(/[?&]tmid=([^&#\s]+)/);
  if (tmidMatch?.[1]) {
    return { type: 'match', id: tmidMatch[1].trim() };
  }

  // Characteristic Nakka match tokens (e.g. "t_5eAP_8816_rr_0_32lJ_5ujk" or "t_Ab1c_1234_k_1_1")
  if (/^t_[a-zA-Z0-9]+_[0-9]+_(rr|k)_/.test(trimmed)) {
    return { type: 'match', id: trimmed };
  }

  const tourneyId = parseNakkaIdFromUrl(trimmed);
  if (tourneyId) {
    return { type: 'tournament', id: tourneyId };
  }

  return null;
}

/**
 * Normalizes a Nakka table/result container that may be serialized by PHP/JSON
 * as either an Array or a sparse/indexed Object (e.g. `{"0": ..., "1": ...}`).
 * Preserves numeric indices up to a safe bound so bracket slot positions align.
 */
function toIndexedArray<T = unknown>(val: unknown): Array<T | undefined> {
  if (Array.isArray(val)) return val as Array<T | undefined>;
  if (val && typeof val === 'object') {
    const obj = val as Record<string, T>;
    let maxIdx = -1;
    const indexedEntries: Array<[number, T]> = [];
    for (const key of Object.keys(obj)) {
      if (/^\d+$/.test(key)) {
        const idx = Number(key);
        if (idx > maxIdx) maxIdx = idx;
        indexedEntries.push([idx, obj[key]]);
      }
    }
    if (maxIdx >= 0 && maxIdx < 10000) {
      const arr = new Array<T | undefined>(maxIdx + 1);
      for (const [idx, item] of indexedEntries) {
        arr[idx] = item;
      }
      return arr;
    }
    return Object.values(obj);
  }
  return [];
}

/**
 * Normalizes a Nakka list field (e.g. entry_list, players, game_setting) that may
 * arrive as either an Array or an Object map.
 */
function toArrayList<T = unknown>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[];
  if (val && typeof val === 'object') {
    return Object.values(val as Record<string, T>);
  }
  return [];
}

/**
 * Parses and maps raw Nakka tournament API response into Dartify's PlannedNakkaImport model.
 */
export function mapNakkaTournamentToImport(
  raw: unknown,
  nakkaId: string
): Result<PlannedNakkaImport> {
  if (!raw || typeof raw !== 'object') {
    return err('invalid_input', 'Nakka response is empty or not an object.');
  }

  const payload = raw as NakkaTournamentApiResponse;
  if (typeof payload.result === 'number' && payload.result !== 0) {
    return err('unexpected', payload.error || `Nakka returned error code: ${payload.result}`);
  }

  // Handle nested data structures
  const data = (payload.data ?? payload) as Record<string, unknown>;
  const tourneyObj = (data.tournament ?? data) as Record<string, unknown>;

  const rawName = tourneyObj.name || tourneyObj.title || `Nakka Tournament (${nakkaId})`;
  const name = String(rawName).trim() || `Nakka Tournament (${nakkaId})`;

  // Determine settings and status
  const tSetting = (tourneyObj.t_setting && typeof tourneyObj.t_setting === 'object'
    ? tourneyObj.t_setting
    : {}) as Record<string, unknown>;
  const rrSetting = (tourneyObj.rr_setting && typeof tourneyObj.rr_setting === 'object'
    ? tourneyObj.rr_setting
    : {}) as Record<string, unknown>;

  const rawFormat = String(
    tourneyObj.format ||
    tSetting.startScore ||
    rrSetting.startScore ||
    tourneyObj.startScore ||
    ''
  ).toLowerCase();
  const format: '501' | '301' = rawFormat.includes('301') ? '301' : '501';

  // Determine legs to win
  const groupLegsToWin = typeof rrSetting.limit_leg_count === 'number' && rrSetting.limit_leg_count > 0
    ? rrSetting.limit_leg_count
    : 3;
  const knockoutLegsToWin = typeof tSetting.limit_leg_count === 'number' && tSetting.limit_leg_count > 0
    ? tSetting.limit_leg_count
    : 3;
  const legsToWin = groupLegsToWin || knockoutLegsToWin || 3;

  const dwTable = toIndexedArray(tourneyObj.dw_table);
  const dlTable = toIndexedArray(tourneyObj.dl_table);
  const rrTable = toIndexedArray(tourneyObj.rr_table).map((group) => toIndexedArray<string>(group));
  const rrResult = toIndexedArray<Record<string, Record<string, { r?: number; a?: number }>>>(tourneyObj.rr_result);
  const tTable = toIndexedArray(tourneyObj.t_table).map((roundPlayers) => toIndexedArray<string>(roundPlayers));
  const tResult = toIndexedArray<Record<string, Record<string, { r?: number; a?: number }>>>(tourneyObj.t_result);
  const t3Table = toIndexedArray(tourneyObj.t3_table).map((roundPlayers) => toIndexedArray<string>(roundPlayers));

  // Determine bracket type & phases
  const rawType = String(tourneyObj.type || tourneyObj.bracket_type || '').toLowerCase();
  const hasDoubleElim =
    rawType.includes('double elimination') ||
    rawType.includes('double_elimination') ||
    rawType.includes('de') ||
    dwTable.length > 0 ||
    dlTable.length > 0;

  const hasRoundRobin =
    rawType.includes('robin') ||
    rawType.includes('group') ||
    rawType.includes('league') ||
    Boolean(rrSetting.round_robin) ||
    rrTable.length > 0;

  const hasKnockout =
    Boolean(tSetting.tournament) ||
    tTable.length > 0;

  let bracketType: 'single_elimination' | 'double_elimination' | 'round_robin' = 'single_elimination';
  if (hasDoubleElim) {
    bracketType = 'double_elimination';
  } else if (hasRoundRobin && !hasKnockout) {
    bracketType = 'round_robin';
  }

  const groupCount = typeof rrSetting.robin_count === 'number' && rrSetting.robin_count > 0
    ? rrSetting.robin_count
    : (rrTable.length > 0 ? rrTable.length : 4);
  const qualifiersCount = typeof tSetting.t_player_count === 'number' && tSetting.t_player_count > 0
    ? tSetting.t_player_count
    : 8;
  const qualifiersPerGroup = Math.max(1, Math.floor(qualifiersCount / Math.max(1, groupCount)));

  const hasThirdPlace = Boolean(
    tSetting.t3 === 1 ||
    tSetting.t3 === '1' ||
    t3Table.length > 0 ||
    (tourneyObj.t3_result && typeof tourneyObj.t3_result === 'object' && Object.keys(tourneyObj.t3_result).length > 0)
  );

  const phases: TournamentPhase[] = [];
  if (hasRoundRobin && hasKnockout) {
    phases.push({
      name: 'Groups',
      format: 'groups',
      groupCount,
      qualifiersPerGroup,
      legsToWin: groupLegsToWin,
      gameMode: format,
      extraQualifierForLargerGroups: false,
      wildcardCount: 0,
      manualAdvancementReview: false,
      roundLegsToWin: null,
      roundGameModes: null,
      hasGroupReferees: true,
      hasThirdPlaceMatch: false,
    });
    phases.push({
      name: 'Knockout',
      format: bracketType === 'double_elimination' ? 'double_elimination' : 'single_elimination',
      groupCount: 1,
      qualifiersPerGroup: 1,
      legsToWin: knockoutLegsToWin,
      gameMode: format,
      extraQualifierForLargerGroups: false,
      wildcardCount: 0,
      manualAdvancementReview: false,
      roundLegsToWin: null,
      roundGameModes: null,
      hasGroupReferees: false,
      hasThirdPlaceMatch: hasThirdPlace,
    });
  } else if (hasRoundRobin && !hasKnockout) {
    phases.push({
      name: 'Round Robin',
      format: 'round_robin',
      groupCount: 1,
      qualifiersPerGroup: 1,
      legsToWin: groupLegsToWin,
      gameMode: format,
      extraQualifierForLargerGroups: false,
      wildcardCount: 0,
      manualAdvancementReview: false,
      roundLegsToWin: null,
      roundGameModes: null,
      hasGroupReferees: true,
      hasThirdPlaceMatch: false,
    });
  } else {
    phases.push({
      name: 'Knockout',
      format: bracketType === 'double_elimination' ? 'double_elimination' : 'single_elimination',
      groupCount: 1,
      qualifiersPerGroup: 1,
      legsToWin: knockoutLegsToWin,
      gameMode: format,
      extraQualifierForLargerGroups: false,
      wildcardCount: 0,
      manualAdvancementReview: false,
      roundLegsToWin: null,
      roundGameModes: null,
      hasGroupReferees: false,
      hasThirdPlaceMatch: hasThirdPlace,
    });
  }

  // Extract status
  const rawStatus = typeof tourneyObj.status === 'number'
    ? tourneyObj.status
    : typeof (payload as { status?: number }).status === 'number'
    ? (payload as { status: number }).status
    : 0;
  const isCompleted = rawStatus === 40;
  const status: 'open' | 'in_progress' | 'completed' = isCompleted
    ? 'completed'
    : rawStatus > 0
    ? 'in_progress'
    : 'open';

  // Extract players
  const rawPlayersList = [
    data.entry_list,
    tourneyObj.entry_list,
    data.players,
    tourneyObj.players,
    data.members,
    tourneyObj.members,
  ]
    .map((candidate) => toArrayList<Record<string, unknown>>(candidate))
    .find((list) => list.length > 0) ?? [];

  const players: NakkaImportPlayer[] = [];
  const seenNames = new Set<string>();

  for (let i = 0; i < rawPlayersList.length; i++) {
    const p = rawPlayersList[i];
    if (!p || typeof p !== 'object') continue;
    const candidateName = (typeof p.name === 'string' ? p.name : '').trim();
    if (candidateName.length < 2) continue;

    const lower = candidateName.toLowerCase();
    if (seenNames.has(lower)) continue;
    seenNames.add(lower);

    const seedNum =
      typeof p.seed === 'number' && p.seed > 0
        ? p.seed
        : typeof p.index === 'number' && p.index > 0
        ? p.index
        : players.length + 1;

    const playerId = p.tpid ? String(p.tpid) : p.id ? String(p.id) : undefined;

    players.push({
      name: candidateName,
      seed: seedNum,
      rating: typeof p.rating === 'number' ? p.rating : undefined,
      nakkaId: playerId,
    });
  }

  // Extract matches & scores
  const importedMatches: NakkaImportedMatch[] = [];

  // 1. Group matches
  if (rrTable.length > 0) {
    let groupMatchOrder = 1;
    rrTable.forEach((groupPlayers, gIdx) => {
      const groupNum = gIdx + 1;
      const rawGrpRes = rrResult[gIdx];
      const grpRes = rawGrpRes && typeof rawGrpRes === 'object' ? rawGrpRes : {};
      const validPlayers = (groupPlayers ?? []).filter(
        (id): id is string => typeof id === 'string' && id.length > 0
      );

      const pairsSeen = new Set<string>();

      for (let i = 0; i < validPlayers.length; i++) {
        for (let j = i + 1; j < validPlayers.length; j++) {
          const p1 = validPlayers[i];
          const p2 = validPlayers[j];
          const pairKey = [p1, p2].sort().join('::');
          if (pairsSeen.has(pairKey)) continue;
          pairsSeen.add(pairKey);

          const p1Data = grpRes[p1]?.[p2];
          const p2Data = grpRes[p2]?.[p1];
          const p1Legs = p1Data?.r ?? 0;
          const p2Legs = p2Data?.r ?? 0;
          const p1Avg = p1Data?.a ?? null;
          const p2Avg = p2Data?.a ?? null;
          const hasPlayed = p1Data !== undefined || p2Data !== undefined;

          // Determine group match completion: either player reached legsToWin, or whole tourney completed and scores unequal
          const isGroupMatchCompleted = Boolean(
            (groupLegsToWin && (p1Legs >= groupLegsToWin || p2Legs >= groupLegsToWin)) ||
            (isCompleted && hasPlayed && p1Legs !== p2Legs)
          );
          const winner = isGroupMatchCompleted
            ? p1Legs > p2Legs
              ? p1
              : p2Legs > p1Legs
              ? p2
              : null
            : null;
          const matchStatus: 'completed' | 'in_progress' | 'pending' = isGroupMatchCompleted
            ? 'completed'
            : hasPlayed || p1Legs > 0 || p2Legs > 0
            ? 'in_progress'
            : 'pending';

          importedMatches.push({
            phaseIndex: 0,
            groupNumber: groupNum,
            round: 1,
            matchOrder: groupMatchOrder++,
            player1NakkaId: p1,
            player2NakkaId: p2,
            player1LegsWon: p1Legs,
            player2LegsWon: p2Legs,
            player1Average: p1Avg,
            player2Average: p2Avg,
            winnerNakkaId: winner,
            status: matchStatus,
            legsToWin: groupLegsToWin,
            gameMode: format,
          });
        }
      }
    });
  }

  // 2. Knockout matches
  if (tTable.length > 1) {
    const knockoutPhaseIndex = phases.length > 1 ? 1 : 0;
    const roundCount = tTable.length - 1; // last element is winner summary

    for (let r = 0; r < roundCount; r++) {
      const roundPlayers = tTable[r] ?? [];
      const matchCount = Math.ceil(roundPlayers.length / 2);
      const rawRoundRes = tResult[r];
      const roundRes = rawRoundRes && typeof rawRoundRes === 'object' ? rawRoundRes : {};

      for (let m = 0; m < matchCount; m++) {
        const p1 = typeof roundPlayers[m * 2] === 'string' ? roundPlayers[m * 2] : undefined;
        const p2 = typeof roundPlayers[m * 2 + 1] === 'string' ? roundPlayers[m * 2 + 1] : undefined;

        const p1Data = p1 && p2 ? roundRes[p1]?.[p2] : undefined;
        const p2Data = p1 && p2 ? roundRes[p2]?.[p1] : undefined;
        const p1Legs = p1Data?.r ?? 0;
        const p2Legs = p2Data?.r ?? 0;
        const p1Avg = p1Data?.a ?? null;
        const p2Avg = p2Data?.a ?? null;
        const hasPlayed = p1Data !== undefined || p2Data !== undefined;

        let isKnockoutMatchCompleted = false;
        let winner: string | null = null;

        if (knockoutLegsToWin && (p1Legs >= knockoutLegsToWin || p2Legs >= knockoutLegsToWin)) {
          isKnockoutMatchCompleted = true;
          winner = p1Legs > p2Legs ? p1! : p2!;
        } else if (isCompleted && hasPlayed && p1Legs !== p2Legs) {
          isKnockoutMatchCompleted = true;
          winner = p1Legs > p2Legs ? p1! : p2!;
        } else if (r + 1 < tTable.length) {
          // Check if someone actually advanced in next round of t_table
          const nextRoundPlayers = tTable[r + 1] ?? [];
          const advancedPlayer = nextRoundPlayers[m];
          if (typeof advancedPlayer === 'string' && advancedPlayer && (advancedPlayer === p1 || advancedPlayer === p2)) {
            // Advanced via bye or walkover or finished match
            if (!p1 || !p2 || hasPlayed || p1Legs > 0 || p2Legs > 0) {
              winner = advancedPlayer;
              isKnockoutMatchCompleted = true;
            }
          }
        }

        const matchStatus: 'completed' | 'in_progress' | 'pending' = isKnockoutMatchCompleted
          ? 'completed'
          : hasPlayed || p1Legs > 0 || p2Legs > 0
          ? 'in_progress'
          : 'pending';

        importedMatches.push({
          phaseIndex: knockoutPhaseIndex,
          groupNumber: null,
          round: r + 1,
          matchOrder: m + 1,
          player1NakkaId: p1 || null,
          player2NakkaId: p2 || null,
          player1LegsWon: p1Legs,
          player2LegsWon: p2Legs,
          player1Average: p1Avg,
          player2Average: p2Avg,
          winnerNakkaId: winner,
          status: matchStatus,
          legsToWin: knockoutLegsToWin,
          gameMode: format,
          matchKey: `k_${r + 1}_${m + 1}`,
          nextMatchKey: r + 1 < roundCount ? `k_${r + 2}_${Math.floor(m / 2) + 1}` : null,
          nextMatchSlot: r + 1 < roundCount ? (m % 2 === 0 ? 1 : 2) : null,
        });
      }
    }

    // 2b. 3rd place playoff match (if configured in Nakka)
    if (hasThirdPlace) {
      const t3Round0 = t3Table[0] ?? [];
      const p1 = (typeof t3Round0[0] === 'string' && t3Round0[0]) || null;
      const p2 = (typeof t3Round0[1] === 'string' && t3Round0[1]) || null;

      const t3ResultArr = toIndexedArray<Record<string, Record<string, { r?: number; a?: number }>>>(tourneyObj.t3_result);
      const rawT3RoundRes = t3ResultArr[0];
      const t3RoundRes = (rawT3RoundRes && typeof rawT3RoundRes === 'object' ? rawT3RoundRes : {}) as Record<
        string,
        Record<string, { r?: number; a?: number }>
      >;

      const p1Data = p1 && p2 ? t3RoundRes[p1]?.[p2] : undefined;
      const p2Data = p1 && p2 ? t3RoundRes[p2]?.[p1] : undefined;
      const p1Legs = p1Data?.r ?? 0;
      const p2Legs = p2Data?.r ?? 0;
      const p1Avg = p1Data?.a ?? null;
      const p2Avg = p2Data?.a ?? null;
      const hasPlayed = p1Data !== undefined || p2Data !== undefined;

      // Check specific limit_leg_count for 3rd place match if configured (Nakka round: -3)
      const t3GameSetting = toArrayList<Record<string, unknown>>(tSetting.game_setting).find(
        (g) => g && typeof g === 'object' && Number(g.round) === -3
      );
      const thirdLegsToWin =
        typeof t3GameSetting?.limit_leg_count === 'number' && t3GameSetting.limit_leg_count > 0
          ? t3GameSetting.limit_leg_count
          : knockoutLegsToWin;

      let isThirdPlaceCompleted = false;
      let winner: string | null = null;

      if (thirdLegsToWin && (p1Legs >= thirdLegsToWin || p2Legs >= thirdLegsToWin)) {
        isThirdPlaceCompleted = true;
        winner = p1Legs > p2Legs ? p1 : p2;
      } else if (isCompleted && hasPlayed && p1Legs !== p2Legs) {
        isThirdPlaceCompleted = true;
        winner = p1Legs > p2Legs ? p1 : p2;
      } else if (t3Table[1] && t3Table[1].length > 0) {
        const advancedPlayer = t3Table[1][0];
        if (typeof advancedPlayer === 'string' && advancedPlayer && (advancedPlayer === p1 || advancedPlayer === p2)) {
          winner = advancedPlayer;
          isThirdPlaceCompleted = true;
        }
      }

      const matchStatus: 'completed' | 'in_progress' | 'pending' = isThirdPlaceCompleted
        ? 'completed'
        : hasPlayed || p1Legs > 0 || p2Legs > 0
        ? 'in_progress'
        : 'pending';

      importedMatches.push({
        phaseIndex: knockoutPhaseIndex,
        groupNumber: null,
        round: roundCount,
        matchOrder: 2,
        player1NakkaId: p1,
        player2NakkaId: p2,
        player1LegsWon: p1Legs,
        player2LegsWon: p2Legs,
        player1Average: p1Avg,
        player2Average: p2Avg,
        winnerNakkaId: winner,
        status: matchStatus,
        legsToWin: thirdLegsToWin,
        gameMode: format,
        matchKey: `k_${roundCount}_2`,
        nextMatchKey: null,
        nextMatchSlot: null,
      });
    }
  }

  // If players list was empty, attempt to extract distinct player names from matches
  const rawMatches = [data.matches, tourneyObj.matches]
    .map((candidate) => toArrayList<Record<string, unknown>>(candidate))
    .find((list) => list.length > 0) ?? [];
  if (players.length === 0 && rawMatches.length > 0) {
    for (const m of rawMatches) {
      if (!m || typeof m !== 'object') continue;
      for (const nameKey of ['player1_name', 'p1_name', 'player2_name', 'p2_name']) {
        const n = String(m[nameKey] || '').trim();
        if (n.length >= 2 && !seenNames.has(n.toLowerCase())) {
          seenNames.add(n.toLowerCase());
          players.push({
            name: n,
            seed: players.length + 1,
          });
        }
      }
    }
  }

  return ok({
    tournamentId: nakkaId,
    name,
    format,
    bracketType,
    legsToWin,
    status,
    isCompleted,
    phases,
    players,
    matchesCount: importedMatches.length > 0 ? importedMatches.length : rawMatches.length,
    importedMatches,
  });
}

/**
 * Maps raw Nakka player stats response to domain NakkaPlayerStats model.
 */
export function mapNakkaPlayerStats(
  raw: unknown,
  nakkaId: string
): Result<NakkaPlayerStats> {
  if (!raw || typeof raw !== 'object') {
    return err('invalid_input', 'Nakka player stats response is invalid.');
  }

  const obj = raw as Record<string, unknown>;
  const data = (obj.data || obj) as Record<string, unknown>;
  const stats = (data.stats || data) as Record<string, unknown>;
  const player = data.player as Record<string, unknown> | undefined;

  const threeDartAvg = parseFloat(String(stats.three_dart_avg || stats.avg_3 || stats.average || '0'));
  const name = String(data.name || player?.name || `Nakka Player ${nakkaId}`).trim();

  return ok({
    nakkaId,
    name,
    threeDartAvg: isNaN(threeDartAvg) ? 0 : threeDartAvg,
    firstNineAvg: parseFloat(String(stats.first_nine_avg || stats.first_9 || '0')) || undefined,
    highestFinish: parseInt(String(stats.highest_finish || stats.high_finish || stats.hf || '0'), 10) || undefined,
    oneEighties: parseInt(String(stats.one_eighties || stats.count_180 || stats['180'] || '0'), 10) || 0,
    oneForties: parseInt(String(stats.one_forties || stats.count_140 || stats['140'] || '0'), 10) || 0,
    oneHundreds: parseInt(String(stats.one_hundreds || stats.count_100 || stats['100'] || '0'), 10) || 0,
    totalLegsWon: parseInt(String(stats.total_legs_won || stats.legs_won || '0'), 10) || 0,
    totalMatchesWon: parseInt(String(stats.total_matches_won || stats.matches_won || '0'), 10) || 0,
  });
}

/**
 * Serializes Dartify tournament, matches, and players into a Nakka-compatible export JSON.
 */
export function exportDartifyTournamentToNakka(
  tournament: { id: string; name: string; created_at?: string; bracket_type?: string },
  players: { id: string; nickname: string; seed_number?: number | null }[],
  matches: { id: string; player1_id?: string | null; player2_id?: string | null; winner_id?: string | null; player1_legs_won?: number | null; player2_legs_won?: number | null; round?: number | null; match_number?: number | null }[]
): Record<string, unknown> {
  return {
    result: 0,
    exported_from: 'Dartify',
    export_version: '1.0',
    exported_at: new Date().toISOString(),
    data: {
      tournament: {
        id: tournament.id,
        name: tournament.name,
        created_at: tournament.created_at,
        format: '501',
        type: tournament.bracket_type || 'single_elimination',
      },
      players: players.map((p) => ({
        id: p.id,
        name: p.nickname,
        seed: p.seed_number ?? null,
      })),
      matches: matches.map((m) => ({
        id: m.id,
        match_number: m.match_number,
        player1_id: m.player1_id,
        player2_id: m.player2_id,
        winner_id: m.winner_id,
        p1_legs: m.player1_legs_won ?? 0,
        p2_legs: m.player2_legs_won ?? 0,
        round: m.round ?? 1,
      })),
    },
  };
}

/**
 * Maps Nakka numeric status code (10, 20, 25, 30, 40) to i18n translation key suffix.
 */
export function getNakkaTournamentStatusKey(status: number): string {
  switch (status) {
    case 10:
      return 'preparing';
    case 20:
      return 'accepting_entries';
    case 25:
      return 'building_bracket';
    case 30:
      return 'in_progress';
    case 40:
      return 'finished';
    default:
      return 'unknown';
  }
}

/**
 * Maps Nakka numeric status code to StatusBadge visual tone.
 */
export function getNakkaTournamentStatusTone(
  status: number
): 'neutral' | 'information' | 'brand' | 'attention' | 'positive' {
  switch (status) {
    case 10:
      return 'neutral';
    case 20:
      return 'brand';
    case 25:
    case 30:
      return 'attention';
    case 40:
      return 'positive';
    default:
      return 'neutral';
  }
}

/**
 * Extracts a valid Nakka player ID from a full URL, stats page URL, query string, or direct ID.
 * Examples:
 * - "https://nakka.com/n01/stats/player/?id=12345" -> "12345"
 * - "https://n01darts.com/n01/stats/player.php?id=p_abc" -> "p_abc"
 * - "player/?id=12345" -> "12345"
 * - "p_12345" -> "p_12345"
 * - "12345" -> "12345"
 */
/**
 * Extracts a valid Nakka player ID or search query from a full URL, query string, or direct name/ID.
 * Examples:
 * - "https://n01darts.com/n01/online/stats/?name=Luke%20Littler" -> "Luke Littler"
 * - "https://n01darts.com/n01/online/stats/?name=Luke+Littler" -> "Luke Littler"
 * - "stats/?name=Piotr Chochura" -> "Piotr Chochura"
 * - "Piotr Chochura" -> "Piotr Chochura"
 * - "https://nakka.com/n01/stats/player/?id=12345" -> "12345"
 * - "gid:105714947630211950584" -> "gid:105714947630211950584"
 */
export function parseNakkaPlayerIdFromUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // 1. If it contains query parameters (e.g. ?name=..., &name=..., stats/?name=...)
  const queryIndex = trimmed.indexOf('?');
  if (queryIndex !== -1) {
    const queryString = trimmed.slice(queryIndex + 1);
    try {
      const searchParams = new URLSearchParams(queryString);
      const nameParam = searchParams.get('name');
      if (nameParam && nameParam.trim().length > 0) {
        return nameParam.trim();
      }
      const idParam =
        searchParams.get('id') ||
        searchParams.get('gid') ||
        searchParams.get('tid') ||
        searchParams.get('fid') ||
        searchParams.get('pid') ||
        searchParams.get('player_id');
      if (idParam && idParam.trim().length > 0) {
        return idParam.trim();
      }
    } catch {
      // fallback to regex below
    }

    // Regex fallback for name (preserving spaces and decoded pluses)
    const nameMatch = trimmed.match(/[?&]name=([^&#]+)/);
    if (nameMatch && nameMatch[1]) {
      try {
        const decoded = decodeURIComponent(nameMatch[1].replace(/\+/g, ' ')).trim();
        if (decoded) return decoded;
      } catch {
        return nameMatch[1].replace(/\+/g, ' ').trim();
      }
    }

    const idMatch = trimmed.match(/[?&](?:id|pid|player_id|gid|tid|fid)=([^&#\s]+)/);
    if (idMatch && idMatch[1]) {
      try {
        return decodeURIComponent(idMatch[1].trim());
      } catch {
        return idMatch[1].trim();
      }
    }
  }

  // 2. Full HTTP(S) URL without '?'
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const url = new URL(trimmed);
      const nameParam = url.searchParams.get('name');
      if (nameParam && nameParam.trim().length > 0) {
        return nameParam.trim();
      }
      const idParam =
        url.searchParams.get('id') ||
        url.searchParams.get('gid') ||
        url.searchParams.get('tid') ||
        url.searchParams.get('fid') ||
        url.searchParams.get('pid') ||
        url.searchParams.get('player_id');
      if (idParam && idParam.trim().length > 0) {
        return idParam.trim();
      }
    } catch {
      // continue
    }
  }

  // 3. Direct identifier or user full name (e.g. "Piotr Chochura", "p_luke", "gid:12345", "12345")
  if (!/[/?&#=<>\\{}]/.test(trimmed) && trimmed.length >= 2 && trimmed.length <= 64) {
    return trimmed;
  }

  return null;
}

/**
 * Returns the public Nakka (n01) personal stats URL for a given ID or name query.
 */
export function getNakkaProfileUrl(nakkaIdOrName: string): string {
  const clean = nakkaIdOrName.trim();
  if (clean.startsWith('gid:')) {
    return `https://n01darts.com/n01/online/stats/?gid=${encodeURIComponent(clean.replace(/^gid:/, ''))}`;
  }
  if (clean.startsWith('tid:')) {
    return `https://n01darts.com/n01/online/stats/?tid=${encodeURIComponent(clean.replace(/^tid:/, ''))}`;
  }
  if (clean.startsWith('fid:')) {
    return `https://n01darts.com/n01/online/stats/?fid=${encodeURIComponent(clean.replace(/^fid:/, ''))}`;
  }
  if (/^\d{10,}$/.test(clean)) {
    return `https://n01darts.com/n01/online/stats/?gid=${encodeURIComponent(clean)}`;
  }
  return `https://n01darts.com/n01/online/stats/?name=${encodeURIComponent(clean)}`;
}

/**
 * Extracts a valid Nakka league ID from a full URL, portal URL, query string, or direct ID.
 * Examples:
 * - "https://n01darts.com/n01/league/portal.php?lgid=lg_mNSD_5050" -> "lg_mNSD_5050"
 * - "https://nakka.com/n01/league/?id=lg_mNSD_5050" -> "lg_mNSD_5050"
 * - "https://n01darts.com/n01/league/l_stats.html?id=lg_mNSD_5050" -> "lg_mNSD_5050"
 * - "portal.php?lgid=lg_mNSD_5050" -> "lg_mNSD_5050"
 * - "lg_mNSD_5050" -> "lg_mNSD_5050"
 */
export function parseNakkaLeagueIdFromUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  try {
    if (
      trimmed.includes('http://') ||
      trimmed.includes('https://') ||
      trimmed.includes('portal.php') ||
      trimmed.includes('l_stats.html') ||
      trimmed.includes('league')
    ) {
      const url = new URL(
        trimmed.startsWith('http') ? trimmed : `https://n01darts.com/n01/league/${trimmed}`
      );
      const lgidParam = url.searchParams.get('lgid') || url.searchParams.get('id');
      if (lgidParam && lgidParam.trim().length > 0) {
        return lgidParam.trim();
      }
    }
  } catch {
    // Continue to regex fallback
  }

  // Regex fallback: look for lgid=... or id=...
  const match = trimmed.match(/[?&](?:lgid|id)=([^&#\s]+)/);
  if (match && match[1]) {
    return match[1].trim();
  }

  // Direct alphanumeric/underscored ID (e.g. "lg_mNSD_5050")
  if (/^[a-zA-Z0-9_-]{3,64}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

/**
 * Maps raw Nakka league API responses to a typed PlannedNakkaLeagueImport object.
 */
export function mapNakkaLeagueToImport(
  lgid: string,
  lgData: {
    title?: string;
    details?: string;
    oom?: {
      enable?: number;
      rank_setting?: Array<{ rank: number; point: number }>;
    };
  },
  seasonList: Array<{
    tdid: string;
    title?: string;
    t_date?: number;
    createTime?: number;
    status?: number;
  }> = [],
  entryList: Array<{
    lpid: string;
    name: string;
  }> = [],
  statsList: Record<
    string,
    {
      score?: number;
      darts?: number;
      winLeg?: number;
      leg?: number;
      winMatch?: number;
      match?: number;
      ton80?: number;
      highOut?: number;
      pt?: number;
      season?: number;
    }
  > = {}
): Result<PlannedNakkaLeagueImport> {
  const name = lgData.title?.trim() || 'Nakka League';
  const description = lgData.details?.trim() || null;

  // Build points scheme from Nakka oom.rank_setting if available, or fallback to default
  const placements: Record<string, number> = { ...DEFAULT_POINTS_SCHEME.placements };
  if (Array.isArray(lgData.oom?.rank_setting)) {
    for (const item of lgData.oom.rank_setting) {
      if (item.rank === 1) placements.winner = item.point;
      else if (item.rank === 2) placements.runner_up = item.point;
      else if (item.rank === 3 || item.rank === 4) placements.semifinals = item.point;
      else if (item.rank >= 5 && item.rank <= 8) placements.quarterfinals = item.point;
      else if (item.rank >= 9 && item.rank <= 16) placements.round_of_16 = item.point;
      else if (item.rank >= 17 && item.rank <= 32) placements.round_of_32 = item.point;
      placements[`rank_${item.rank}`] = item.point;
    }
  }

  const pointsScheme: PointsScheme = {
    placements,
    bonuses: DEFAULT_POINTS_SCHEME.bonuses,
  };

  // Process rounds from seasonList, sorted chronologically ascending
  const sortedSeasonTournaments = [...seasonList].sort((a, b) => {
    const timeA = (a.t_date && a.t_date > 0 ? a.t_date : a.createTime) || 0;
    const timeB = (b.t_date && b.t_date > 0 ? b.t_date : b.createTime) || 0;
    return timeA - timeB;
  });

  const rounds: PlannedNakkaLeagueRound[] = sortedSeasonTournaments.map((t, idx) => {
    const rawDate = t.t_date && t.t_date > 0 ? t.t_date : t.createTime;
    let dateStr: string | null = null;
    let timeStr: string | null = '19:00';

    if (rawDate && rawDate > 0) {
      const ms = rawDate > 1e11 ? rawDate : rawDate * 1000;
      const d = new Date(ms);
      if (!isNaN(d.getTime())) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        dateStr = `${yyyy}-${mm}-${dd}`;
        const hh = String(d.getHours()).padStart(2, '0');
        const min = String(d.getMinutes()).padStart(2, '0');
        if (hh !== '00' || min !== '00') {
          timeStr = `${hh}:${min}`;
        }
      }
    }

    const nakkaStatus = t.status ?? 40;
    const status: 'completed' | 'in_progress' | 'draft' =
      nakkaStatus === 40 ? 'completed' : nakkaStatus >= 20 ? 'in_progress' : 'draft';

    return {
      tdid: t.tdid,
      roundNumber: idx + 1,
      name: t.title?.trim() || `Round ${idx + 1}`,
      date: dateStr,
      time: timeStr,
      status,
      nakkaStatus,
    };
  });

  // Process players from entryList & statsList, ensuring no duplicate LPIDs or display names
  const seenLpids = new Set<string>();
  const seenPlayerNames = new Set<string>();
  const players: PlannedNakkaLeaguePlayer[] = [];

  for (const entry of entryList) {
    const lpid = (entry.lpid || '').trim();
    if (lpid && seenLpids.has(lpid)) continue;
    if (lpid) seenLpids.add(lpid);

    const rawName = (entry.name || '').trim() || 'Unknown Player';
    let uniqueName = rawName;
    let counter = 2;
    while (seenPlayerNames.has(uniqueName.toLowerCase())) {
      uniqueName = `${rawName} (${counter})`;
      counter++;
    }
    seenPlayerNames.add(uniqueName.toLowerCase());

    const st = statsList[entry.lpid] || {};
    const totalPoints = typeof st.pt === 'number' ? st.pt : 0;
    const score = st.score || 0;
    const darts = st.darts || 0;
    const threeDartAvg = darts > 0 ? Number(((score / darts) * 3).toFixed(2)) : null;
    const winLeg = st.winLeg || 0;
    const totalLegs = st.leg || 0;
    const legsLost = Math.max(0, totalLegs - winLeg);
    const matchesWon = st.winMatch || 0;
    const matchesPlayed = st.match || 0;
    const count180 = st.ton80 || 0;
    const highCheckout = st.highOut && st.highOut > 0 ? st.highOut : null;
    const tournamentsPlayed = st.season || 0;

    players.push({
      lpid: entry.lpid,
      name: uniqueName,
      rank: 1, // calculated after sorting below
      totalPoints,
      tournamentsPlayed,
      threeDartAvg,
      legsWon: winLeg,
      legsLost,
      matchesWon,
      matchesPlayed,
      count180,
      highCheckout,
    });
  }

  // Sort players by totalPoints descending, then threeDartAvg descending
  players.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) {
      return b.totalPoints - a.totalPoints;
    }
    const avgA = a.threeDartAvg ?? 0;
    const avgB = b.threeDartAvg ?? 0;
    return avgB - avgA;
  });

  players.forEach((p, idx) => {
    p.rank = idx + 1;
  });

  return ok({
    lgid,
    name,
    description,
    totalRounds: Math.max(rounds.length, 1),
    bestNRounds: null,
    pointsScheme,
    rounds,
    players,
  });
}

/**
 * Resolves exact darts thrown during a Nakka visit.
 * Nakka encodes finishing visits (left === 0) with negative scores:
 * -1 => 1 dart used, -2 => 2 darts used, -3 => 3 darts used.
 */
function resolveNakkaVisitDarts(rawScore: unknown, scoreAfter: number): number {
  if (
    scoreAfter === 0 &&
    typeof rawScore === 'number' &&
    Number.isInteger(rawScore) &&
    rawScore >= -3 &&
    rawScore <= -1
  ) {
    return Math.abs(rawScore);
  }
  return 3;
}

/**
 * Maps raw Nakka match detail payload (from cmd=match_view) into normalized
 * Dartify match turns and rich match statistics (all high finishes, 180s, etc.)
 */
export function mapNakkaMatchDetailToTurns(
  raw: unknown,
  context: {
    matchId: string;
    player1Id: string;
    player2Id: string;
    player1Name?: string;
    player2Name?: string;
    startScore?: number;
  }
): Result<{ turns: NakkaMatchTurn[]; stats: NakkaMatchRichStats }> {
  if (!raw || typeof raw !== 'object') {
    return err('invalid_input', 'Nakka match detail is empty or invalid.');
  }

  const data = raw as NakkaMatchDetailDto;
  const legData = Array.isArray(data.legData) ? data.legData : [];
  if (legData.length === 0) {
    return err('invalid_input', 'Nakka match contains no leg data.');
  }

  const p1Name = context.player1Name || data.statsData?.[0]?.name || 'Player 1';
  const p2Name = context.player2Name || data.statsData?.[1]?.name || 'Player 2';
  const defaultStart = data.startScore || context.startScore || 501;

  const turns: NakkaMatchTurn[] = [];
  const highCheckouts: NakkaHighCheckout[] = [];

  let p1_180s = 0;
  let p2_180s = 0;
  let p1_140s = 0;
  let p2_140s = 0;
  let p1_100s = 0;
  let p2_100s = 0;

  let p1F9Score = 0;
  let p1F9Turns = 0;
  let p2F9Score = 0;
  let p2F9Turns = 0;

  let p1BestLegDarts: number | undefined;
  let p2BestLegDarts: number | undefined;

  const processPlayerVisits = (
    visits: NakkaMatchVisitDto[],
    legNumber: number,
    playerId: string,
    throwerSlot: 1 | 2,
    playerName: string
  ) => {
    let legDarts = 0;
    let oneEighties = 0;
    let oneForties = 0;
    let oneHundreds = 0;
    let f9Score = 0;
    let f9Turns = 0;

    for (let i = 1; i < visits.length; i++) {
      const prev = visits[i - 1];
      const cur = visits[i];
      const scoreBefore = typeof prev?.left === 'number' ? prev.left : defaultStart;
      const scoreAfter = typeof cur?.left === 'number' ? cur.left : 0;
      const rawScore = cur?.score;

      let pointsScored = typeof rawScore === 'number' ? rawScore : 0;
      if (pointsScored < 0 && scoreAfter === 0) {
        pointsScored = scoreBefore;
      } else if (pointsScored < 0) {
        pointsScored = Math.abs(pointsScored);
      }

      const dartsThrown = resolveNakkaVisitDarts(rawScore, scoreAfter);
      legDarts += dartsThrown;

      const isBust = pointsScored === 0 && scoreBefore === scoreAfter && scoreBefore > 0;

      turns.push({
        legNumber,
        roundNumber: i,
        playerId,
        throwerSlot,
        pointsScored,
        scoreBefore,
        scoreAfter,
        isBust,
        dartsThrown,
      });

      if (pointsScored === 180) oneEighties++;
      else if (pointsScored >= 140) oneForties++;
      else if (pointsScored >= 100) oneHundreds++;

      if (scoreAfter === 0 && pointsScored >= 100) {
        highCheckouts.push({
          finish: pointsScored,
          legNumber,
          playerId,
          playerName,
        });
      }

      if (i <= 3) {
        f9Score += pointsScored;
        f9Turns++;
      }
    }

    return { legDarts, oneEighties, oneForties, oneHundreds, f9Score, f9Turns };
  };

  for (let legIdx = 0; legIdx < legData.length; legIdx++) {
    const leg = legData[legIdx];
    const legNumber = legIdx + 1;
    const playerData = Array.isArray(leg.playerData) ? leg.playerData : [];

    const p1Visits = Array.isArray(playerData[0]) ? playerData[0] : [];
    const p2Visits = Array.isArray(playerData[1]) ? playerData[1] : [];

    const p1Summary = processPlayerVisits(p1Visits, legNumber, context.player1Id, 1, p1Name);
    p1_180s += p1Summary.oneEighties;
    p1_140s += p1Summary.oneForties;
    p1_100s += p1Summary.oneHundreds;
    p1F9Score += p1Summary.f9Score;
    p1F9Turns += p1Summary.f9Turns;

    if (leg.winner === 0 && p1Visits.length > 1) {
      p1BestLegDarts = p1BestLegDarts
        ? Math.min(p1BestLegDarts, p1Summary.legDarts)
        : p1Summary.legDarts;
    }

    const p2Summary = processPlayerVisits(p2Visits, legNumber, context.player2Id, 2, p2Name);
    p2_180s += p2Summary.oneEighties;
    p2_140s += p2Summary.oneForties;
    p2_100s += p2Summary.oneHundreds;
    p2F9Score += p2Summary.f9Score;
    p2F9Turns += p2Summary.f9Turns;

    if (leg.winner === 1 && p2Visits.length > 1) {
      p2BestLegDarts = p2BestLegDarts
        ? Math.min(p2BestLegDarts, p2Summary.legDarts)
        : p2Summary.legDarts;
    }
  }

  const player1FirstNineAvg =
    p1F9Turns > 0 ? Number(((p1F9Score / p1F9Turns)).toFixed(2)) : undefined;
  const player2FirstNineAvg =
    p2F9Turns > 0 ? Number(((p2F9Score / p2F9Turns)).toFixed(2)) : undefined;

  highCheckouts.sort((a, b) => b.finish - a.finish);

  return ok({
    turns,
    stats: {
      matchId: context.matchId,
      highCheckouts,
      player1OneEighties: p1_180s,
      player2OneEighties: p2_180s,
      player1OneForties: p1_140s,
      player2OneForties: p2_140s,
      player1OneHundreds: p1_100s,
      player2OneHundreds: p2_100s,
      player1FirstNineAvg,
      player2FirstNineAvg,
      player1BestLegDarts: p1BestLegDarts,
      player2BestLegDarts: p2BestLegDarts,
    },
  });
}




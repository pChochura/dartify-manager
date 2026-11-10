import { err, ok, type Result } from '@/lib/result';
import type { TournamentPhase } from '@/domain/tournament/phases';
import type {
  NakkaTournamentApiResponse,
  PlannedNakkaImport,
  NakkaImportPlayer,
  NakkaPlayerStats,
  NakkaImportedMatch,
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

  // Determine bracket type & phases
  const rawType = String(tourneyObj.type || tourneyObj.bracket_type || '').toLowerCase();
  const hasDoubleElim =
    rawType.includes('double elimination') ||
    rawType.includes('double_elimination') ||
    rawType.includes('de') ||
    (Array.isArray(tourneyObj.dw_table) && tourneyObj.dw_table.length > 0) ||
    (Array.isArray(tourneyObj.dl_table) && tourneyObj.dl_table.length > 0);

  const hasRoundRobin =
    rawType.includes('robin') ||
    rawType.includes('group') ||
    rawType.includes('league') ||
    Boolean(rrSetting.round_robin) ||
    (Array.isArray(tourneyObj.rr_table) && tourneyObj.rr_table.length > 0);

  const hasKnockout =
    Boolean(tSetting.tournament) ||
    (Array.isArray(tourneyObj.t_table) && tourneyObj.t_table.length > 0);

  let bracketType: 'single_elimination' | 'double_elimination' | 'round_robin' = 'single_elimination';
  if (hasDoubleElim) {
    bracketType = 'double_elimination';
  } else if (hasRoundRobin && !hasKnockout) {
    bracketType = 'round_robin';
  }

  const groupCount = typeof rrSetting.robin_count === 'number' && rrSetting.robin_count > 0
    ? rrSetting.robin_count
    : (Array.isArray(tourneyObj.rr_table) && tourneyObj.rr_table.length > 0 ? tourneyObj.rr_table.length : 4);
  const qualifiersCount = typeof tSetting.t_player_count === 'number' && tSetting.t_player_count > 0
    ? tSetting.t_player_count
    : 8;
  const qualifiersPerGroup = Math.max(1, Math.floor(qualifiersCount / Math.max(1, groupCount)));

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
    });
    phases.push({
      name: 'Knockout',
      format: 'single_elimination',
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
  const rawPlayersList = (
    data.entry_list ||
    tourneyObj.entry_list ||
    data.players ||
    tourneyObj.players ||
    data.members ||
    tourneyObj.members ||
    []
  ) as Array<Record<string, unknown>>;

  const players: NakkaImportPlayer[] = [];
  const seenNames = new Set<string>();

  for (let i = 0; i < rawPlayersList.length; i++) {
    const p = rawPlayersList[i];
    const candidateName = (typeof p?.name === 'string' ? p.name : '').trim();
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
  if (Array.isArray(tourneyObj.rr_table) && Array.isArray(tourneyObj.rr_result)) {
    let groupMatchOrder = 1;
    tourneyObj.rr_table.forEach((groupPlayers, gIdx) => {
      const groupNum = gIdx + 1;
      const grpRes = ((tourneyObj.rr_result as Array<Record<string, Record<string, { r?: number; a?: number }>>>)[gIdx]) || {};
      const validPlayers = (groupPlayers as string[]).filter((id) => id && id.length > 0);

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
          const winner = p1Legs > p2Legs ? p1 : p2Legs > p1Legs ? p2 : null;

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
            status: hasPlayed ? 'completed' : 'pending',
            legsToWin: groupLegsToWin,
            gameMode: format,
          });
        }
      }
    });
  }

  // 2. Knockout matches
  if (Array.isArray(tourneyObj.t_table) && tourneyObj.t_table.length > 1) {
    const knockoutPhaseIndex = phases.length > 1 ? 1 : 0;
    const roundCount = tourneyObj.t_table.length - 1; // last element is winner summary
    const tResult = (tourneyObj.t_result || []) as Array<Record<string, Record<string, { r?: number; a?: number }>>>;

    for (let r = 0; r < roundCount; r++) {
      const roundPlayers = tourneyObj.t_table[r] as string[];
      const matchCount = Math.floor(roundPlayers.length / 2);
      const roundRes = tResult[r] || {};

      for (let m = 0; m < matchCount; m++) {
        const p1 = roundPlayers[m * 2];
        const p2 = roundPlayers[m * 2 + 1];

        const p1Data = p1 && p2 ? roundRes[p1]?.[p2] : undefined;
        const p2Data = p1 && p2 ? roundRes[p2]?.[p1] : undefined;
        const p1Legs = p1Data?.r ?? 0;
        const p2Legs = p2Data?.r ?? 0;
        const p1Avg = p1Data?.a ?? null;
        const p2Avg = p2Data?.a ?? null;
        const hasPlayed = p1Data !== undefined || p2Data !== undefined;
        let winner = p1Legs > p2Legs ? p1 : p2Legs > p1Legs ? p2 : (hasPlayed ? p1 : null);

        // If not decided by scores but advanced in next round of t_table
        if (!winner && r + 1 < tourneyObj.t_table.length) {
          const nextRoundPlayers = tourneyObj.t_table[r + 1] as string[];
          const advancedPlayer = nextRoundPlayers[m];
          if (advancedPlayer && (advancedPlayer === p1 || advancedPlayer === p2)) {
            winner = advancedPlayer;
          }
        }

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
          status: hasPlayed || winner ? 'completed' : 'pending',
          legsToWin: knockoutLegsToWin,
          gameMode: format,
          matchKey: `k_${r + 1}_${m + 1}`,
          nextMatchKey: r + 1 < roundCount ? `k_${r + 2}_${Math.floor(m / 2) + 1}` : null,
          nextMatchSlot: r + 1 < roundCount ? (m % 2 === 0 ? 1 : 2) : null,
        });
      }
    }
  }

  // If players list was empty, attempt to extract distinct player names from matches
  const rawMatches = (data.matches || tourneyObj.matches || []) as Array<Record<string, unknown>>;
  if (players.length === 0 && Array.isArray(rawMatches)) {
    for (const m of rawMatches) {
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
    matchesCount: importedMatches.length > 0 ? importedMatches.length : (Array.isArray(rawMatches) ? rawMatches.length : 0),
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


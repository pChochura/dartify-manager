import { err, ok, type Result } from '@/lib/result';
import type {
  NakkaTournamentApiResponse,
  PlannedNakkaImport,
  NakkaImportPlayer,
  NakkaPlayerStats,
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

  // Determine format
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

  // Determine bracket type
  const rawType = String(tourneyObj.type || tourneyObj.bracket_type || '').toLowerCase();
  let bracketType: 'single_elimination' | 'double_elimination' | 'round_robin' = 'single_elimination';
  if (
    rawType.includes('double elimination') ||
    rawType.includes('double_elimination') ||
    rawType.includes('de') ||
    (Array.isArray(tourneyObj.dw_table) && tourneyObj.dw_table.length > 0) ||
    (Array.isArray(tourneyObj.dl_table) && tourneyObj.dl_table.length > 0)
  ) {
    bracketType = 'double_elimination';
  } else if (
    rawType.includes('robin') ||
    rawType.includes('group') ||
    rawType.includes('league') ||
    Boolean(rrSetting.round_robin) ||
    (Array.isArray(tourneyObj.rr_table) && tourneyObj.rr_table.length > 0)
  ) {
    bracketType = 'round_robin';
  }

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
    players,
    matchesCount: Array.isArray(rawMatches) ? rawMatches.length : 0,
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

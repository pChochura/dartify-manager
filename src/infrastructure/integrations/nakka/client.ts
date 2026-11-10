import { ok, err, type Result } from '@/lib/result';
import {
  parseNakkaIdFromUrl,
  parseNakkaLeagueIdFromUrl,
  mapNakkaTournamentToImport,
  mapNakkaLeagueToImport,
  mapNakkaPlayerStats,
} from '@/domain/integrations/nakka/mapper';
import type {
  PlannedNakkaImport,
  PlannedNakkaLeagueImport,
  NakkaPlayerStats,
  NakkaPublicTournamentItem,
  NakkaPublicLeagueItem,
} from '@/domain/integrations/nakka/types';

const NAKKA_API_BASE = 'https://api.n01darts.com/api/v1';

export class NakkaHttpClient {
  /**
   * Fetches public tournament data from Nakka (n01) given a full URL or tournament ID.
   */
  async fetchTournament(urlOrId: string): Promise<Result<PlannedNakkaImport>> {
    const nakkaId = parseNakkaIdFromUrl(urlOrId);
    if (!nakkaId) {
      return err('invalid_input', 'Nieprawidłowy link lub identyfikator turnieju Nakka (n01).');
    }

    try {
      const endpoint = `${NAKKA_API_BASE}/tournament/get?tdid=${encodeURIComponent(nakkaId)}&id=${encodeURIComponent(nakkaId)}`;
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        cache: 'no-store',
      });

      if (!res.ok) {
        if (res.status === 404) {
          return err('not_found', `Turniej Nakka o identyfikatorze "${nakkaId}" nie został odnaleziony.`);
        }
        return err('unexpected', `Błąd serwera Nakka: HTTP ${res.status}`);
      }

      const rawJson = await res.json();
      return mapNakkaTournamentToImport(rawJson, nakkaId);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Nieznany błąd sieci';
      return err('unexpected', `Błąd połączenia z serwerem Nakka: ${msg}`);
    }
  }

  /**
   * Fetches public league data from Nakka (n01) given a full URL or league ID.
   */
  async fetchLeague(urlOrId: string): Promise<Result<PlannedNakkaLeagueImport>> {
    const lgid = parseNakkaLeagueIdFromUrl(urlOrId);
    if (!lgid) {
      return err('invalid_input', 'Nieprawidłowy link lub identyfikator ligi Nakka (n01).');
    }

    try {
      const phpBase = 'https://lbc.n01darts.com/n01/league';

      // 1. Fetch main league data
      const lgDataRes = await fetch(`${phpBase}/n01_league.php?cmd=get_lg_data&lgid=${encodeURIComponent(lgid)}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });

      if (!lgDataRes.ok) {
        if (lgDataRes.status === 404) {
          return err('not_found', `Liga Nakka o identyfikatorze "${lgid}" nie została odnaleziona.`);
        }
        return err('unexpected', `Błąd serwera Nakka: HTTP ${lgDataRes.status}`);
      }

      const lgData = await lgDataRes.json();
      if (!lgData || lgData.result < 0 || !lgData.lgid) {
        return err('not_found', `Liga Nakka "${lgid}" nie istnieje lub nie posiada publicznych danych.`);
      }

      // 2. Fetch connected tournaments, entry list and stats list concurrently
      const [seasonListRes, entryListRes, statsListRes] = await Promise.all([
        fetch(`${phpBase}/n01_league.php?cmd=get_season_list&lgid=${encodeURIComponent(lgid)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ skip: 0, count: 100, sort: 'date', sort_order: -1 }),
          cache: 'no-store',
        }).catch(() => null),

        fetch(`${phpBase}/n01_league.php?cmd=get_entry_list&lgid=${encodeURIComponent(lgid)}`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        }).catch(() => null),

        fetch(`${phpBase}/n01_stats_l.php?cmd=stats_list&lgid=${encodeURIComponent(lgid)}`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        }).catch(() => null),
      ]);

      const seasonList = seasonListRes && seasonListRes.ok ? await seasonListRes.json() : [];
      const entryList = entryListRes && entryListRes.ok ? await entryListRes.json() : [];
      const statsListRaw = statsListRes && statsListRes.ok ? await statsListRes.json() : {};

      const safeSeasonList = Array.isArray(seasonList) ? seasonList : [];
      const safeEntryList = Array.isArray(entryList) ? entryList : [];
      const safeStatsList = typeof statsListRaw === 'object' && statsListRaw !== null && !Array.isArray(statsListRaw) ? statsListRaw : {};

      return mapNakkaLeagueToImport(lgid, lgData, safeSeasonList, safeEntryList, safeStatsList);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Nieznany błąd sieci';
      return err('unexpected', `Błąd połączenia z serwerem Nakka: ${msg}`);
    }
  }

  /**
   * Fetches player statistics from Nakka (n01) given a player ID.
   */
  async fetchPlayerStats(playerId: string): Promise<Result<NakkaPlayerStats>> {
    const trimmedId = playerId.trim();
    if (!trimmedId) {
      return err('invalid_input', 'Identyfikator gracza Nakka jest wymagany.');
    }

    try {
      const endpoint = `${NAKKA_API_BASE}/stats/player?id=${encodeURIComponent(trimmedId)}`;
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        cache: 'no-store',
      });

      if (!res.ok) {
        return err('unexpected', `Błąd pobierania statystyk gracza z Nakka: HTTP ${res.status}`);
      }

      const rawJson = await res.json();
      return mapNakkaPlayerStats(rawJson, trimmedId);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Nieznany błąd sieci';
      return err('unexpected', `Błąd połączenia z Nakka: ${msg}`);
    }
  }

  /**
   * Searches public Nakka tournaments by keyword (title/organizer tag).
   */
  async searchTournaments(keyword: string, count = 50): Promise<Result<NakkaPublicTournamentItem[]>> {
    const trimmed = keyword.trim();
    if (!trimmed) {
      return ok([]);
    }

    try {
      const endpoint = `${NAKKA_API_BASE}/tournament/list?keyword=${encodeURIComponent(trimmed)}&count=${count}&sort=createTime&order=desc`;
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        cache: 'no-store',
      });

      if (!res.ok) {
        return err('unexpected', `Błąd serwera Nakka: HTTP ${res.status}`);
      }

      const json = await res.json();
      if (json.result !== 0 || !Array.isArray(json.list)) {
        return err('unexpected', json.error || 'Nieprawidłowa odpowiedź serwera Nakka');
      }

      return ok(json.list as NakkaPublicTournamentItem[]);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Nieznany błąd sieci';
      return err('unexpected', `Błąd połączenia z serwerem Nakka: ${msg}`);
    }
  }

  /**
   * Searches public Nakka leagues by keyword (title/organizer tag).
   */
  async searchLeagues(keyword: string, count = 50): Promise<Result<NakkaPublicLeagueItem[]>> {
    const trimmed = keyword.trim();
    if (!trimmed) {
      return ok([]);
    }

    try {
      const endpoint = `${NAKKA_API_BASE}/league/list?keyword=${encodeURIComponent(trimmed)}&count=${count}&sort=createTime&order=desc`;
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        cache: 'no-store',
      });

      if (!res.ok) {
        return err('unexpected', `Błąd serwera Nakka: HTTP ${res.status}`);
      }

      const json = await res.json();
      if (json.result !== 0 || !Array.isArray(json.list)) {
        return err('unexpected', json.error || 'Nieprawidłowa odpowiedź serwera Nakka');
      }

      return ok(json.list as NakkaPublicLeagueItem[]);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Nieznany błąd sieci';
      return err('unexpected', `Błąd połączenia z serwerem Nakka: ${msg}`);
    }
  }
}

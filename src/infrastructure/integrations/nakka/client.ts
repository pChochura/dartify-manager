import { ok, err, type Result } from '@/lib/result';
import {
  parseNakkaIdFromUrl,
  mapNakkaTournamentToImport,
  mapNakkaPlayerStats,
} from '@/domain/integrations/nakka/mapper';
import type {
  PlannedNakkaImport,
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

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
  NakkaTournamentMatchSummary,
  NakkaMatchDetailDto,
  NakkaLiveTournamentFeedItem,
} from '@/domain/integrations/nakka/types';
import type { NakkaRawOnlineMatch } from '@/domain/player/extended-stats';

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

    let rawJson: unknown;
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

      rawJson = await res.json();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Unknown network error';
      return err('unexpected', `Failed to connect to Nakka server: ${msg}`);
    }

    try {
      return mapNakkaTournamentToImport(rawJson, nakkaId);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Invalid tournament data';
      return err('unexpected', `Failed to parse Nakka tournament data: ${msg}`);
    }
  }

  /**
   * Fetches public league data from Nakka (n01) given a full URL or league ID.
   */
  async fetchLeague(urlOrId: string): Promise<Result<PlannedNakkaLeagueImport>> {
    const lgid = parseNakkaLeagueIdFromUrl(urlOrId);
    if (!lgid) {
      return err('invalid_input', 'Invalid Nakka (n01) league link or ID.');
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
          return err('not_found', `Nakka league "${lgid}" was not found.`);
        }
        return err('unexpected', `Nakka server error: HTTP ${lgDataRes.status}`);
      }

      const lgData = await lgDataRes.json();
      if (!lgData || lgData.result < 0 || !lgData.lgid) {
        return err('not_found', `Nakka league "${lgid}" does not exist or has no public data.`);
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
      const msg = e instanceof Error ? e.message : 'Unknown network error';
      return err('unexpected', `Failed to connect to Nakka server: ${msg}`);
    }
  }

  private async fetchNakkaPStatsList(playerId: string): Promise<{
    paramKey: 'gid' | 'tid' | 'fid' | 'name';
    cleanValue: string;
    trimmedId: string;
    rawMatches: NakkaRawOnlineMatch[];
  } | null> {
    const trimmedId = playerId.trim();
    const paramKey: 'gid' | 'tid' | 'fid' | 'name' = trimmedId.startsWith('gid:')
      ? 'gid'
      : trimmedId.startsWith('tid:')
      ? 'tid'
      : trimmedId.startsWith('fid:')
      ? 'fid'
      : /^\d{10,}$/.test(trimmedId)
      ? 'gid'
      : 'name';
    const cleanValue = trimmedId.replace(/^(gid|tid|fid):/, '');

    const n01Url = `https://lbc.n01darts.com/n01/online/n01_pstats.php?cmd=list&${paramKey}=${encodeURIComponent(cleanValue)}`;
    const timeoutSignal =
      typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(12000)
        : undefined;
    const n01Res = await fetch(n01Url, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: timeoutSignal,
    }).catch(() => null);

    if (n01Res && n01Res.ok) {
      const data = await n01Res.json().catch(() => null);
      if (data && data.result === 0 && Array.isArray(data.list)) {
        return {
          paramKey,
          cleanValue,
          trimmedId,
          rawMatches: data.list as NakkaRawOnlineMatch[],
        };
      }
    }

    return null;
  }

  /**
   * Fetches full online match history list from Nakka n01_pstats.php for deep client analytics.
   */
  async fetchPlayerHistory(playerId: string): Promise<
    Result<{
      nakkaId: string;
      resolvedName: string;
      queriedName?: string;
      rawMatches: NakkaRawOnlineMatch[];
    }>
  > {
    const trimmedId = playerId.trim();
    if (!trimmedId) {
      return err('invalid_input', 'Nakka player ID is required.');
    }

    try {
      const res = await this.fetchNakkaPStatsList(trimmedId);
      if (!res) {
        return err('not_found', `Nakka history could not be loaded for "${trimmedId}".`);
      }

      let resolvedName = res.cleanValue;
      for (const m of res.rawMatches) {
        if (res.paramKey !== 'name' && m.me?.n) {
          resolvedName = m.me.n;
          break;
        }
      }

      return ok({
        nakkaId: res.trimmedId,
        resolvedName,
        queriedName: res.paramKey === 'name' ? res.cleanValue : undefined,
        rawMatches: res.rawMatches,
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Unknown network error';
      return err('unexpected', `Failed to connect to Nakka server: ${msg}`);
    }
  }

  /**
   * Fetches player statistics from Nakka (n01) given a player ID.
   */
  async fetchPlayerStats(playerId: string): Promise<Result<NakkaPlayerStats>> {
    const trimmedId = playerId.trim();
    if (!trimmedId) {
      return err('invalid_input', 'Nakka player ID is required.');
    }

    try {
      // 1. Try real Nakka (n01) online stats endpoint on lbc.n01darts.com
      const n01Data = await this.fetchNakkaPStatsList(trimmedId);
      if (n01Data) {
        const { paramKey, cleanValue } = n01Data;
        let matchesList = n01Data.rawMatches;
        if (paramKey === 'name' && matchesList.length > 0) {
          const cleanLower = cleanValue.toLowerCase();
          const exact = matchesList.filter((m) => m.me?.n && m.me.n.trim().toLowerCase() === cleanLower);
          if (exact.length > 0) {
            matchesList = exact;
          }
        }

        if (matchesList.length > 0) {
          let totalScore = 0;
          let totalDarts = 0;
          let f9Score = 0;
          let f9Darts = 0;
          let oneEighties = 0;
          let oneForties = 0;
          let oneHundreds = 0;
          let highestFinish = 0;
          let totalLegsWon = 0;
          let totalMatchesWon = 0;
          let resolvedName = cleanValue;

          for (const match of matchesList) {
            if (paramKey !== 'name' && match.me?.n && (!resolvedName || resolvedName === cleanValue)) {
              resolvedName = match.me.n;
            }
            if (match.s) totalScore += match.s;
            if (match.d) totalDarts += match.d;
            if (match.f9 && match.f9[0] && match.f9[1]) {
              f9Score += match.f9[0];
              f9Darts += match.f9[1];
            }
            if (Array.isArray(match.h)) {
              oneEighties += match.h[9] || 0;
              oneForties += (match.h[6] || 0) + (match.h[7] || 0) + (match.h[8] || 0);
              oneHundreds += (match.h[4] || 0) + (match.h[5] || 0);
            }
            if (match.wl) totalLegsWon += match.wl;
            if (match.r === 1) totalMatchesWon += 1;
            if (Array.isArray(match.legs)) {
              for (const leg of match.legs) {
                if (leg[3] && leg[3] > highestFinish) {
                  highestFinish = leg[3];
                }
              }
            }
          }

          const threeDartAvg = totalDarts > 0 ? Number(((totalScore / totalDarts) * 3).toFixed(2)) : 0;
          const firstNineAvg = f9Darts > 0 ? Number(((f9Score / f9Darts) * 3).toFixed(2)) : undefined;

          return ok({
            nakkaId: trimmedId,
            name: resolvedName,
            threeDartAvg,
            firstNineAvg,
            highestFinish: highestFinish > 0 ? highestFinish : undefined,
            oneEighties,
            oneForties,
            oneHundreds,
            totalLegsWon,
            totalMatchesWon,
          });
        } else {
          // Nakka query succeeded with 0 recorded online matches so far
          return ok({
            nakkaId: trimmedId,
            name: cleanValue,
            threeDartAvg: 0,
            oneEighties: 0,
            oneForties: 0,
            oneHundreds: 0,
            totalLegsWon: 0,
            totalMatchesWon: 0,
          });
        }
      }

      // 2. Fallback to API base endpoint
      const endpoint = `${NAKKA_API_BASE}/stats/player?id=${encodeURIComponent(trimmedId)}`;
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        cache: 'no-store',
      });

      if (!res.ok) {
        return err('not_found', `Player profile or stats not found on Nakka for "${trimmedId}".`);
      }

      const rawJson = await res.json();
      return mapNakkaPlayerStats(rawJson, trimmedId);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Unknown network error';
      return err('unexpected', `Failed to connect to Nakka server: ${msg}`);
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
        return err('unexpected', `Nakka server error: HTTP ${res.status}`);
      }

      const json = await res.json();
      if (json.result !== 0 || !Array.isArray(json.list)) {
        return err('unexpected', json.error || 'Invalid response from Nakka server');
      }

      return ok(json.list as NakkaPublicTournamentItem[]);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Unknown network error';
      return err('unexpected', `Failed to connect to Nakka server: ${msg}`);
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
        return err('unexpected', `Nakka server error: HTTP ${res.status}`);
      }

      const json = await res.json();
      if (json.result !== 0 || !Array.isArray(json.list)) {
        return err('unexpected', json.error || 'Invalid response from Nakka server');
      }

      return ok(json.list as NakkaPublicLeagueItem[]);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Unknown network error';
      return err('unexpected', `Failed to connect to Nakka server: ${msg}`);
    }
  }

  /**
   * Fetches tournament match summaries from Nakka history (includes tmid, p1/p2, legs won).
   */
  async fetchTournamentMatchList(tdid: string): Promise<Result<NakkaTournamentMatchSummary[]>> {
    const cleanId = tdid.trim();
    if (!cleanId) {
      return ok([]);
    }

    try {
      const endpoint = `https://lbc.n01darts.com/n01/tournament/n01_history.php?cmd=get_t_list&tdid=${encodeURIComponent(cleanId)}&skip=0&count=200`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });

      if (!res.ok) {
        return err('unexpected', `Failed to fetch Nakka matches list: HTTP ${res.status}`);
      }

      const json = await res.json();
      const list = Array.isArray(json?.list) ? json.list : [];
      return ok(list as NakkaTournamentMatchSummary[]);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Unknown network error';
      return err('unexpected', `Failed to connect to Nakka server: ${msg}`);
    }
  }

  /**
   * Fetches detailed leg and visit throws for a specific match token (tmid).
   */
  async fetchMatchDetail(tmid: string): Promise<Result<NakkaMatchDetailDto>> {
    const cleanTmid = tmid.trim();
    if (!cleanTmid) {
      return err('invalid_input', 'Missing Nakka match tmid identifier.');
    }

    try {
      const endpoint = `https://lbc.n01darts.com/n01/tournament/n01_user_t.php?cmd=match_view`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ tmid: cleanTmid }),
        cache: 'no-store',
      });

      if (!res.ok) {
        return err('unexpected', `Failed to fetch Nakka match throws: HTTP ${res.status}`);
      }

      const json = await res.json();
      if (!json || !Array.isArray(json.legData)) {
        return err('not_found', 'No detailed throws data found for this match.');
      }

      return ok(json as NakkaMatchDetailDto);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Unknown network error';
      return err('unexpected', `Failed to connect to Nakka server: ${msg}`);
    }
  }

  /**
   * Fetches the latest live/active tournaments directly from the Nakka tournament portal (https://n01darts.com/n01/tournament/).
   */
  async fetchLiveTournaments(count = 6): Promise<Result<NakkaLiveTournamentFeedItem[]>> {
    try {
      const endpoint = 'https://lbc.n01darts.com/n01/tournament/n01_tournament.php?cmd=get_list&skip=0&count=20&keyword=';
      const timeoutSignal =
        typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(6000)
          : undefined;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          status: [30, 25, 20, 10, 40],
          sort: 0,
        }),
        signal: timeoutSignal,
        next: { revalidate: 60 },
      });

      if (!res.ok) {
        return err('unexpected', `Failed to fetch Nakka live list: HTTP ${res.status}`);
      }

      const list = await res.json();
      if (!Array.isArray(list)) {
        return ok([]);
      }

      // Prioritize active (status 30 = in session, 25 = bracket created, 20 = entries open)
      const sorted = [...list].sort((a, b) => {
        const aActive = a.status === 30 ? 3 : a.status === 25 ? 2 : a.status === 20 ? 1 : 0;
        const bActive = b.status === 30 ? 3 : b.status === 25 ? 2 : b.status === 20 ? 1 : 0;
        if (aActive !== bActive) return bActive - aActive;
        return (b.createTime || 0) - (a.createTime || 0);
      });

      const top = sorted.slice(0, count);

      // Attempt to enrich active tournaments with live match telemetry
      const enriched: NakkaLiveTournamentFeedItem[] = await Promise.all(
        top.map(async (item) => {
          let currentMatch: string | undefined;
          if (item.status === 30 && item.tdid) {
            try {
              const matchUrl = `https://lbc.n01darts.com/n01/tournament/n01_history.php?cmd=get_t_list&tdid=${encodeURIComponent(item.tdid)}&skip=0&count=1`;
              const matchRes = await fetch(matchUrl, {
                method: 'POST',
                headers: { Accept: 'application/json' },
                signal: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(2000) : undefined,
              });
              if (matchRes.ok) {
                const matchData = await matchRes.json();
                const m = matchData?.list?.[0];
                if (m && m.p1name && m.p2name) {
                  currentMatch = `${m.p1name} (${m.p1winLegs ?? 0}) vs (${m.p2winLegs ?? 0}) ${m.p2name}`;
                }
              }
            } catch {
              // ignore enrichment failure
            }
          }

          return {
            id: item.tdid,
            title: item.title || item.tdid,
            status: item.status,
            currentMatch,
            totalScore: item.s,
            totalDarts: item.d,
            date: item.t_date || item.createTime,
          };
        })
      );

      return ok(enriched);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Unknown network error';
      return err('unexpected', `Failed to connect to Nakka server: ${msg}`);
    }
  }
}

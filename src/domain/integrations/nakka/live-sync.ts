/**
 * Domain helpers for Nakka live tournament identification and match correlation.
 */

import type { NakkaTournamentMatchSummary } from './types';

/**
 * Checks whether a tournament originated from Nakka (n01).
 */
export function isNakkaTournament(
  registrationFields: unknown,
  matches?: Array<{ active_station_name?: string | null }>
): boolean {
  if (registrationFields && typeof registrationFields === 'object') {
    const fields = registrationFields as Record<string, unknown>;
    if (typeof fields.nakka_tdid === 'string' && fields.nakka_tdid.trim().length > 0) {
      return true;
    }
  }

  if (matches && matches.some((m) => typeof m.active_station_name === 'string' && m.active_station_name.startsWith('nakka:'))) {
    return true;
  }

  return false;
}

/**
 * Extracts the Nakka tournament ID (tdid) from metadata or match station tokens.
 */
export function extractNakkaTournamentId(
  registrationFields: unknown,
  matches?: Array<{ active_station_name?: string | null }>
): string | null {
  if (registrationFields && typeof registrationFields === 'object') {
    const fields = registrationFields as Record<string, unknown>;
    if (typeof fields.nakka_tdid === 'string' && fields.nakka_tdid.trim().length > 0) {
      return fields.nakka_tdid.trim();
    }
  }

  if (matches) {
    for (const m of matches) {
      if (typeof m.active_station_name === 'string' && m.active_station_name.startsWith('nakka:')) {
        const tmid = m.active_station_name.replace(/^nakka:/, '');
        // tmid format: t_<tdid>_<match_code> or <tdid>_<match_code> or t_<tdid>_rr_...
        // e.g. "t_5eAP_8816_rr_0_32lJ_5ujk" -> "t_5eAP_8816" or "5eAP_8816"
        const rrMatch = tmid.match(/^(t_[^_]+_[^_]+)_rr_/);
        if (rrMatch?.[1]) {
          return rrMatch[1];
        }
        const parts = tmid.split('_');
        if (parts.length >= 3 && parts[0] === 't') {
          return `${parts[0]}_${parts[1]}_${parts[2]}`;
        }
        if (parts.length >= 2 && parts[0] === 't') {
          return `${parts[0]}_${parts[1]}`;
        }
        if (parts.length >= 1 && parts[0]) {
          return parts[0];
        }
      }
    }
  }

  return null;
}

/**
 * Checks whether a tournament is actively live from Nakka.
 */
export function isNakkaLiveTournament(
  tournament: { status: string; registration_fields?: unknown },
  matches?: Array<{ active_station_name?: string | null }>
): boolean {
  if (tournament.status !== 'in_progress') {
    return false;
  }
  return isNakkaTournament(tournament.registration_fields, matches);
}

/**
 * Correlates an imported match with a Nakka history match summary token (tmid).
 */
export function matchToNakkaTmid(
  match: {
    player1NakkaId?: string | null;
    player2NakkaId?: string | null;
    player1Name?: string | null;
    player2Name?: string | null;
    groupNumber?: number | null;
    matchOrder?: number | null;
    isThirdPlaceMatch?: boolean | null;
  },
  nakkaMatchesList: NakkaTournamentMatchSummary[]
): string | null {
  if (!match.player1NakkaId && !match.player2NakkaId && !match.player1Name && !match.player2Name) {
    return null;
  }

  const p1Id = match.player1NakkaId;
  const p2Id = match.player2NakkaId;
  const p1NameLower = match.player1Name?.trim().toLowerCase();
  const p2NameLower = match.player2Name?.trim().toLowerCase();
  const isT3 = Boolean(match.isThirdPlaceMatch || (match.matchOrder === 2 && !match.groupNumber));

  // If this is a 3rd place match, search specifically for 3rd place history tokens first
  if (isT3) {
    const t3Match = nakkaMatchesList.find((hist) => {
      const isHistT3 = hist.tmid.includes('_t3_') || Boolean(hist.title && hist.title.toLowerCase().includes('3rd'));
      if (!isHistT3) return false;

      if (p1Id && p2Id) {
        if (hist.p1tpid === p1Id && hist.p2tpid === p2Id) return true;
        if (hist.p1tpid === p2Id && hist.p2tpid === p1Id) return true;
      }
      if (p1NameLower && p2NameLower && hist.p1name && hist.p2name) {
        const h1 = hist.p1name.trim().toLowerCase();
        const h2 = hist.p2name.trim().toLowerCase();
        if (h1 === p1NameLower && h2 === p2NameLower) return true;
        if (h1 === p2NameLower && h2 === p1NameLower) return true;
      }
      return false;
    });

    if (t3Match) return t3Match.tmid;
  }

  const found = nakkaMatchesList.find((hist) => {
    const isHistT3 = hist.tmid.includes('_t3_') || Boolean(hist.title && hist.title.toLowerCase().includes('3rd'));
    if (!isT3 && isHistT3) return false;

    // 1. Direct or inverted match by player ID
    if (p1Id && p2Id) {
      if (hist.p1tpid === p1Id && hist.p2tpid === p2Id) return true;
      if (hist.p1tpid === p2Id && hist.p2tpid === p1Id) return true;
    }

    // 2. Direct or inverted match by player name
    if (p1NameLower && p2NameLower && hist.p1name && hist.p2name) {
      const h1 = hist.p1name.trim().toLowerCase();
      const h2 = hist.p2name.trim().toLowerCase();
      if (h1 === p1NameLower && h2 === p2NameLower) return true;
      if (h1 === p2NameLower && h2 === p1NameLower) return true;
    }

    // 3. Round-robin match by group & player ID/name
    if (match.groupNumber !== null && match.groupNumber !== undefined) {
      const groupToken = `_rr_${match.groupNumber - 1}_`;
      if (
        hist.tmid.includes(groupToken) &&
        ((p1Id && hist.tmid.includes(p1Id)) || (p1NameLower && hist.p1name?.toLowerCase() === p1NameLower)) &&
        ((p2Id && hist.tmid.includes(p2Id)) || (p2NameLower && hist.p2name?.toLowerCase() === p2NameLower))
      ) {
        return true;
      }
    }

    return false;
  });

  return found?.tmid ?? null;
}

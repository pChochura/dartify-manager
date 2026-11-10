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
    groupNumber?: number | null;
  },
  nakkaMatchesList: NakkaTournamentMatchSummary[]
): string | null {
  if (!match.player1NakkaId && !match.player2NakkaId) {
    return null;
  }

  const found = nakkaMatchesList.find((hist) => {
    const directMatch =
      hist.p1tpid === match.player1NakkaId && hist.p2tpid === match.player2NakkaId;
    const invertedMatch =
      hist.p1tpid === match.player2NakkaId && hist.p2tpid === match.player1NakkaId;
    const rrGroupMatch =
      match.groupNumber !== null &&
      match.groupNumber !== undefined &&
      hist.tmid.includes(`_rr_${match.groupNumber - 1}_`) &&
      hist.tmid.includes(match.player1NakkaId || '') &&
      hist.tmid.includes(match.player2NakkaId || '');

    return directMatch || invertedMatch || Boolean(rrGroupMatch);
  });

  return found?.tmid ?? null;
}

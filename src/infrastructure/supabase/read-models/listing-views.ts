import type { PlayerRow, TournamentRow } from '@/types/rows';
import type { Db } from '../match-mappers';
import { loadClubRefs } from './tournament-views';
import type { LeagueInfoRef } from '@/domain/league/types';

export type { LeagueInfoRef };

export type TournamentWithPlayerCount = TournamentRow & {
  players: { count: number }[];
  venue_name?: string | null;
  venue_address?: string | null;
  venue_image_url?: string | null;
  venue_website?: string | null;
  club_name?: string | null;
  club_slug?: string | null;
  league_info?: LeagueInfoRef | null;
};
export type PublicHubTournament = TournamentWithPlayerCount;

export async function loadLeagueRefs(
  db: Db,
  seasonIds: (string | null | undefined)[]
): Promise<Map<string, LeagueInfoRef>> {
  const validIds = Array.from(new Set(seasonIds.filter(Boolean))) as string[];
  if (validIds.length === 0) return new Map();

  const { data: seasons } = await db
    .from('league_seasons')
    .select('id, name, slug, leagues(id, name, slug, is_private)')
    .in('id', validIds);

  const map = new Map<string, LeagueInfoRef>();
  for (const s of seasons ?? []) {
    const league = s.leagues as unknown as { id: string; name: string; slug: string; is_private: boolean } | null;
    if (league) {
      map.set(s.id, {
        league_name: league.name,
        league_slug: league.slug,
        season_name: s.name,
        round_number: null,
        is_private: Boolean(league.is_private),
      });
    }
  }

  return map;
}

export const TOURNAMENT_PLAYERS_SELECT = 'players(deleted_at, is_unpaired)';

type PlayerCountRow = { deleted_at: string | null; is_unpaired: boolean | null };

// Counts only active roster entries, matching the tournament detail view.
export function withActivePlayerCount<T extends { team_format?: string | null }>(
  tournament: T
): Omit<T, 'players'> & { players: { count: number }[] } {
  const rows = ((tournament as unknown as { players?: PlayerCountRow[] }).players ?? []);
  const isDoubles = tournament.team_format === 'doubles';
  const count = isDoubles
    ? rows.filter((p) => !p.deleted_at).reduce((sum, p) => sum + (p.is_unpaired ? 1 : 2), 0)
    : rows.filter((p) => !p.deleted_at).length;
  return { ...tournament, players: [{ count }] };
}

export async function listJoinableTournaments(db: Db, limit = 50): Promise<PublicHubTournament[]> {
  const { data: tournaments } = await db
    .from('tournaments')
    .select('*, players(deleted_at, is_unpaired)')
    .eq('is_private', false)
    .is('deleted_at', null)
    .in('status', ['open', 'in_progress', 'completed'])
    .order('created_at', { ascending: false })
    .limit(limit);

  if (!tournaments || tournaments.length === 0) {
    return [];
  }

  const organizerIds: string[] = Array.from(
    new Set(tournaments.map((t) => t.organizer_id).filter((id): id is string => Boolean(id)))
  );

  const { data: profiles } = organizerIds.length > 0
    ? await db
        .from('profiles')
        .select('id, venue_name, full_name, nickname, address, venue_image_url, avatar_url, website')
        .in('id', organizerIds)
    : { data: [] };

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
  const [clubMap, leagueMap] = await Promise.all([
    loadClubRefs(db, tournaments.map((t) => t.club_id)),
    loadLeagueRefs(db, tournaments.map((t) => t.league_season_id)),
  ]);

  return tournaments.map((t) => {
    const prof = t.organizer_id ? profileMap.get(t.organizer_id) : undefined;
    const club = t.club_id ? clubMap.get(t.club_id) : undefined;
    const leagueBase = t.league_season_id ? leagueMap.get(t.league_season_id) : undefined;
    const league_info = leagueBase
      ? {
          ...leagueBase,
          round_number: t.round_number ?? null,
        }
      : null;

    return {
      ...withActivePlayerCount(t),
      venue_name: prof?.venue_name || prof?.full_name || null,
      venue_address: prof?.address || null,
      venue_image_url: prof?.venue_image_url || prof?.avatar_url || null,
      venue_website: prof?.website || null,
      club_name: club?.name ?? null,
      club_slug: club?.slug ?? null,
      league_info,
    };
  }) as PublicHubTournament[];
}

export async function listRecentTournaments(db: Db, limit = 24): Promise<TournamentWithPlayerCount[]> {
  const { data } = await db
    .from('tournaments')
    .select(`*, ${TOURNAMENT_PLAYERS_SELECT}`)
    .eq('is_private', false)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(limit);
  return (data ?? []).map(withActivePlayerCount) as unknown as TournamentWithPlayerCount[];
}


export async function findTournamentByPublicSlug(db: Db, slug: string): Promise<TournamentRow | null> {
  const { data } = await db
    .from('tournaments')
    .select('*')
    .eq('public_slug', slug)
    .is('deleted_at', null)
    .maybeSingle();
  return data ?? null;
}

export async function listPlayersOfTournament(db: Db, tournamentId: string): Promise<PlayerRow[]> {
  const { data } = await db
    .from('players')
    .select('*')
    .eq('tournament_id', tournamentId)
    .is('deleted_at', null)
    .order('created_at', { ascending: true });
  return data ?? [];
}

export async function listArchivedPlayersOfTournament(db: Db, tournamentId: string): Promise<PlayerRow[]> {
  const { data } = await db
    .from('players')
    .select('*')
    .eq('tournament_id', tournamentId)
    .not('deleted_at', 'is', null)
    .order('created_at', { ascending: true });
  return data ?? [];
}

export async function loadOrganizerDashboard(db: Db, organizerId: string) {
  const { data: profile } = await db.from('profiles').select('*').eq('id', organizerId).single();
  const { data: allTournaments } = await db
    .from('tournaments')
    .select(`*, ${TOURNAMENT_PLAYERS_SELECT}`)
    .eq('organizer_id', organizerId)
    .order('created_at', { ascending: false });

  const rawList = allTournaments ?? [];
  const leagueMap = await loadLeagueRefs(
    db,
    rawList.map((t) => t.league_season_id)
  );

  const attachLeagueInfo = (
    t: TournamentRow & { players: { count: number }[] }
  ): TournamentWithPlayerCount => {
    const leagueBase = t.league_season_id ? leagueMap.get(t.league_season_id) : undefined;
    return {
      ...t,
      league_info: leagueBase
        ? {
            ...leagueBase,
            round_number: t.round_number ?? null,
          }
        : null,
    };
  };

  const tournaments = rawList
    .filter((t) => !t.deleted_at && t.bracket_type !== 'adhoc')
    .map(withActivePlayerCount)
    .map(attachLeagueInfo);

  const archivedTournaments = rawList
    .filter((t) => Boolean(t.deleted_at) && t.bracket_type !== 'adhoc')
    .map(withActivePlayerCount)
    .map(attachLeagueInfo);

  return {
    profile: profile ?? null,
    tournaments,
    archivedTournaments,
  };
}

export async function findUserProfile(db: Db, userId: string) {
  const { data } = await db.from('profiles').select('*').eq('id', userId).maybeSingle();
  return data ?? null;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function resolvePlayerUserId(db: Db, playerId: string): Promise<string | null> {
  if (UUID_REGEX.test(playerId)) {
    const { data } = await db
      .from('players')
      .select('user_id')
      .eq('id', playerId)
      .maybeSingle();
    return data?.user_id ?? null;
  }

  // Not a UUID: resolve by nickname or full_name
  const decoded = decodeURIComponent(playerId).trim();
  if (!decoded) return null;

  const { data: prof } = await db
    .from('profiles')
    .select('id')
    .or(`nickname.ilike."${decoded}",full_name.ilike."${decoded}"`)
    .limit(1)
    .maybeSingle();

  if (prof?.id) return prof.id;

  const { data: pRow } = await db
    .from('players')
    .select('id, user_id')
    .ilike('nickname', decoded)
    .limit(1)
    .maybeSingle();

  return pRow?.user_id ?? pRow?.id ?? null;
}

export interface OrganizerActiveTournamentSummary {
  id: string;
  name: string;
  public_slug: string | null;
  status: string;
  boards_count: number;
}

export async function listOrganizerActiveTournaments(
  db: Db,
  organizerId: string
): Promise<OrganizerActiveTournamentSummary[]> {
  const { data } = await db
    .from('tournaments')
    .select('id, name, public_slug, status, boards_count')
    .eq('organizer_id', organizerId)
    .neq('bracket_type', 'adhoc')
    .is('deleted_at', null)
    .in('status', ['open', 'in_progress'])
    .order('created_at', { ascending: false });
  return (data ?? []) as OrganizerActiveTournamentSummary[];
}


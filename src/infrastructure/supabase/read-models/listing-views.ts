import type { PlayerRow, TournamentRow } from '@/types/rows';
import type { Db } from '../match-mappers';

export type TournamentWithPlayerCount = TournamentRow & {
  players: { count: number }[];
  venue_name?: string | null;
  venue_address?: string | null;
  venue_image_url?: string | null;
  venue_website?: string | null;
};
export type PublicHubTournament = TournamentWithPlayerCount;

export async function listJoinableTournaments(db: Db, limit = 50): Promise<PublicHubTournament[]> {
  const { data: tournaments } = await db
    .from('tournaments')
    .select('*, players(count)')
    .eq('is_private', false)
    .is('deleted_at', null)
    .in('status', ['open', 'in_progress', 'completed'])
    .order('created_at', { ascending: false })
    .limit(limit);

  if (!tournaments || tournaments.length === 0) {
    return [];
  }

  const organizerIds = Array.from(
    new Set(tournaments.map((t) => t.organizer_id).filter(Boolean))
  );

  const { data: profiles } = organizerIds.length > 0
    ? await db
        .from('profiles')
        .select('id, venue_name, full_name, nickname, address, venue_image_url, avatar_url, website')
        .in('id', organizerIds)
    : { data: [] };

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  return tournaments.map((t) => {
    const prof = profileMap.get(t.organizer_id);
    return {
      ...t,
      venue_name: prof?.venue_name || prof?.full_name || null,
      venue_address: prof?.address || null,
      venue_image_url: prof?.venue_image_url || prof?.avatar_url || null,
      venue_website: prof?.website || null,
    };
  }) as PublicHubTournament[];
}

export async function listRecentTournaments(db: Db, limit = 24): Promise<TournamentWithPlayerCount[]> {
  const { data } = await db
    .from('tournaments')
    .select('*, players(count)')
    .eq('is_private', false)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(limit);
  return (data ?? []) as TournamentWithPlayerCount[];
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
    .select('*, players(count)')
    .eq('organizer_id', organizerId)
    .order('created_at', { ascending: false });

  const rawList = allTournaments ?? [];
  const tournaments = rawList.filter((t) => !t.deleted_at);
  const archivedTournaments = rawList.filter((t) => Boolean(t.deleted_at));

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

export async function resolvePlayerUserId(db: Db, playerId: string): Promise<string | null> {
  const { data } = await db
    .from('players')
    .select('user_id')
    .eq('id', playerId)
    .maybeSingle();
  return data?.user_id ?? null;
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
    .is('deleted_at', null)
    .in('status', ['open', 'in_progress'])
    .order('created_at', { ascending: false });
  return (data ?? []) as OrganizerActiveTournamentSummary[];
}


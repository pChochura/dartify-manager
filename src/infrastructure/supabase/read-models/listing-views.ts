import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import type { Db } from '../match-mappers';

export type TournamentWithPlayerCount = TournamentRow & {
  players: { count: number }[];
  venue_name?: string | null;
};
export type PublicHubTournament = TournamentWithPlayerCount;
export type ActiveTournament = TournamentRow & { boards: BoardRow[]; matches: MatchRow[] };

export async function listJoinableTournaments(db: Db, limit = 50): Promise<PublicHubTournament[]> {
  const { data: tournaments } = await db
    .from('tournaments')
    .select('*, players(count)')
    .eq('is_private', false)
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
        .select('id, club, full_name, nickname')
        .in('id', organizerIds)
    : { data: [] };

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  return tournaments.map((t) => ({
    ...t,
    venue_name:
      profileMap.get(t.organizer_id)?.club ||
      profileMap.get(t.organizer_id)?.full_name ||
      null,
  })) as PublicHubTournament[];
}

export async function listRecentTournaments(db: Db, limit = 24): Promise<TournamentWithPlayerCount[]> {
  const { data } = await db
    .from('tournaments')
    .select('*, players(count)')
    .order('created_at', { ascending: false })
    .limit(limit);
  return (data ?? []) as TournamentWithPlayerCount[];
}

/** In-progress tournaments with their boards and matches, plus a player lookup for the scorer hub. */
export async function loadScorerHub(db: Db): Promise<{ tournaments: ActiveTournament[]; playerMap: Map<string, PlayerRow> }> {
  const { data: tournaments } = await db
    .from('tournaments')
    .select('*, boards(*), matches(*)')
    .eq('status', 'in_progress')
    .order('created_at', { ascending: false });

  const { data: players } = await db.from('players').select('*');
  return {
    tournaments: (tournaments ?? []) as ActiveTournament[],
    playerMap: new Map((players ?? []).map((p) => [p.id, p])),
  };
}

export async function findTournamentByPublicSlug(db: Db, slug: string): Promise<TournamentRow | null> {
  const { data } = await db.from('tournaments').select('*').eq('public_slug', slug).maybeSingle();
  return data ?? null;
}

export async function listPlayersOfTournament(db: Db, tournamentId: string): Promise<PlayerRow[]> {
  const { data } = await db
    .from('players')
    .select('*')
    .eq('tournament_id', tournamentId)
    .order('created_at', { ascending: true });
  return data ?? [];
}

export async function loadOrganizerDashboard(db: Db, organizerId: string) {
  const { data: profile } = await db.from('profiles').select('*').eq('id', organizerId).single();
  const { data: tournaments } = await db
    .from('tournaments')
    .select('*')
    .eq('organizer_id', organizerId)
    .order('created_at', { ascending: false });
  return { profile: profile ?? null, tournaments: tournaments ?? [] };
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


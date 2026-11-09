import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

type Db = SupabaseClient<Database>;

export interface OrganizerVenueProfile {
  id: string;
  venueName: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  address: string | null;
}

export async function loadOrganizerVenueProfile(
  supabase: Db,
  organizerId: string
): Promise<OrganizerVenueProfile | null> {
  const { data } = await supabase
    .from('profiles')
    .select('id, venue_name, full_name, avatar_url, address')
    .eq('id', organizerId)
    .maybeSingle();

  if (!data) return null;
  return {
    id: data.id,
    venueName: data.venue_name,
    fullName: data.full_name,
    avatarUrl: data.avatar_url,
    address: data.address,
  };
}

export interface PlayoffTournamentRef {
  id: string;
  publicSlug: string;
  name: string;
}

export async function loadPlayoffTournamentForSeason(
  supabase: Db,
  seasonId: string
): Promise<PlayoffTournamentRef | null> {
  const { data } = await supabase
    .from('tournaments')
    .select('id, public_slug, name')
    .eq('league_season_id', seasonId)
    .is('deleted_at', null)
    .ilike('name', '%playoff%')
    .maybeSingle();

  if (!data) return null;
  return {
    id: data.id,
    publicSlug: data.public_slug,
    name: data.name,
  };
}

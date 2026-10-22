'use server';

import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { STATION_VENUE_KEY } from '@/lib/browser/station-storage';

export async function bindStationVenueAction(venueId: string): Promise<{ success: boolean; error?: string }> {
  const clean = venueId.trim();
  if (!clean) {
    return { success: false, error: 'Invalid venue identifier.' };
  }

  try {
    cookies().set(STATION_VENUE_KEY, clean, {
      path: '/',
      maxAge: 60 * 60 * 24 * 365, // 1 year
      sameSite: 'lax',
      httpOnly: false, // Accessible by client station-storage for offline sync
    });
    return { success: true };
  } catch (err) {
    console.error('Failed to bind station venue cookie:', err);
    return { success: false, error: 'Failed to bind station venue.' };
  }
}

export async function unbindStationVenueAction(): Promise<{ success: boolean }> {
  try {
    cookies().set(STATION_VENUE_KEY, '', {
      path: '/',
      maxAge: 0,
      sameSite: 'lax',
    });
    return { success: true };
  } catch (err) {
    console.error('Failed to unbind station venue cookie:', err);
    return { success: false };
  }
}

export interface TournamentSlugLookupResult {
  found: boolean;
  tournamentId?: string;
  name?: string;
  publicSlug?: string;
  organizerId?: string;
  venueName?: string | null;
  status?: string;
}

export async function lookupTournamentBySlugAction(
  slugOrCode: string
): Promise<TournamentSlugLookupResult> {
  const clean = slugOrCode.trim().replace(/^\//, '');
  if (!clean) return { found: false };

  const supabase = createClient();

  // Try matching by public_slug first, then by id if UUID format
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean);

  const query = supabase
    .from('tournaments')
    .select('id, name, public_slug, organizer_id, status');

  const { data: tournament } = isUuid
    ? await query.eq('id', clean).maybeSingle()
    : await query.eq('public_slug', clean).maybeSingle();

  if (!tournament) {
    return { found: false };
  }

  let venueName: string | null = null;
  if (tournament.organizer_id) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('venue_name, full_name')
      .eq('id', tournament.organizer_id)
      .maybeSingle();
    venueName = profile?.venue_name || profile?.full_name || null;
  }

  return {
    found: true,
    tournamentId: tournament.id,
    name: tournament.name,
    publicSlug: tournament.public_slug,
    organizerId: tournament.organizer_id,
    venueName,
    status: tournament.status,
  };
}

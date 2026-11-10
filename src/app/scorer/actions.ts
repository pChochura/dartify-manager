'use server';

import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import {
  STATION_BOARD_KEY,
  STATION_STICKY_KEY,
  STATION_TOURNAMENT_KEY,
  STATION_VENUE_KEY,
} from '@/lib/browser/station-storage';
import { broadcastStationPairing } from '@/lib/supabase/realtime';
import { cleanStationPairingCode, isStationPairingCodeValid } from '@/domain/board/station';
import { createTournamentAuthToken } from '@/domain/tournament/password';
import { loadStationByBoardNumber } from '@/infrastructure/supabase/read-models/scorer-views';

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

export async function bindStationDeviceAction(params: {
  venueId?: string | null;
  boardNumber?: number | null;
  tournamentId?: string | null;
  authToken?: string | null;
  isSticky?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const cookieStore = cookies();
    const oneYear = 60 * 60 * 24 * 365;

    if (params.venueId) {
      cookieStore.set(STATION_VENUE_KEY, params.venueId.trim(), {
        path: '/',
        maxAge: oneYear,
        sameSite: 'lax',
        httpOnly: false,
      });
    }

    if (params.boardNumber) {
      cookieStore.set(STATION_BOARD_KEY, String(params.boardNumber), {
        path: '/',
        maxAge: oneYear,
        sameSite: 'lax',
        httpOnly: false,
      });
    }

    if (params.tournamentId) {
      cookieStore.set(STATION_TOURNAMENT_KEY, params.tournamentId.trim(), {
        path: '/',
        maxAge: oneYear,
        sameSite: 'lax',
        httpOnly: false,
      });

      if (params.authToken) {
        cookieStore.set(`dartify_tourn_auth_${params.tournamentId.trim()}`, params.authToken, {
          path: '/',
          maxAge: 60 * 60 * 24 * 7,
          sameSite: 'lax',
          httpOnly: true,
        });
      }
    }

    if (params.isSticky !== undefined) {
      cookieStore.set(STATION_STICKY_KEY, params.isSticky ? 'true' : 'false', {
        path: '/',
        maxAge: oneYear,
        sameSite: 'lax',
        httpOnly: false,
      });
    }

    return { success: true };
  } catch (err) {
    console.error('Failed to bind station device:', err);
    return { success: false, error: 'Failed to bind station device.' };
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

export async function unbindStationDeviceAction(): Promise<{ success: boolean }> {
  try {
    const cookieStore = cookies();
    const clearOpts = { path: '/', maxAge: 0, sameSite: 'lax' as const };
    cookieStore.set(STATION_VENUE_KEY, '', clearOpts);
    cookieStore.set(STATION_BOARD_KEY, '', clearOpts);
    cookieStore.set(STATION_TOURNAMENT_KEY, '', clearOpts);
    cookieStore.set(STATION_STICKY_KEY, '', clearOpts);
    return { success: true };
  } catch (err) {
    console.error('Failed to unbind station device cookies:', err);
    return { success: false };
  }
}

export async function pairStationAction(params: {
  pairingCode: string;
  tournamentId: string;
  boardNumber: number;
}): Promise<{ success: boolean; error?: string }> {
  const { pairingCode, tournamentId, boardNumber } = params;
  if (!isStationPairingCodeValid(pairingCode)) {
    return { success: false, error: 'Invalid pairing code format.' };
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required to pair station.' };
  }

  const { data: tournament } = await supabase
    .from('tournaments')
    .select('id, name, organizer_id, password, public_slug')
    .eq('id', tournamentId)
    .maybeSingle();

  if (!tournament) {
    return { success: false, error: 'Tournament not found.' };
  }

  if (tournament.organizer_id !== user.id) {
    return { success: false, error: 'Only the organizer can pair stations to this tournament.' };
  }

  const { data: board } = await supabase
    .from('boards')
    .select('id, board_number')
    .eq('tournament_id', tournamentId)
    .eq('board_number', boardNumber)
    .maybeSingle();

  const { data: profile } = await supabase
    .from('profiles')
    .select('venue_name, full_name')
    .eq('id', user.id)
    .maybeSingle();

  const venueName = profile?.venue_name || profile?.full_name || null;
  const authToken = createTournamentAuthToken(tournament.id, tournament.password);

  const cleanCode = cleanStationPairingCode(pairingCode);
  const broadcastOk = await broadcastStationPairing(cleanCode, {
    pairingCode: cleanCode,
    tournamentId: tournament.id,
    tournamentName: tournament.name,
    boardNumber,
    boardId: board?.id,
    authToken,
    organizerId: user.id,
    venueName,
    slug: tournament.public_slug,
  });

  if (!broadcastOk) {
    return { success: false, error: 'Failed to broadcast pairing signal. Please try again.' };
  }

  return { success: true };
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
    organizerId: tournament.organizer_id ?? undefined,
    venueName,
    status: tournament.status,
  };
}

export async function claimBoardStationAction(params: {
  boardId: string;
  tournamentId: string;
  deviceToken: string;
  deviceName?: string;
}): Promise<{ success: boolean; error?: string }> {
  const { boardId, tournamentId, deviceToken, deviceName } = params;
  const supabase = createClient();

  const { error } = await supabase
    .from('boards')
    .update({
      active_device_token: deviceToken,
      active_device_name: deviceName || null,
      device_assigned_at: new Date().toISOString(),
    })
    .eq('id', boardId)
    .eq('tournament_id', tournamentId);

  if (error) {
    console.error('Failed to claim board station:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

export async function switchBoardStationAction(params: {
  tournamentId: string;
  targetBoardNumber: number;
  deviceToken: string;
  deviceName?: string;
  authToken?: string;
}): Promise<{ success: boolean; targetBoardId?: string; error?: string }> {
  const { tournamentId, targetBoardNumber, deviceToken, deviceName, authToken } = params;
  const supabase = createClient();

  const { data: targetBoard, error: boardError } = await supabase
    .from('boards')
    .select('id, board_number')
    .eq('tournament_id', tournamentId)
    .eq('board_number', targetBoardNumber)
    .maybeSingle();

  if (boardError || !targetBoard) {
    return { success: false, error: 'Target board not found.' };
  }

  const { error: updateError } = await supabase
    .from('boards')
    .update({
      active_device_token: deviceToken,
      active_device_name: deviceName || null,
      device_assigned_at: new Date().toISOString(),
    })
    .eq('id', targetBoard.id);

  if (updateError) {
    return { success: false, error: updateError.message };
  }

  try {
    const oneYear = 60 * 60 * 24 * 365;
    cookies().set(STATION_BOARD_KEY, String(targetBoardNumber), {
      path: '/',
      maxAge: oneYear,
      sameSite: 'lax',
      httpOnly: false,
    });
    if (authToken) {
      cookies().set(`dartify_tourn_auth_${tournamentId}`, authToken, {
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
        sameSite: 'lax',
        httpOnly: true,
      });
    }
  } catch (err) {
    console.error('Failed to set station board cookie:', err);
  }

  return { success: true, targetBoardId: targetBoard.id };
}

export async function checkStationAssignmentAction(params: {
  boardNumber: number;
  organizerId?: string | null;
}): Promise<{ ready: boolean }> {
  try {
    const supabase = await createClient();
    const stationResult = await loadStationByBoardNumber(supabase, params.boardNumber, {
      venueId: params.organizerId || undefined,
    });
    const ready = Boolean(
      stationResult.tournament &&
      stationResult.boardView &&
      stationResult.boardView.status === 'ok'
    );
    return { ready };
  } catch (err) {
    console.error('Failed to check station assignment:', err);
    return { ready: false };
  }
}

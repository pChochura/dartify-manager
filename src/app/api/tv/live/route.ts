import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  findTournamentByIdOrSlug,
  loadActiveAds,
  loadTournamentLiveData,
} from '@/infrastructure/supabase/read-models/tournament-views';
import { isFeatureFlagEnabled } from '@/infrastructure/supabase/feature-flag-repository';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!id) {
    return NextResponse.json({ error: 'Missing tournament id or slug' }, { status: 400 });
  }

  try {
    const supabase = createClient();
    const tournament = await findTournamentByIdOrSlug(supabase, id);

    if (!tournament) {
      return NextResponse.json({ error: 'Tournament not found' }, { status: 404 });
    }

    const [{ players, boards, matches }, ads, isChromecastEnabled] = await Promise.all([
      loadTournamentLiveData(supabase, tournament),
      loadActiveAds(supabase, tournament.id),
      isFeatureFlagEnabled(supabase, 'chromecast_button'),
    ]);

    return NextResponse.json(
      {
        tournament,
        players,
        boards,
        matches,
        ads,
        isChromecastEnabled,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to load live data', details: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

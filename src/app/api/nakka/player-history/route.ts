import { NextRequest, NextResponse } from 'next/server';
import { loadNakkaPlayerHistory } from '@/infrastructure/integrations/nakka/player-history';

export const dynamic = 'force-dynamic';

/**
 * Fetches online Nakka match history cleanly outside Next.js Server Action queues
 * so initial profile/tab renders remain completely responsive.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!id || !id.trim()) {
    return NextResponse.json(
      { error: 'Nakka player ID is required.' },
      { status: 400 }
    );
  }

  try {
    const result = await loadNakkaPlayerHistory(id);
    if (!result.success) {
      return NextResponse.json(
        { error: result.error ?? 'Failed to load Nakka history.' },
        { status: result.status ?? 502 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        resolvedName: result.resolvedName,
        matches: result.matches ?? [],
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        },
      }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Failed to load Nakka history.',
      },
      { status: 500 }
    );
  }
}

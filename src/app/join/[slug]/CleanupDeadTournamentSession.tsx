'use client';

import { useEffect } from 'react';
import { removeActiveTournamentSession } from '@/hooks/useActiveTournamentSession';

export function CleanupDeadTournamentSession({ slug }: { slug: string }) {
  useEffect(() => {
    if (slug) {
      removeActiveTournamentSession(slug);
    }
  }, [slug]);

  return null;
}

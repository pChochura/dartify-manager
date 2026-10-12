'use client';

import { useEffect, useState } from 'react';
import { subscribeToPlayers } from '@/lib/supabase/realtime';

/** Registered-player count that follows realtime joins and removals. */
export function useLivePlayerCount(tournamentId: string, initialCount: number): number {
  const [count, setCount] = useState(initialCount);

  useEffect(() => setCount(initialCount), [initialCount]);

  useEffect(() => {
    // DELETE payloads without a tournament id are ignored, matching the previous behaviour
    return subscribeToPlayers(tournamentId, () => false, (event) => {
      if (event.type === 'INSERT') setCount((prev) => prev + 1);
      else if (event.type === 'DELETE') setCount((prev) => Math.max(0, prev - 1));
    });
  }, [tournamentId]);

  return count;
}

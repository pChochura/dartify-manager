import { createClient } from '@/lib/supabase/client';
import type { Database } from '@/types/database';

type MatchRow = Database['public']['Tables']['matches']['Row'];
type ThrowRow = Database['public']['Tables']['throws']['Row'];

export interface MatchRealtimeHandlers {
  onMatchUpdate: (match: MatchRow) => void;
  onThrowInserted: (newThrow: ThrowRow) => void;
  onThrowDeleted: (throwId: string) => void;
}

/** Subscribes to live match and throw changes; returns an unsubscribe function. */
export function subscribeToMatch(matchId: string, handlers: MatchRealtimeHandlers): () => void {
  const supabase = createClient();
  const channel = supabase
    .channel(`scorer_match_${matchId}_${Date.now()}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` },
      (payload) => {
        if (payload.eventType === 'UPDATE') handlers.onMatchUpdate(payload.new as MatchRow);
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'throws', filter: `match_id=eq.${matchId}` },
      (payload) => {
        if (payload.eventType === 'INSERT') handlers.onThrowInserted(payload.new as ThrowRow);
        else if (payload.eventType === 'DELETE') handlers.onThrowDeleted((payload.old as { id: string }).id);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

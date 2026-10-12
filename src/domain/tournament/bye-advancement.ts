import type { Database } from '@/types/database';

type MatchRow = Database['public']['Tables']['matches']['Row'];

export const TERMINAL_MATCH_STATUSES = new Set(['completed', 'walkover', 'bye', 'cancelled']);

/**
 * Fills bracket slots from resolved source matches and turns matches that can never
 * receive two players into byes (one player) or cancelled (none).
 * Returns only the matches that changed.
 */
export function planAutomaticByeAdvancement(rows: MatchRow[], now: string): MatchRow[] {
  const matches = new Map(rows.map((match) => [match.id, { ...match }]));
  const incoming = new Map<string, Array<{ slot: number; sourceId: string }>>();
  for (const match of rows) {
    if (match.next_match_id && match.next_match_slot) {
      const list = incoming.get(match.next_match_id) || [];
      list.push({ slot: match.next_match_slot, sourceId: match.id });
      incoming.set(match.next_match_id, list);
    }
    if (match.next_loser_match_id && match.next_loser_match_slot) {
      const list = incoming.get(match.next_loser_match_id) || [];
      list.push({ slot: match.next_loser_match_slot, sourceId: match.id });
      incoming.set(match.next_loser_match_id, list);
    }
  }

  const updates = new Map<string, MatchRow>();
  let changed = true;
  while (changed) {
    changed = false;

    for (const source of Array.from(matches.values())) {
      if (!TERMINAL_MATCH_STATUSES.has(source.status) || !source.winner_id) continue;
      const loserId =
        source.player1_id && source.player2_id
          ? source.winner_id === source.player1_id
            ? source.player2_id
            : source.player1_id
          : null;
      const destinations = [
        { id: source.next_match_id, slot: source.next_match_slot, playerId: source.winner_id },
        { id: source.next_loser_match_id, slot: source.next_loser_match_slot, playerId: loserId },
      ];
      for (const destination of destinations) {
        if (!destination.id || !destination.slot || !destination.playerId) continue;
        const target = matches.get(destination.id);
        if (!target) continue;
        const currentId = destination.slot === 1 ? target.player1_id : target.player2_id;
        if (currentId !== null) continue;
        if (destination.slot === 1) target.player1_id = destination.playerId;
        else target.player2_id = destination.playerId;
        target.current_turn_player_id = target.player1_id || target.player2_id;
        if (target.player1_id && target.player2_id && target.status === 'pending') {
          target.current_turn_player_id = target.player1_id;
        }
        target.updated_at = now;
        updates.set(target.id, target);
        changed = true;
      }
    }

    for (const match of Array.from(matches.values())) {
      if (match.status !== 'pending') continue;
      const playerCount = Number(Boolean(match.player1_id)) + Number(Boolean(match.player2_id));
      if (playerCount > 1) continue;
      const inputs = incoming.get(match.id) || [];
      const inputResolved = (slot: number) => {
        if ((slot === 1 ? match.player1_id : match.player2_id) !== null) return true;
        const sources = inputs.filter((input) => input.slot === slot);
        return (
          sources.length === 0 ||
          sources.every((input) => {
            const source = matches.get(input.sourceId);
            return Boolean(source && TERMINAL_MATCH_STATUSES.has(source.status));
          })
        );
      };
      if (!inputResolved(1) || !inputResolved(2)) continue;

      match.status = playerCount === 1 ? 'bye' : 'cancelled';
      match.winner_id = playerCount === 1 ? match.player1_id || match.player2_id : null;
      match.ended_at = now;
      match.updated_at = now;
      updates.set(match.id, match);
      changed = true;
    }
  }

  return Array.from(updates.values());
}

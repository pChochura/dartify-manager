const STATUS_PRIORITY: Record<string, number> = {
  in_progress: 3,
  open: 2,
  completed: 1,
  cancelled: 0,
};

/** Lists live and open tournaments first, then newest first within the same status. */
export function sortTournamentsForDisplay<T extends { status: string; created_at: string | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const scoreA = STATUS_PRIORITY[a.status] || 0;
    const scoreB = STATUS_PRIORITY[b.status] || 0;
    if (scoreA !== scoreB) return scoreB - scoreA;
    return new Date(b.created_at || '').getTime() - new Date(a.created_at || '').getTime();
  });
}

export type TournamentStatusFilter = 'active' | 'open' | 'in_progress' | 'completed' | 'all';
export type TournamentGameModeFilter = 'all' | '501' | '301' | 'cricket' | 'other';

export interface TournamentFilterCriteria {
  searchQuery?: string;
  status?: TournamentStatusFilter;
  gameMode?: TournamentGameModeFilter;
}

export function filterTournaments<T extends {
  name: string;
  public_slug?: string | null;
  venue_name?: string | null;
  status: string;
  game_mode?: string | null;
}>(items: T[], criteria: TournamentFilterCriteria): T[] {
  const query = criteria.searchQuery?.trim().toLowerCase();
  const status = criteria.status ?? 'all';
  const gameMode = criteria.gameMode ?? 'all';

  return items.filter((item) => {
    // Status filter
    if (status === 'active') {
      if (item.status !== 'open' && item.status !== 'in_progress') return false;
    } else if (status !== 'all') {
      if (item.status !== status) return false;
    }

    // Game mode filter
    if (gameMode !== 'all') {
      if (gameMode === 'other') {
        if (['501', '301', 'cricket'].includes(item.game_mode?.toLowerCase() ?? '')) return false;
      } else {
        if (item.game_mode?.toLowerCase() !== gameMode) return false;
      }
    }

    // Search query filter (matches name, venue_name, public_slug)
    if (query && query.length > 0) {
      const matchName = item.name.toLowerCase().includes(query);
      const matchVenue = item.venue_name?.toLowerCase().includes(query) ?? false;
      const matchSlug = item.public_slug?.toLowerCase().includes(query) ?? false;
      if (!matchName && !matchVenue && !matchSlug) return false;
    }

    return true;
  });
}

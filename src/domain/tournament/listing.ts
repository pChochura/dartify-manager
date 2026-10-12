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

export type ChangeEvent<T extends { id: string }> =
  | { type: 'INSERT'; row: T }
  | { type: 'UPDATE'; row: T }
  | { type: 'DELETE'; id: string };

/** Applies a realtime change to a list of rows keyed by id, without mutating it. */
export function applyChange<T extends { id: string }>(
  list: T[],
  event: ChangeEvent<T>,
  sortBy?: (a: T, b: T) => number
): T[] {
  switch (event.type) {
    case 'INSERT': {
      if (sortBy && list.some((item) => item.id === event.row.id)) return list;
      const next = [...list.filter((item) => item.id !== event.row.id), event.row];
      return sortBy ? next.sort(sortBy) : next;
    }
    case 'UPDATE': {
      if ((event.row as { deleted_at?: string | null }).deleted_at != null) {
        return list.filter((item) => item.id !== event.row.id);
      }
      const exists = list.some((item) => item.id === event.row.id);
      const next = exists
        ? list.map((item) => (item.id === event.row.id ? event.row : item))
        : [...list, event.row];
      return sortBy ? next.slice().sort(sortBy) : next;
    }
    case 'DELETE':
      return list.filter((item) => item.id !== event.id);
  }
}

interface AdLike {
  id: string;
  is_active: boolean | null;
  tournament_id: string | null;
}

const isAdVisible = (ad: AdLike, tournamentId: string) =>
  Boolean(ad.is_active) && (!ad.tournament_id || ad.tournament_id === tournamentId);

/** Ads are global or tournament-scoped; inactive or foreign ads never enter the list. */
export function applyAdChange<T extends AdLike>(list: T[], event: ChangeEvent<T>, tournamentId: string): T[] {
  if (event.type === 'DELETE') return applyChange(list, event);

  if (event.type === 'INSERT') {
    return isAdVisible(event.row, tournamentId) ? applyChange(list, event) : list;
  }

  return isAdVisible(event.row, tournamentId)
    ? applyChange(list, event)
    : list.filter((ad) => ad.id !== event.row.id);
}

const SETTLED_STATUSES = ['completed', 'walkover'];

/** True when an update moves a match from unsettled to settled. */
export function isMatchNewlySettled(previousStatus: string | undefined, nextStatus: string): boolean {
  return (
    previousStatus !== undefined &&
    !SETTLED_STATUSES.includes(previousStatus) &&
    SETTLED_STATUSES.includes(nextStatus)
  );
}

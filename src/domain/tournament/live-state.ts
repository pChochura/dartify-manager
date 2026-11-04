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

export interface MatchVersionable {
  id: string;
  status?: string | null;
  station_lease_epoch?: number | null;
  station_version?: number | null;
}

/**
 * Determines whether an incoming match update is newer than or equal to the current match state.
 * Returns true if the incoming update should be applied, or false if it is stale and should be discarded.
 */
export function isMatchUpdateAuthoritative<T extends MatchVersionable>(
  current: T | undefined,
  incoming: T
): boolean {
  if (!current) return true;

  // Administrative lifecycle overrides (walkover, reset to pending, cancellation) always take precedence
  const incomingStatus = incoming.status ?? undefined;
  const currentStatus = current.status ?? undefined;
  if (
    incomingStatus !== currentStatus &&
    (incomingStatus === 'pending' || incomingStatus === 'walkover' || incomingStatus === 'cancelled')
  ) {
    return true;
  }

  const currentEpoch = current.station_lease_epoch != null ? Number(current.station_lease_epoch) : 1;
  const incomingEpoch = incoming.station_lease_epoch != null ? Number(incoming.station_lease_epoch) : 1;

  if (incomingEpoch < currentEpoch) {
    return false;
  }
  if (incomingEpoch > currentEpoch) {
    return true;
  }

  const currentVersion = current.station_version != null ? Number(current.station_version) : 0;
  const incomingVersion = incoming.station_version != null ? Number(incoming.station_version) : 0;

  // Stale replication from cloud: in-memory state is already ahead via LAN WebRTC
  return incomingVersion >= currentVersion;
}

/**
 * Applies a realtime match change while discarding stale cloud replication events
 * that have a strictly lower station_version than the in-memory LAN state.
 */
export function applyMatchChange<T extends MatchVersionable>(
  list: T[],
  event: ChangeEvent<T>,
  sortBy?: (a: T, b: T) => number
): T[] {
  if (event.type === 'UPDATE') {
    const existing = list.find((item) => item.id === event.row.id);
    if (existing && !isMatchUpdateAuthoritative(existing, event.row)) {
      return list;
    }
  }
  return applyChange(list, event, sortBy);
}

/**
 * Reconciles a fresh list of matches (e.g. from background polling or HTTP fetch)
 * while preserving any in-memory match whose station_version is ahead of the database.
 */
export function reconcileMatchList<T extends MatchVersionable>(
  currentList: T[],
  freshList: T[]
): T[] {
  const currentMap = new Map(currentList.map((m) => [m.id, m]));
  return freshList.map((fresh) => {
    const existing = currentMap.get(fresh.id);
    if (existing && !isMatchUpdateAuthoritative(existing, fresh)) {
      return existing;
    }
    return fresh;
  });
}

export interface OfflineThrow {
  id: string;
  matchId: string;
  playerId: string;
  score: number;
  isDoubleCheckout: boolean;
  isManualBust?: boolean;
  timestamp: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const STORAGE_PREFIX = 'dartify_offline_queue_';

function getStorage(customStorage?: StorageLike): StorageLike | null {
  if (customStorage) return customStorage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function getStorageKey(matchId: string): string {
  return `${STORAGE_PREFIX}${matchId}`;
}

/**
 * Loads pending offline throws for a given match from storage.
 */
export function loadOfflineQueue(matchId: string, storage?: StorageLike): OfflineThrow[] {
  const store = getStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(getStorageKey(matchId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Persists the offline throws queue for a match to storage.
 */
export function saveOfflineQueue(matchId: string, queue: OfflineThrow[], storage?: StorageLike): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    if (queue.length === 0) {
      store.removeItem(getStorageKey(matchId));
    } else {
      store.setItem(getStorageKey(matchId), JSON.stringify(queue));
    }
  } catch {
    // Quota exceeded or storage unavailable
  }
}

/**
 * Appends a new throw to the offline queue and saves to storage.
 */
export function enqueueOfflineThrow(item: OfflineThrow, storage?: StorageLike): OfflineThrow[] {
  const current = loadOfflineQueue(item.matchId, storage);
  const updated = [...current, item];
  saveOfflineQueue(item.matchId, updated, storage);
  return updated;
}

/**
 * Removes a synced throw from the offline queue and updates storage.
 */
export function dequeueOfflineThrow(matchId: string, throwId: string, storage?: StorageLike): OfflineThrow[] {
  const current = loadOfflineQueue(matchId, storage);
  const updated = current.filter((t) => t.id !== throwId);
  saveOfflineQueue(matchId, updated, storage);
  return updated;
}

/**
 * Clears the offline queue for a match.
 */
export function clearOfflineQueue(matchId: string, storage?: StorageLike): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.removeItem(getStorageKey(matchId));
  } catch {
    // ignore
  }
}

import { beforeEach, describe, expect, it } from 'vitest';
import {
  loadOfflineQueue,
  saveOfflineQueue,
  enqueueOfflineThrow,
  dequeueOfflineThrow,
  clearOfflineQueue,
  type OfflineThrow,
  type StorageLike,
} from './offline-queue';

class MemoryStorage implements StorageLike {
  private store = new Map<string, string>();

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  clear(): void {
    this.store.clear();
  }
}

describe('offline-queue', () => {
  const matchId = 'm-test-123';
  let storage: MemoryStorage;

  const item1: OfflineThrow = {
    id: 't-1',
    matchId,
    playerId: 'p-1',
    score: 60,
    isDoubleCheckout: false,
    timestamp: 1000,
  };
  const item2: OfflineThrow = {
    id: 't-2',
    matchId,
    playerId: 'p-2',
    score: 100,
    isDoubleCheckout: false,
    timestamp: 2000,
  };

  beforeEach(() => {
    storage = new MemoryStorage();
  });

  it('loads empty array when storage is empty', () => {
    expect(loadOfflineQueue(matchId, storage)).toEqual([]);
  });

  it('saves and loads queue', () => {
    saveOfflineQueue(matchId, [item1], storage);
    expect(loadOfflineQueue(matchId, storage)).toEqual([item1]);
  });

  it('enqueues items in order', () => {
    enqueueOfflineThrow(item1, storage);
    const updated = enqueueOfflineThrow(item2, storage);
    expect(updated).toEqual([item1, item2]);
    expect(loadOfflineQueue(matchId, storage)).toEqual([item1, item2]);
  });

  it('dequeues synced throw by id', () => {
    enqueueOfflineThrow(item1, storage);
    enqueueOfflineThrow(item2, storage);
    const updated = dequeueOfflineThrow(matchId, 't-1', storage);
    expect(updated).toEqual([item2]);
    expect(loadOfflineQueue(matchId, storage)).toEqual([item2]);
  });

  it('clears queue when requested', () => {
    enqueueOfflineThrow(item1, storage);
    clearOfflineQueue(matchId, storage);
    expect(loadOfflineQueue(matchId, storage)).toEqual([]);
  });

  it('returns empty array when storage unavailable (e.g. SSR)', () => {
    expect(loadOfflineQueue(matchId)).toEqual([]);
  });
});

import type { MatchSessionState } from '@/domain/match/session-engine';

const DB_NAME = 'dartify_scorer_db';
const DB_VERSION = 1;
const STORE_NAME = 'match_sessions';
const LOCAL_STORAGE_PREFIX = 'dartify_match_session_';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  keys?(): string[];
}

export interface StorageAdapter {
  save(session: MatchSessionState): Promise<void>;
  load(matchId: string): Promise<MatchSessionState | null>;
  delete(matchId: string): Promise<void>;
  clear(): Promise<void>;
}

function getLocalStorageKey(matchId: string): string {
  return `${LOCAL_STORAGE_PREFIX}${matchId}`;
}

export class MemoryStorage implements StorageLike {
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
  keys(): string[] {
    return Array.from(this.store.keys());
  }
  clear(): void {
    this.store.clear();
  }
}

export class LocalStorageFallbackAdapter implements StorageAdapter {
  private customStorage?: StorageLike;
  private static memoryFallback = new MemoryStorage();

  constructor(customStorage?: StorageLike) {
    this.customStorage = customStorage;
  }

  private getStorage(): StorageLike {
    if (this.customStorage) return this.customStorage;
    if (typeof window !== 'undefined' && window.localStorage && typeof window.localStorage.getItem === 'function') {
      return {
        getItem: (k) => window.localStorage.getItem(k),
        setItem: (k, v) => window.localStorage.setItem(k, v),
        removeItem: (k) => window.localStorage.removeItem(k),
        keys: () => {
          const keys: string[] = [];
          for (let i = 0; i < window.localStorage.length; i++) {
            const key = window.localStorage.key(i);
            if (key) keys.push(key);
          }
          return keys;
        },
      };
    }
    return LocalStorageFallbackAdapter.memoryFallback;
  }

  async save(session: MatchSessionState): Promise<void> {
    const storage = this.getStorage();
    try {
      storage.setItem(getLocalStorageKey(session.matchId), JSON.stringify(session));
    } catch {
      // Ignore quota exceeded or storage blocked
    }
  }

  async load(matchId: string): Promise<MatchSessionState | null> {
    const storage = this.getStorage();
    try {
      const raw = storage.getItem(getLocalStorageKey(matchId));
      if (!raw) return null;
      return JSON.parse(raw) as MatchSessionState;
    } catch {
      return null;
    }
  }

  async delete(matchId: string): Promise<void> {
    const storage = this.getStorage();
    try {
      storage.removeItem(getLocalStorageKey(matchId));
    } catch {
      // Ignore
    }
  }

  async clear(): Promise<void> {
    const storage = this.getStorage();
    try {
      const keys = storage.keys ? storage.keys() : [];
      for (const key of keys) {
        if (key.startsWith(LOCAL_STORAGE_PREFIX)) {
          storage.removeItem(key);
        }
      }
    } catch {
      // Ignore
    }
  }
}

export class IndexedDBStorageAdapter implements StorageAdapter {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private fallback: LocalStorageFallbackAdapter;

  constructor(customStorage?: StorageLike) {
    this.fallback = new LocalStorageFallbackAdapter(customStorage);
  }

  private isIndexedDBAvailable(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof window.indexedDB !== 'undefined' &&
      window.indexedDB !== null
    );
  }

  private getDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      try {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
          const db = (event.target as IDBOpenDBRequest).result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'matchId' });
            store.createIndex('tournamentId', 'tournamentId', { unique: false });
            store.createIndex('lastModifiedAt', 'lastModifiedAt', { unique: false });
          }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
      } catch (err) {
        reject(err);
      }
    });

    return this.dbPromise;
  }

  async save(session: MatchSessionState): Promise<void> {
    // Also save to fallback for dual resilience
    await this.fallback.save(session);

    if (!this.isIndexedDBAvailable()) return;

    try {
      const db = await this.getDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(session);

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Fallback already saved
    }
  }

  async load(matchId: string): Promise<MatchSessionState | null> {
    if (this.isIndexedDBAvailable()) {
      try {
        const db = await this.getDB();
        const record = await new Promise<MatchSessionState | null>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.get(matchId);

          req.onsuccess = () => resolve((req.result as MatchSessionState) || null);
          req.onerror = () => reject(req.error);
        });

        if (record) return record;
      } catch {
        // Fall back below
      }
    }

    return this.fallback.load(matchId);
  }

  async delete(matchId: string): Promise<void> {
    await this.fallback.delete(matchId);

    if (!this.isIndexedDBAvailable()) return;

    try {
      const db = await this.getDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(matchId);

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      // Ignore
    }
  }

  async clear(): Promise<void> {
    await this.fallback.clear();

    if (!this.isIndexedDBAvailable()) return;

    try {
      const db = await this.getDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.clear();

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      // Ignore
    }
  }
}

export const defaultMatchSessionStorage: StorageAdapter = new IndexedDBStorageAdapter();

export async function saveMatchSession(session: MatchSessionState): Promise<void> {
  return defaultMatchSessionStorage.save(session);
}

export async function loadMatchSession(matchId: string): Promise<MatchSessionState | null> {
  return defaultMatchSessionStorage.load(matchId);
}

/**
 * Synchronously retrieves a cached match session from localStorage if available.
 * Enables 0ms synchronous rehydration during component initialization to eliminate refresh flicker.
 */
export function loadMatchSessionSync(matchId: string): MatchSessionState | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(getLocalStorageKey(matchId));
    if (!raw) return null;
    return JSON.parse(raw) as MatchSessionState;
  } catch {
    return null;
  }
}

export async function deleteMatchSession(matchId: string): Promise<void> {
  return defaultMatchSessionStorage.delete(matchId);
}

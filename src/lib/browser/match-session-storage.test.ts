import { beforeEach, describe, expect, it } from 'vitest';
import {
  LocalStorageFallbackAdapter,
  IndexedDBStorageAdapter,
  MemoryStorage,
  loadMatchSessionSync,
} from './match-session-storage';
import { createInitialMatchSession } from '@/domain/match/session-engine';

describe('match-session-storage', () => {
  const session = createInitialMatchSession({
    matchId: 'match-storage-test-1',
    tournamentId: 'tourn-1',
    boardId: 'board-1',
    stationSessionId: 'session-xyz',
    player1Id: 'p1',
    player2Id: 'p2',
    gameMode: '501',
    legsToWin: 3,
  });

  describe('LocalStorageFallbackAdapter with MemoryStorage', () => {
    let memory: MemoryStorage;
    let adapter: LocalStorageFallbackAdapter;

    beforeEach(async () => {
      memory = new MemoryStorage();
      adapter = new LocalStorageFallbackAdapter(memory);
      await adapter.clear();
    });

    it('saves and loads a match session', async () => {
      await adapter.save(session);
      const loaded = await adapter.load(session.matchId);

      expect(loaded).toBeDefined();
      expect(loaded?.matchId).toBe(session.matchId);
      expect(loaded?.player1Score).toBe(501);
      expect(loaded?.stationSessionId).toBe(session.stationSessionId);
    });

    it('deletes a match session', async () => {
      await adapter.save(session);
      await adapter.delete(session.matchId);
      const loaded = await adapter.load(session.matchId);
      expect(loaded).toBeNull();
    });

    it('returns null when session is not found', async () => {
      const loaded = await adapter.load('non-existent');
      expect(loaded).toBeNull();
    });

    it('clears all match sessions without clearing unrelated keys', async () => {
      memory.setItem('other_key', 'keep_me');
      await adapter.save(session);
      await adapter.clear();

      expect(await adapter.load(session.matchId)).toBeNull();
      expect(memory.getItem('other_key')).toBe('keep_me');
    });
  });

  describe('loadMatchSessionSync', () => {
    it('synchronously loads saved session from window.localStorage', () => {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(`dartify_match_session_${session.matchId}`, JSON.stringify(session));
        const syncLoaded = loadMatchSessionSync(session.matchId);
        expect(syncLoaded).toBeDefined();
        expect(syncLoaded?.matchId).toBe(session.matchId);
        window.localStorage.removeItem(`dartify_match_session_${session.matchId}`);
      }
    });

    it('returns null if key does not exist', () => {
      expect(loadMatchSessionSync('non-existent-match-id')).toBeNull();
    });
  });

  describe('IndexedDBStorageAdapter fallback resilience', () => {
    it('gracefully falls back to custom/memory storage when IndexedDB is not instantiated', async () => {
      const memory = new MemoryStorage();
      const adapter = new IndexedDBStorageAdapter(memory);

      await adapter.save(session);
      const loaded = await adapter.load(session.matchId);

      expect(loaded).toBeDefined();
      expect(loaded?.matchId).toBe(session.matchId);
      await adapter.delete(session.matchId);
      expect(await adapter.load(session.matchId)).toBeNull();
    });
  });
});

import { describe, expect, it } from 'vitest';
import type { ExtendedMatchRecord } from '@/domain/player/extended-stats';
import {
  NAKKA_CACHE_TTL_MS,
  readCachedNakkaHistory,
  writeCachedNakkaHistory,
} from './useNakkaPlayerHistory';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    key(idx: number) {
      return Array.from(data.keys())[idx] ?? null;
    },
    getItem(key: string) {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
    removeItem(key: string) {
      data.delete(key);
    },
  };
}

const sampleMatch: ExtendedMatchRecord = {
  id: 'n-1',
  origin: 'nakka',
  sourceType: 'online',
  tournamentId: null,
  tournamentName: 'n01 Online',
  tournamentSlug: null,
  gameMode: '501',
  startingScore: 501,
  teamFormat: 'singles',
  createdAt: '2026-11-10T12:00:00Z',
  timestamp: 1762776000000,
  isWinner: true,
  isDraw: false,
  playerScore: 2,
  opponentScore: 0,
  opponentName: 'Opponent',
  opponentId: null,
  opponentUserId: null,
  opponentAvatarUrl: null,
  totalScore: 1002,
  totalDarts: 60,
  threeDartAvg: 50.1,
  opponentThreeDartAvg: 45.0,
  f9Score: 360,
  f9Darts: 18,
  firstNineAvg: 60.0,
  highestCheckout: 80,
  scoreBands: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
  count100Plus: 1,
  count140Plus: 0,
  count180: 0,
  doublesHit: 2,
  doublesAttempts: 5,
  doublePercentage: 40,
  legs: [],
};

describe('useNakkaPlayerHistory cache helpers', () => {
  it('writes and reads fresh cached matches within TTL', () => {
    const store = createMemoryStorage();
    const now = 1_762_800_000_000;

    writeCachedNakkaHistory('player-abc', [sampleMatch], now, store);

    const fresh = readCachedNakkaHistory('player-abc', now + 60_000, store);
    expect(fresh).not.toBeNull();
    expect(fresh?.isFresh).toBe(true);
    expect(fresh?.matches).toHaveLength(1);
    expect(fresh?.matches[0].id).toBe('n-1');
  });

  it('marks older cache entries as stale while still returning matches for immediate display', () => {
    const store = createMemoryStorage();
    const now = 1_762_800_000_000;

    writeCachedNakkaHistory('player-abc', [sampleMatch], now, store);

    const stale = readCachedNakkaHistory(
      'player-abc',
      now + NAKKA_CACHE_TTL_MS + 1000,
      store
    );
    expect(stale).not.toBeNull();
    expect(stale?.isFresh).toBe(false);
    expect(stale?.matches).toHaveLength(1);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchSessionState } from '@/domain/match/session-engine';
import type { AdHocMatchConfig } from '@/domain/match/adhoc-types';
import {
  saveAdHocMatch,
  loadAdHocMatch,
  deleteAdHocMatch,
  listRecentAdHocMatches,
  loadCompletedAdHocMatchesForProfile,
} from './adhoc-match-storage';

class MockStorage {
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

describe('adhoc-match-storage', () => {
  let mockStorage: MockStorage;

  const mockConfig: AdHocMatchConfig = {
    id: 'adhoc_test_1',
    gameMode: '501',
    legsToWin: 2,
    startingScore: 501,
    opponentType: 'bot',
    player1: { id: 'p1', name: 'Alice', isBot: false },
    player2: { id: 'bot:3', name: 'DartBot (Pub League)', isBot: true, botLevel: 3 },
    starterPlayerId: 'p1',
    createdAt: new Date().toISOString(),
  };

  const mockSession: MatchSessionState = {
    matchId: 'adhoc_test_1',
    tournamentId: 'adhoc',
    boardId: null,
    stationSessionId: 'sess_1',
    stationVersion: 0,
    leaseEpoch: 1,
    status: 'in_progress',
    winnerId: null,
    currentLeg: 1,
    currentTurnPlayerId: 'p1',
    currentThrowerSlot: 1,
    player1Id: 'p1',
    player2Id: 'bot:3',
    player1Score: 501,
    player2Score: 501,
    player1LegsWon: 0,
    player2LegsWon: 0,
    starterPlayerId: 'p1',
    legsToWin: 2,
    startingScore: 501,
    gameMode: '501',
    maxTurnsPerLeg: null,
    teamFormat: 'singles',
    doublesRotationMode: 'leg_reset',
    throws: [],
    lastModifiedAt: new Date().toISOString(),
  };

  beforeEach(() => {
    mockStorage = new MockStorage();
    vi.stubGlobal('localStorage', mockStorage);
    vi.stubGlobal('window', { localStorage: mockStorage });
  });

  it('saves and loads an adhoc match session', () => {
    saveAdHocMatch(mockSession, mockConfig);
    const loaded = loadAdHocMatch('adhoc_test_1');
    expect(loaded).not.toBeNull();
    expect(loaded?.config.id).toBe('adhoc_test_1');
    expect(loaded?.session.player1Score).toBe(501);
  });

  it('lists recents and deletes from recents', () => {
    saveAdHocMatch(mockSession, mockConfig);
    const recents = listRecentAdHocMatches();
    expect(recents).toHaveLength(1);
    expect(recents[0].id).toBe('adhoc_test_1');

    deleteAdHocMatch('adhoc_test_1');
    expect(loadAdHocMatch('adhoc_test_1')).toBeNull();
    expect(listRecentAdHocMatches()).toHaveLength(0);
  });

  it('converts completed adhoc match to PlayerMatchRecord and calculates stats', () => {
    const completedSession: MatchSessionState = {
      ...mockSession,
      status: 'completed',
      winnerId: 'p1',
      player1LegsWon: 2,
      player2LegsWon: 0,
      throws: [
        {
          id: 'th_1',
          matchId: 'adhoc_test_1',
          playerId: 'p1',
          legNumber: 1,
          roundNumber: 1,
          scoreBefore: 501,
          pointsScored: 180,
          scoreAfter: 321,
          isBust: false,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'th_2',
          matchId: 'adhoc_test_1',
          playerId: 'p1',
          legNumber: 1,
          roundNumber: 2,
          scoreBefore: 321,
          pointsScored: 100,
          scoreAfter: 221,
          isBust: false,
          createdAt: new Date().toISOString(),
        },
      ],
    };

    saveAdHocMatch(completedSession, {
      ...mockConfig,
      player1: {
        ...mockConfig.player1,
        registeredUserId: 'user-123',
      },
    });

    const records = loadCompletedAdHocMatchesForProfile('user-123', 'Alice', true);
    expect(records).toHaveLength(1);
    const rec = records[0];
    expect(rec.id).toBe('adhoc_test_1');
    expect(rec.isWinner).toBe(true);
    expect(rec.playerScore).toBe(2);
    expect(rec.opponentScore).toBe(0);
    expect(rec.opponentName).toBe('DartBot (Pub League)');
    expect(rec.count180).toBe(1);
    expect(rec.count100Plus).toBe(1);
    expect(rec.threeDartAvg).toBe(140);
  });

  it('ignores in_progress matches for profile history', () => {
    saveAdHocMatch(mockSession, mockConfig);
    const records = loadCompletedAdHocMatchesForProfile('p1', 'Alice', true);
    expect(records).toHaveLength(0);
  });
});

import type { MatchSessionState } from '@/domain/match/session-engine';
import type { AdHocMatchConfig } from '@/domain/match/adhoc-types';
import { calculateTurnStats, type PlayerMatchRecord } from '@/domain/player/stats';

const ADHOC_STORAGE_PREFIX = 'dartify_adhoc_session_';
const ADHOC_RECENTS_KEY = 'dartify_adhoc_recent_matches';

export interface StoredAdHocMatch {
  config: AdHocMatchConfig;
  session: MatchSessionState;
  updatedAt: string;
}

export interface AdHocMatchSummary {
  id: string;
  config: AdHocMatchConfig;
  isCompleted: boolean;
  winnerId: string | null;
  updatedAt: string;
}

function getSessionKey(id: string): string {
  return `${ADHOC_STORAGE_PREFIX}${id}`;
}

function getStorage(): Storage | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  if (typeof localStorage !== 'undefined') {
    return localStorage;
  }
  return null;
}

export function saveAdHocMatch(session: MatchSessionState, config: AdHocMatchConfig): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    const data: StoredAdHocMatch = {
      config,
      session,
      updatedAt: new Date().toISOString(),
    };
    storage.setItem(getSessionKey(config.id), JSON.stringify(data));

    // Update recents index
    updateRecentAdHocIndex({
      id: config.id,
      config,
      isCompleted: session.status === 'completed' || session.status === 'walkover',
      winnerId: session.winnerId,
      updatedAt: data.updatedAt,
    });
  } catch (err) {
    console.error('Failed to save ad-hoc match session to localStorage', err);
  }
}

export function loadAdHocMatch(matchId: string): StoredAdHocMatch | null {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(getSessionKey(matchId));
    if (!raw) return null;
    return JSON.parse(raw) as StoredAdHocMatch;
  } catch (err) {
    console.error('Failed to load ad-hoc match session from localStorage', err);
    return null;
  }
}

export function deleteAdHocMatch(matchId: string): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.removeItem(getSessionKey(matchId));
    const recents = listRecentAdHocMatches().filter((m) => m.id !== matchId);
    storage.setItem(ADHOC_RECENTS_KEY, JSON.stringify(recents));
  } catch (err) {
    console.error('Failed to delete ad-hoc match session from localStorage', err);
  }
}

export function listRecentAdHocMatches(): AdHocMatchSummary[] {
  const storage = getStorage();
  if (!storage) return [];

  try {
    const raw = storage.getItem(ADHOC_RECENTS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as AdHocMatchSummary[];
  } catch (err) {
    console.error('Failed to list recent ad-hoc matches', err);
    return [];
  }
}

function updateRecentAdHocIndex(summary: AdHocMatchSummary): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    const current = listRecentAdHocMatches().filter((m) => m.id !== summary.id);
    const updated = [summary, ...current].slice(0, 50); // Keep last 50
    storage.setItem(ADHOC_RECENTS_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error('Failed to update recent ad-hoc matches index', err);
  }
}

export function loadAllAdHocMatches(): StoredAdHocMatch[] {
  const storage = getStorage();
  if (!storage) return [];

  const results: StoredAdHocMatch[] = [];
  const seenIds = new Set<string>();

  try {
    // First, scan recent index for quick ordered access
    const recents = listRecentAdHocMatches();
    for (const item of recents) {
      const match = loadAdHocMatch(item.id);
      if (match && !seenIds.has(match.config.id)) {
        seenIds.add(match.config.id);
        results.push(match);
      }
    }

    // Then, sweep any remaining adhoc keys in localStorage
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && key.startsWith(ADHOC_STORAGE_PREFIX)) {
        const id = key.replace(ADHOC_STORAGE_PREFIX, '');
        if (!seenIds.has(id)) {
          const match = loadAdHocMatch(id);
          if (match) {
            seenIds.add(id);
            results.push(match);
          }
        }
      }
    }
  } catch (err) {
    console.error('Failed to load all ad-hoc matches from localStorage', err);
  }

  return results;
}

export function convertAdHocMatchToPlayerRecord(
  match: StoredAdHocMatch,
  profileId: string,
  profileName?: string | null,
  isOwner?: boolean
): PlayerMatchRecord | null {
  const { session, config } = match;
  if (!session || !config) return null;
  if (session.status !== 'completed' && session.status !== 'walkover') return null;

  const p1UserId = config.player1.registeredUserId;
  const p2UserId = config.player2.registeredUserId;

  let isP1: boolean | null = null;

  if (p1UserId === profileId || config.player1.id === profileId) {
    isP1 = true;
  } else if (p2UserId === profileId || config.player2.id === profileId) {
    isP1 = false;
  } else if (isOwner) {
    const cleanProfile = profileName?.trim().toLowerCase();
    const cleanP1 = config.player1.name.trim().toLowerCase();
    const cleanP2 = config.player2.name.trim().toLowerCase();

    if (cleanProfile && cleanP1 === cleanProfile) {
      isP1 = true;
    } else if (cleanProfile && cleanP2 === cleanProfile) {
      isP1 = false;
    } else if (!p1UserId && !p2UserId) {
      // Default to Player 1 for local hot-seat matches on this device
      isP1 = true;
    }
  }

  if (isP1 === null) return null;

  const myPlayerId = isP1 ? session.player1Id : session.player2Id;
  const opponent = isP1 ? config.player2 : config.player1;

  const playerThrows = (session.throws || []).filter((th) => th.playerId === myPlayerId);

  const turnStats = calculateTurnStats(
    playerThrows.map((th) => ({
      pointsScored: th.pointsScored,
      isBust: !!th.isBust,
      scoreBefore: th.scoreBefore,
      scoreAfter: th.scoreAfter,
    }))
  );

  const isWinner = session.winnerId === myPlayerId;
  const playerScore = isP1 ? session.player1LegsWon : session.player2LegsWon;
  const opponentScore = isP1 ? session.player2LegsWon : session.player1LegsWon;

  return {
    id: config.id,
    tournamentId: 'adhoc',
    tournamentName: 'Ad-Hoc',
    tournamentSlug: null,
    tournamentStatus: 'completed',
    createdAt: config.createdAt || session.lastModifiedAt,
    isWinner,
    playerScore,
    opponentScore,
    opponentName: opponent.name,
    opponentId: opponent.id,
    opponentUserId: opponent.registeredUserId || null,
    opponentAvatarUrl: null,
    throwsCount: playerThrows.length,
    threeDartAvg: turnStats.threeDartAvg,
    highestCheckout: turnStats.highestCheckout,
    count100Plus: turnStats.count100Plus,
    count140Plus: turnStats.count140Plus,
    count180: turnStats.count180,
    doublesHit: turnStats.doublesHit,
    doublesAttempts: turnStats.doublesAttempts,
    doublePercentage: turnStats.doublePercentage,
  };
}

export function loadCompletedAdHocMatchesForProfile(
  profileId: string,
  profileName?: string | null,
  isOwner?: boolean
): PlayerMatchRecord[] {
  const all = loadAllAdHocMatches();
  const records: PlayerMatchRecord[] = [];

  for (const match of all) {
    const record = convertAdHocMatchToPlayerRecord(match, profileId, profileName, isOwner);
    if (record) {
      records.push(record);
    }
  }

  return records.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

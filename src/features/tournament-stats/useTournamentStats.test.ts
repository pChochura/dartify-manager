import { describe, it, expect } from 'vitest';
import { filterAndSortTournamentStats } from './useTournamentStats';
import type { PlayerTournamentStats } from '@/domain/tournament/tournament-stats';
import { playerRow } from '@/domain/tournament/test-fixtures';

function createMockPlayerStats(
  id: string,
  nickname: string,
  overrides: Partial<PlayerTournamentStats> = {}
): PlayerTournamentStats {
  return {
    player: playerRow(id, { nickname }),
    rank: 1,
    matchesPlayed: 3,
    matchesWon: 2,
    matchesLost: 1,
    winRate: 66.7,
    legsWon: 7,
    legsLost: 4,
    legDiff: 3,
    average: 65.4,
    highestAverage: 72.1,
    doublesHit: 7,
    doublesAttempts: 20,
    doublePercentage: 35.0,
    highThrows: [140, 100],
    tons: 1,
    highTons: 1,
    ton71s: 0,
    maxes: 0,
    highestCheckout: 80,
    bestLegDarts: 18,
    firstNineAvg: 70.0,
    ...overrides,
  };
}

describe('filterAndSortTournamentStats', () => {
  const alice = createMockPlayerStats('p1', 'Alice', {
    rank: 1,
    matchesWon: 4,
    legDiff: 6,
    average: 78.5,
    firstNineAvg: 85.0,
    highestCheckout: 120,
    doublePercentage: 45.0,
    bestLegDarts: 14,
    maxes: 2,
    ton71s: 1,
  });

  const bob = createMockPlayerStats('p2', 'Bob', {
    rank: 2,
    matchesWon: 3,
    legDiff: 3,
    average: 71.2,
    firstNineAvg: 74.5,
    highestCheckout: 160,
    doublePercentage: 38.0,
    bestLegDarts: 18,
    maxes: 1,
    ton71s: 2,
  });

  const charlie = createMockPlayerStats('p3', 'Charlie', {
    rank: 3,
    matchesWon: 2,
    legDiff: -1,
    average: 60.0,
    firstNineAvg: 55.0,
    highestCheckout: 40,
    doublePercentage: 25.0,
    bestLegDarts: null,
    maxes: 0,
    ton71s: 0,
  });

  const list = [bob, charlie, alice];

  it('filters by search query case-insensitively', () => {
    const filtered = filterAndSortTournamentStats(list, 'ali', 'rank', 'asc');
    expect(filtered).toHaveLength(1);
    expect(filtered[0].player.nickname).toBe('Alice');
  });

  it('sorts by rank ascending and descending', () => {
    const asc = filterAndSortTournamentStats(list, '', 'rank', 'asc');
    expect(asc.map((s) => s.player.nickname)).toEqual(['Alice', 'Bob', 'Charlie']);

    const desc = filterAndSortTournamentStats(list, '', 'rank', 'desc');
    expect(desc.map((s) => s.player.nickname)).toEqual(['Charlie', 'Bob', 'Alice']);
  });

  it('sorts by 3-dart average descending', () => {
    const desc = filterAndSortTournamentStats(list, '', 'average', 'desc');
    expect(desc.map((s) => s.player.nickname)).toEqual(['Alice', 'Bob', 'Charlie']);
  });

  it('sorts by first-9 average descending', () => {
    const desc = filterAndSortTournamentStats(list, '', 'firstNineAvg', 'desc');
    expect(desc.map((s) => s.player.nickname)).toEqual(['Alice', 'Bob', 'Charlie']);
  });

  it('sorts by highest checkout descending', () => {
    const desc = filterAndSortTournamentStats(list, '', 'highestCheckout', 'desc');
    expect(desc.map((s) => s.player.nickname)).toEqual(['Bob', 'Alice', 'Charlie']);
  });

  it('sorts by double percentage descending', () => {
    const desc = filterAndSortTournamentStats(list, '', 'doublePercentage', 'desc');
    expect(desc.map((s) => s.player.nickname)).toEqual(['Alice', 'Bob', 'Charlie']);
  });

  it('sorts by bestLegDarts ascending with nulls at bottom', () => {
    const asc = filterAndSortTournamentStats(list, '', 'bestLegDarts', 'asc');
    expect(asc.map((s) => s.player.nickname)).toEqual(['Alice', 'Bob', 'Charlie']);
  });

  it('sorts by highThrows taking maxes (180s) and ton71s into account', () => {
    const desc = filterAndSortTournamentStats(list, '', 'highThrows', 'desc');
    expect(desc.map((s) => s.player.nickname)).toEqual(['Alice', 'Bob', 'Charlie']);
  });

  it('sorts by player name alphabetically', () => {
    const asc = filterAndSortTournamentStats(list, '', 'player', 'asc');
    expect(asc.map((s) => s.player.nickname)).toEqual(['Alice', 'Bob', 'Charlie']);
  });
});

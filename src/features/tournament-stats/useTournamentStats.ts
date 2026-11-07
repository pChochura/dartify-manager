import { useState, useMemo } from 'react';
import type { PlayerTournamentStats } from '@/domain/tournament/tournament-stats';

export type StatsSortField = 'rank' | 'wins' | 'legDiff' | 'average' | 'doublePercentage';
export type SortDirection = 'asc' | 'desc';

export function useTournamentStats(allStats: PlayerTournamentStats[]) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<StatsSortField>('rank');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const handleToggleSort = (field: StatsSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      // For performance metrics (wins, legDiff, average, doublePercentage), default to descending (highest first)
      setSortDirection(field === 'rank' ? 'asc' : 'desc');
    }
  };

  const filteredAndSortedStats = useMemo(() => {
    let result = allStats;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((st) => {
        const nickname = (st.player.nickname || '').toLowerCase();
        const teamName = (st.player.team_name || '').toLowerCase();
        const partner = (st.player.team_player2_name || '').toLowerCase();
        return nickname.includes(q) || teamName.includes(q) || partner.includes(q);
      });
    }

    return [...result].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'rank':
          comparison = a.rank - b.rank;
          break;
        case 'wins':
          comparison = a.matchesWon - b.matchesWon;
          if (comparison === 0) comparison = a.legDiff - b.legDiff;
          break;
        case 'legDiff':
          comparison = a.legDiff - b.legDiff;
          break;
        case 'average': {
          const avgA = a.average ?? 0;
          const avgB = b.average ?? 0;
          comparison = avgA - avgB;
          break;
        }
        case 'doublePercentage': {
          const dPctA = a.doublePercentage ?? -1;
          const dPctB = b.doublePercentage ?? -1;
          comparison = dPctA - dPctB;
          break;
        }
      }

      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [allStats, searchQuery, sortField, sortDirection]);

  // Overall tournament highlights
  const summaryMetrics = useMemo(() => {
    const leader = allStats.find((s) => s.rank === 1) || null;

    let bestAvgPlayer: PlayerTournamentStats | null = null;
    let highestAvg = 0;

    let bestDoublesPlayer: PlayerTournamentStats | null = null;
    let highestDoublePct = 0;

    let total180s = 0;
    let totalCompletedMatches = 0;

    for (const s of allStats) {
      if (s.average && s.average > highestAvg) {
        highestAvg = s.average;
        bestAvgPlayer = s;
      }
      if (
        s.doublePercentage &&
        s.doublesAttempts >= 2 &&
        s.doublePercentage > highestDoublePct
      ) {
        highestDoublePct = s.doublePercentage;
        bestDoublesPlayer = s;
      }
      total180s += s.maxes;
      totalCompletedMatches += s.matchesWon;
    }

    return {
      leader,
      bestAvgPlayer,
      highestAvg: highestAvg > 0 ? highestAvg : null,
      bestDoublesPlayer,
      highestDoublePct: highestDoublePct > 0 ? highestDoublePct : null,
      total180s,
      totalCompletedMatches,
    };
  }, [allStats]);

  return {
    searchQuery,
    setSearchQuery,
    sortField,
    sortDirection,
    handleToggleSort,
    filteredAndSortedStats,
    summaryMetrics,
  };
}

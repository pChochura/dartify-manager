import { useState, useMemo } from 'react';
import type { MatchRow, ThrowRow } from '@/types/rows';
import {
  computeTournamentSummaryMetrics,
  type PlayerTournamentStats,
  type TournamentSummaryMetrics,
} from '@/domain/tournament/tournament-stats';

export type StatsSortField =
  | 'rank'
  | 'player'
  | 'matches'
  | 'wins'
  | 'losses'
  | 'winRate'
  | 'legsWon'
  | 'legDiff'
  | 'doublePercentage'
  | 'average'
  | 'firstNineAvg'
  | 'highestAverage'
  | 'bestLegDarts'
  | 'highThrows'
  | 'highestCheckout';

export type SortDirection = 'asc' | 'desc';

export function filterAndSortTournamentStats(
  allStats: PlayerTournamentStats[],
  searchQuery: string,
  sortField: StatsSortField,
  sortDirection: SortDirection
): PlayerTournamentStats[] {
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
      case 'player': {
        const nameA = a.player.team_name || a.player.nickname || '';
        const nameB = b.player.team_name || b.player.nickname || '';
        comparison = nameA.localeCompare(nameB);
        break;
      }
      case 'matches':
        comparison = a.matchesPlayed - b.matchesPlayed;
        break;
      case 'wins':
        comparison = a.matchesWon - b.matchesWon;
        if (comparison === 0) comparison = a.legDiff - b.legDiff;
        break;
      case 'losses':
        comparison = a.matchesLost - b.matchesLost;
        if (comparison === 0) comparison = b.legDiff - a.legDiff;
        break;
      case 'winRate':
        comparison = a.winRate - b.winRate;
        if (comparison === 0) comparison = a.matchesWon - b.matchesWon;
        break;
      case 'legsWon':
        comparison = a.legsWon - b.legsWon;
        if (comparison === 0) comparison = a.legDiff - b.legDiff;
        break;
      case 'legDiff':
        comparison = a.legDiff - b.legDiff;
        if (comparison === 0) comparison = a.legsWon - b.legsWon;
        break;
      case 'doublePercentage': {
        const dPctA = a.doublePercentage ?? -1;
        const dPctB = b.doublePercentage ?? -1;
        comparison = dPctA - dPctB;
        break;
      }
      case 'average': {
        const avgA = a.average ?? 0;
        const avgB = b.average ?? 0;
        comparison = avgA - avgB;
        break;
      }
      case 'firstNineAvg': {
        const f9A = a.firstNineAvg ?? -1;
        const f9B = b.firstNineAvg ?? -1;
        comparison = f9A - f9B;
        break;
      }
      case 'highestAverage': {
        const hAvgA = a.highestAverage ?? 0;
        const hAvgB = b.highestAverage ?? 0;
        comparison = hAvgA - hAvgB;
        break;
      }
      case 'bestLegDarts': {
        if (a.bestLegDarts == null && b.bestLegDarts == null) {
          comparison = 0;
        } else if (a.bestLegDarts == null) {
          comparison = 1;
        } else if (b.bestLegDarts == null) {
          comparison = -1;
        } else {
          comparison = a.bestLegDarts - b.bestLegDarts;
        }
        break;
      }
      case 'highThrows': {
        comparison = (a.maxes || 0) - (b.maxes || 0);
        if (comparison === 0) comparison = (a.ton71s || 0) - (b.ton71s || 0);
        if (comparison === 0) comparison = (a.highTons || 0) - (b.highTons || 0);
        if (comparison === 0) comparison = (a.tons || 0) - (b.tons || 0);
        break;
      }
      case 'highestCheckout': {
        const coA = a.highestCheckout ?? -1;
        const coB = b.highestCheckout ?? -1;
        comparison = coA - coB;
        break;
      }
    }

    return sortDirection === 'asc' ? comparison : -comparison;
  });
}

export function useTournamentStats(
  allStats: PlayerTournamentStats[],
  throws?: ThrowRow[],
  matches?: MatchRow[]
) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<StatsSortField>('rank');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const handleToggleSort = (field: StatsSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      // For rank, player, and bestLegDarts (where lower darts is better), default to 'asc'
      const defaultAsc = field === 'rank' || field === 'player' || field === 'bestLegDarts';
      setSortDirection(defaultAsc ? 'asc' : 'desc');
    }
  };

  const filteredAndSortedStats = useMemo(() => {
    return filterAndSortTournamentStats(allStats, searchQuery, sortField, sortDirection);
  }, [allStats, searchQuery, sortField, sortDirection]);

  // Overall tournament highlights and aggregated metrics matching player profile
  const summaryMetrics: TournamentSummaryMetrics = useMemo(() => {
    return computeTournamentSummaryMetrics(allStats, matches, throws);
  }, [allStats, matches, throws]);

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

'use client';

import React, { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Trophy, Search, Crown, Target, Flame, X, Users } from '@/components/icons';
import { Input } from '@/components/ui/input';
import { IconButton } from '@/components/ui/icon-button';
import { EmptyState } from '@/components/EmptyState';
import { computeTournamentPlayerStats } from '@/domain/tournament/tournament-stats';
import type { TournamentPhase } from '@/domain/tournament/phases';
import type { MatchRow, PlayerRow, ThrowRow } from '@/types/rows';
import type { RosterPlayer } from '@/features/roster-manager/model';
import { TournamentPlayerStatsTable } from './TournamentPlayerStatsTable';
import { useTournamentStats } from './useTournamentStats';

interface TournamentStatsLeaderboardProps {
  matches: MatchRow[];
  players: (PlayerRow | RosterPlayer)[];
  phases?: TournamentPhase[];
  throws?: ThrowRow[];
  highlightPlayerId?: string | null;
  showSummaryTiles?: boolean;
  className?: string;
}

export function TournamentStatsLeaderboard({
  matches,
  players,
  phases = [],
  throws = [],
  highlightPlayerId,
  showSummaryTiles = true,
  className,
}: TournamentStatsLeaderboardProps) {
  const t = useTranslations('Tournament.tournamentStats');

  // Compute all player stats in-memory from matches & players
  const { allPlayerStats } = useMemo(() => {
    return computeTournamentPlayerStats(matches, players as PlayerRow[], phases, throws);
  }, [matches, players, phases, throws]);

  const {
    searchQuery,
    setSearchQuery,
    sortField,
    sortDirection,
    handleToggleSort,
    filteredAndSortedStats,
    summaryMetrics,
  } = useTournamentStats(allPlayerStats);

  if (players.length === 0) {
    return (
      <EmptyState
        icon={<Users />}
        title={t('emptyLeaderboard')}
      />
    );
  }

  const {
    leader,
    bestAvgPlayer,
    highestAvg,
    bestDoublesPlayer,
    highestDoublePct,
    total180s,
    totalCompletedMatches,
  } = summaryMetrics;

  return (
    <div className={`flex flex-col gap-4 ${className || ''}`}>
      {/* 1. Summary Metric Tiles */}
      {showSummaryTiles && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {/* Tile 1: Leader */}
          <div className="rounded-xl border border-border/40 bg-card p-3 sm:p-3.5 flex flex-col gap-1 shadow-xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              <span>{t('metricLeader')}</span>
              <Crown className="size-3.5 text-amber-500 shrink-0" />
            </div>
            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
              <span className="text-sm sm:text-base font-bold text-foreground truncate">
                {leader ? leader.player.team_name || leader.player.nickname : '—'}
              </span>
              {leader && (
                <span className="font-mono text-xs text-muted-foreground font-semibold shrink-0">
                  ({leader.matchesWon}W)
                </span>
              )}
            </div>
          </div>

          {/* Tile 2: Highest 3-Dart Average */}
          <div className="rounded-xl border border-border/40 bg-card p-3 sm:p-3.5 flex flex-col gap-1 shadow-xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              <span>{t('metricTopAvg')}</span>
              <Flame className="size-3.5 text-primary shrink-0" />
            </div>
            <div className="flex items-baseline justify-between gap-1.5 mt-0.5 min-w-0">
              <span className="font-mono text-base sm:text-lg font-black text-foreground">
                {highestAvg != null ? highestAvg.toFixed(1) : '—'}
              </span>
              {bestAvgPlayer && (
                <span className="text-xs text-muted-foreground font-medium truncate">
                  {bestAvgPlayer.player.team_name || bestAvgPlayer.player.nickname}
                </span>
              )}
            </div>
          </div>

          {/* Tile 3: Top Finishing Double % */}
          <div className="rounded-xl border border-border/40 bg-card p-3 sm:p-3.5 flex flex-col gap-1 shadow-xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              <span>{t('metricTopDoubles')}</span>
              <Target className="size-3.5 text-emerald-500 shrink-0" />
            </div>
            <div className="flex items-baseline justify-between gap-1.5 mt-0.5 min-w-0">
              <span className="font-mono text-base sm:text-lg font-black text-foreground">
                {highestDoublePct != null ? `${highestDoublePct}%` : '—'}
              </span>
              {bestDoublesPlayer && (
                <span className="text-xs text-muted-foreground font-medium truncate">
                  {bestDoublesPlayer.player.team_name || bestDoublesPlayer.player.nickname}
                </span>
              )}
            </div>
          </div>

          {/* Tile 4: Matches Completed & 180s */}
          <div className="rounded-xl border border-border/40 bg-card p-3 sm:p-3.5 flex flex-col gap-1 shadow-xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              <span>{t('metricMatchesPlayed')}</span>
              <Trophy className="size-3.5 text-muted-foreground shrink-0" />
            </div>
            <div className="flex items-baseline justify-between gap-1.5 mt-0.5 min-w-0">
              <span className="font-mono text-base sm:text-lg font-black text-foreground">
                {totalCompletedMatches}
              </span>
              <span className="text-xs text-muted-foreground font-mono">
                {total180s > 0 ? `${total180s}x 180` : ''}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 2. Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="relative w-full sm:max-w-xs">
          <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="h-8 pl-8 pr-8 text-xs rounded-xl bg-card border-border/60"
          />
          {searchQuery && (
            <IconButton
              type="button"
              variant="ghost"
              size="sm"
              label="Clear search"
              onClick={() => setSearchQuery('')}
              className="absolute right-1 top-1/2 -translate-y-1/2 size-6 rounded-lg text-muted-foreground hover:text-foreground"
            >
              <X className="size-3" />
            </IconButton>
          )}
        </div>

        <span className="text-xs font-mono text-muted-foreground self-end sm:self-auto">
          {filteredAndSortedStats.length} / {allPlayerStats.length}
        </span>
      </div>

      {/* 3. Stats Table or Empty Search Results */}
      {filteredAndSortedStats.length === 0 ? (
        <div className="rounded-xl border border-border/40 bg-card/30 p-8 text-center text-xs text-muted-foreground flex flex-col items-center gap-1.5">
          <Search className="size-6 text-muted-foreground/40 mb-1" />
          <p className="font-semibold text-foreground">{t('noStatsFound')}</p>
        </div>
      ) : (
        <TournamentPlayerStatsTable
          stats={filteredAndSortedStats}
          highlightPlayerId={highlightPlayerId}
          sortField={sortField}
          sortDirection={sortDirection}
          onSort={handleToggleSort}
        />
      )}
    </div>
  );
}

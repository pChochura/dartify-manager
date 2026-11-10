'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Trophy, Search, Crown, Target, Flame, X, Users, Download, Loader2, Check } from '@/components/icons';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { IconButton } from '@/components/ui/icon-button';
import { InlineNotice } from '@/components/InlineNotice';
import { EmptyState } from '@/components/EmptyState';
import {
  getNakkaTournamentSyncStatusAction,
  syncNakkaMatchThrowsAction,
  type NakkaTournamentSyncStatus,
} from '@/app/actions/nakka';
import { computeTournamentPlayerStats } from '@/domain/tournament/tournament-stats';
import { cn } from '@/lib/utils';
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

  const the180Club = useMemo(() => {
    return allPlayerStats
      .filter((s) => s.maxes > 0)
      .sort((a, b) => b.maxes - a.maxes);
  }, [allPlayerStats]);

  const centuryCheckouts = useMemo(() => {
    const list: Array<{ finish: number; player: PlayerRow }> = [];
    for (const s of allPlayerStats) {
      if (s.highCheckouts && s.highCheckouts.length > 0) {
        for (const finish of s.highCheckouts) {
          list.push({ finish, player: s.player });
        }
      }
    }
    return list.sort((a, b) => b.finish - a.finish);
  }, [allPlayerStats]);

  const fastestLegs = useMemo(() => {
    return allPlayerStats
      .filter((s) => s.bestLegDarts != null)
      .sort((a, b) => (a.bestLegDarts ?? 999) - (b.bestLegDarts ?? 999));
  }, [allPlayerStats]);

  const tournamentId = matches[0]?.tournament_id;
  const hasNakkaMatches = useMemo(() => {
    return matches.some((m) => m.active_station_name?.startsWith('nakka:'));
  }, [matches]);

  const [syncStatus, setSyncStatus] = useState<NakkaTournamentSyncStatus | null>(null);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [syncedProgress, setSyncedProgress] = useState<{ current: number; total: number } | null>(null);
  const [syncAllNotice, setSyncAllNotice] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (!tournamentId || !hasNakkaMatches) return;
    let isMounted = true;
    void getNakkaTournamentSyncStatusAction(tournamentId).then((status) => {
      if (isMounted) setSyncStatus(status);
    });
    return () => {
      isMounted = false;
    };
  }, [tournamentId, hasNakkaMatches]);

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

  const handleDownloadAllNakka = async () => {
    if (!tournamentId) return;
    setIsSyncingAll(true);
    setSyncAllNotice(null);

    try {
      const status = await getNakkaTournamentSyncStatusAction(tournamentId);
      setSyncStatus(status);

      if (status.isComplete || status.pendingMatchIds.length === 0) {
        setSyncAllNotice({
          message: t('allNakkaThrowsDownloadedNotice'),
          tone: 'success',
        });
        setIsSyncingAll(false);
        return;
      }

      const totalToDownload = status.total;
      let currentDownloaded = status.downloaded;
      setSyncedProgress({ current: currentDownloaded, total: totalToDownload });

      let successCount = 0;
      let totalThrowsAdded = 0;

      // Process pending matches in parallel batches of 3
      const BATCH_SIZE = 3;
      for (let i = 0; i < status.pendingMatchIds.length; i += BATCH_SIZE) {
        const batch = status.pendingMatchIds.slice(i, i + BATCH_SIZE);
        await Promise.all(
          batch.map(async (matchId) => {
            try {
              const res = await syncNakkaMatchThrowsAction(matchId);
              if (res && 'success' in res && res.success) {
                successCount++;
                if (typeof res.count === 'number') totalThrowsAdded += res.count;
              }
            } catch (err) {
              console.error(`Failed to sync throws for match ${matchId}:`, err);
            } finally {
              currentDownloaded++;
              setSyncedProgress({
                current: Math.min(currentDownloaded, totalToDownload),
                total: totalToDownload,
              });
            }
          })
        );
      }

      const finalStatus = await getNakkaTournamentSyncStatusAction(tournamentId);
      setSyncStatus(finalStatus);

      setSyncAllNotice({
        message: t('downloadAllSuccess', {
          throws: totalThrowsAdded,
          matches: successCount,
        }),
        tone: 'success',
      });
    } catch {
      setSyncAllNotice({ message: t('downloadAllError'), tone: 'error' });
    } finally {
      setIsSyncingAll(false);
      setSyncedProgress(null);
    }
  };

  const hasAnyMilestone = the180Club.length > 0 || centuryCheckouts.length > 0 || fastestLegs.length > 0;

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

      {/* Sync All Throws Notice */}
      {syncAllNotice && (
        <InlineNotice tone={syncAllNotice.tone}>
          {syncAllNotice.message}
        </InlineNotice>
      )}

      {/* Tournament Milestones Bar */}
      {hasAnyMilestone && (
        <div className="rounded-xl border border-border/40 bg-card/25 backdrop-blur-[2px] overflow-hidden shadow-xs grid grid-cols-1 md:grid-cols-3">
          {/* Section 1: The 180s Club */}
          <div className="p-3 sm:p-4 flex flex-col gap-2 min-w-0 border-b md:border-b-0 md:border-r border-border/40">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <Crown className="size-3.5 text-amber-500 shrink-0" />
              <span>{t('the180Club')}</span>
              {the180Club.length > 0 && (
                <span className="font-mono text-[10px] text-muted-foreground font-normal">
                  ({the180Club.reduce((acc, p) => acc + p.maxes, 0)})
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              {the180Club.length > 0 ? (
                the180Club.map((s) => (
                  <Badge
                    key={s.player.id}
                    variant="outline"
                    className="h-7 px-2 rounded-lg font-mono text-xs border-border/60 bg-muted/20 gap-1 text-foreground"
                  >
                    <span className="font-sans font-semibold truncate max-w-[100px]">
                      {s.player.nickname}
                    </span>
                    <span className="font-bold text-amber-700 dark:text-amber-400">
                      {s.maxes}x
                    </span>
                  </Badge>
                ))
              ) : (
                <span className="text-xs text-muted-foreground/60 italic">—</span>
              )}
            </div>
          </div>

          {/* Section 2: Century Checkouts (100+) */}
          <div className="p-3 sm:p-4 flex flex-col gap-2 min-w-0 border-b md:border-b-0 md:border-r border-border/40">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <Target className="size-3.5 text-emerald-500 shrink-0" />
              <span>{t('centuryFinishes')}</span>
              {centuryCheckouts.length > 0 && (
                <span className="font-mono text-[10px] text-muted-foreground font-normal">
                  ({centuryCheckouts.length})
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              {centuryCheckouts.length > 0 ? (
                centuryCheckouts.slice(0, 8).map((c, idx) => (
                  <span
                    key={`${c.player.id}_${c.finish}_${idx}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shadow-2xs"
                  >
                    <span>{c.finish}</span>
                    <span className="text-[10px] font-sans font-normal opacity-75 truncate max-w-[70px]">
                      {c.player.nickname}
                    </span>
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted-foreground/60 italic">—</span>
              )}
            </div>
          </div>

          {/* Section 3: Fastest Legs */}
          <div className="p-3 sm:p-4 flex flex-col gap-2 min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <Trophy className="size-3.5 text-primary shrink-0" />
              <span>{t('fastestLegs')}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              {fastestLegs.length > 0 ? (
                fastestLegs.slice(0, 6).map((s) => (
                  <Badge
                    key={s.player.id}
                    variant="outline"
                    className="h-7 px-2 rounded-lg font-mono text-xs border-border/60 bg-muted/20 gap-1 text-foreground"
                  >
                    <span className="font-bold text-primary">
                      {t('fastestLegDarts', { count: s.bestLegDarts ?? 0 })}
                    </span>
                    <span className="font-sans font-semibold truncate max-w-[90px] text-muted-foreground">
                      {s.player.nickname}
                    </span>
                  </Badge>
                ))
              ) : (
                <span className="text-xs text-muted-foreground/60 italic">—</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-1 items-center gap-2 min-w-0">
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

          {hasNakkaMatches && (
            <Button
              type="button"
              variant={syncStatus?.isComplete ? 'default' : 'outline'}
              size="sm"
              onClick={handleDownloadAllNakka}
              disabled={isSyncingAll || syncStatus?.isComplete}
              className={cn(
                'h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 shadow-xs shrink-0 transition-colors',
                syncStatus?.isComplete
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/15 pointer-events-none'
                  : 'border-border/60 hover:bg-muted/30'
              )}
            >
              {isSyncingAll ? (
                <Loader2 className="size-3.5 motion-safe:animate-spin text-primary" />
              ) : syncStatus?.isComplete ? (
                <Check className="size-3.5 text-emerald-700 dark:text-emerald-300" />
              ) : (
                <Download className="size-3.5 text-muted-foreground" />
              )}
              <span className="hidden md:inline">
                {isSyncingAll && syncedProgress
                  ? t('downloadingAllProgress', { current: syncedProgress.current, total: syncedProgress.total })
                  : isSyncingAll
                  ? t('downloadingAllNakkaThrows')
                  : syncStatus?.isComplete
                  ? t('allNakkaThrowsDownloaded')
                  : t('downloadAllNakkaThrows')}
              </span>
            </Button>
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

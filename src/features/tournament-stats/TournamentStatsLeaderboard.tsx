'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import {
  Trophy,
  Search,
  Crown,
  Target,
  X,
  Users,
  BarChart3,
  Globe,
  RotateCcw,
  Spinner,
} from '@/components/icons';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/EmptyState';
import { InlineNotice } from '@/components/InlineNotice';
import { CollapsibleBanner } from '@/components/ui/collapsible-banner';
import { StatsMetricCell, StatsMetricGrid } from '@/components/stats/StatsMetricGrid';
import { cn } from '@/lib/utils';
import {
  getNakkaTournamentSyncStatusAction,
  syncAllNakkaTournamentThrowsAction,
} from '@/app/actions/nakka';
import { fetchTournamentThrowsClient } from '@/lib/supabase/realtime';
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
  tournamentStatus?: string;
}

export function TournamentStatsLeaderboard({
  matches,
  players,
  phases = [],
  throws = [],
  highlightPlayerId,
  showSummaryTiles = true,
  className,
  tournamentStatus,
}: TournamentStatsLeaderboardProps) {
  const t = useTranslations('Tournament.tournamentStats');

  const [localThrows, setLocalThrows] = useState<ThrowRow[]>(throws);

  useEffect(() => {
    if (throws && throws.length > 0) {
      setLocalThrows(throws);
    }
  }, [throws]);

  // Compute all player stats in-memory from matches & players
  const { allPlayerStats } = useMemo(() => {
    return computeTournamentPlayerStats(matches, players as PlayerRow[], phases, localThrows);
  }, [matches, players, phases, localThrows]);

  const {
    searchQuery,
    setSearchQuery,
    sortField,
    sortDirection,
    handleToggleSort,
    filteredAndSortedStats,
    summaryMetrics,
  } = useTournamentStats(allPlayerStats, localThrows, matches);

  const the180Club = useMemo(() => {
    return allPlayerStats
      .filter((s) => s.maxes > 0 || (s.ton71s || 0) > 0)
      .sort((a, b) => (b.maxes * 180 + (b.ton71s || 0) * 171) - (a.maxes * 180 + (a.ton71s || 0) * 171));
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
      .filter((s) => s.bestLegDarts != null && s.bestLegDarts < 21)
      .sort((a, b) => (a.bestLegDarts ?? 999) - (b.bestLegDarts ?? 999));
  }, [allPlayerStats]);

  const tournamentId = matches[0]?.tournament_id;
  const isUuid = Boolean(
    tournamentId &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tournamentId)
  );

  const nakkaMatches = useMemo(() => {
    return matches.filter((m) => {
      if (!m.active_station_name?.startsWith('nakka:') || !m.player1_id || !m.player2_id) {
        return false;
      }
      const legsPlayed = (m.player1_legs_won ?? 0) + (m.player2_legs_won ?? 0);
      return m.status === 'in_progress' || (m.status === 'completed' && legsPlayed > 0);
    });
  }, [matches]);
  const hasNakkaMatches = nakkaMatches.length > 0;
  const nakkaMatchesCount = nakkaMatches.length;

  const isCompletedTournament =
    tournamentStatus === 'completed' ||
    tournamentStatus === 'trashed' ||
    tournamentStatus === 'cancelled';

  const matchesRef = useRef<MatchRow[]>(matches);
  matchesRef.current = matches;

  const localThrowsLengthRef = useRef(localThrows.length);
  localThrowsLengthRef.current = localThrows.length;

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<{
    downloaded: number;
    total: number;
    isComplete: boolean;
  } | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const handleManualSync = async () => {
    if (!tournamentId || !isUuid || isSyncing) return;
    setIsSyncing(true);
    setSyncError(null);
    try {
      const syncRes = await syncAllNakkaTournamentThrowsAction(tournamentId);
      if (syncRes && 'error' in syncRes && syncRes.error) {
        setSyncError(syncRes.error);
      }
      const matchIds = matchesRef.current.map((m) => m.id);
      const fresh = await fetchTournamentThrowsClient(matchIds);
      if (fresh && fresh.length > 0) {
        setLocalThrows(fresh);
      }
      const status = await getNakkaTournamentSyncStatusAction(tournamentId);
      setSyncStatus({
        downloaded: status.downloaded,
        total: status.total,
        isComplete: status.isComplete,
      });
    } catch {
      setSyncError(t('downloadAllError'));
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (!tournamentId || !hasNakkaMatches || !isUuid) return;
    let isMounted = true;

    const checkAndTrigger = async () => {
      try {
        const status = await getNakkaTournamentSyncStatusAction(tournamentId);
        if (!isMounted) return;
        setSyncStatus({
          downloaded: status.downloaded,
          total: status.total,
          isComplete: status.isComplete,
        });

        const currentMatches = matchesRef.current;
        const matchIds = currentMatches.map((m) => m.id);

        if (status.downloaded > 0 && localThrowsLengthRef.current === 0) {
          const fresh = await fetchTournamentThrowsClient(matchIds);
          if (isMounted && fresh.length > 0) {
            setLocalThrows(fresh);
          }
        }

        if (!status.isComplete && status.pendingMatchIds.length > 0) {
          setIsSyncing(true);
          void syncAllNakkaTournamentThrowsAction(tournamentId)
            .then(async () => {
              if (!isMounted) return;
              const updated = await getNakkaTournamentSyncStatusAction(tournamentId);
              if (!isMounted) return;
              setSyncStatus({
                downloaded: updated.downloaded,
                total: updated.total,
                isComplete: updated.isComplete,
              });
              const fresh = await fetchTournamentThrowsClient(matchIds);
              if (isMounted && fresh.length > 0) {
                setLocalThrows(fresh);
              }
              setIsSyncing(false);
            })
            .catch(() => {
              if (isMounted) setIsSyncing(false);
            });
        }
      } catch {
        // Soft fallback
      }
    };

    void checkAndTrigger();

    if (isCompletedTournament) {
      return () => {
        isMounted = false;
      };
    }

    const interval = setInterval(async () => {
      try {
        const status = await getNakkaTournamentSyncStatusAction(tournamentId);
        if (!isMounted) return;
        setSyncStatus({
          downloaded: status.downloaded,
          total: status.total,
          isComplete: status.isComplete,
        });
        if (status.downloaded > 0) {
          const matchIds = matchesRef.current.map((m) => m.id);
          const fresh = await fetchTournamentThrowsClient(matchIds);
          if (isMounted && fresh.length > 0) {
            setLocalThrows(fresh);
          }
        }
        if (status.isComplete) {
          setIsSyncing(false);
          clearInterval(interval);
        }
      } catch {
        // Soft fallback
      }
    }, 15000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [tournamentId, hasNakkaMatches, isUuid, isCompletedTournament]);

  if (players.length === 0) {
    return (
      <EmptyState
        icon={<Users />}
        title={t('emptyLeaderboard')}
      />
    );
  }

  const hasAnyMilestone = the180Club.length > 0 || centuryCheckouts.length > 0 || fastestLegs.length > 0;

  const renderNakkaIndicator = () => {
    if (!hasNakkaMatches) return null;
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Globe className="size-3.5 shrink-0 text-primary" />
          <span className="hidden sm:inline">
            {isSyncing
              ? syncStatus && syncStatus.total > 0
                ? t('nakkaSyncProgress', {
                    current: syncStatus.downloaded,
                    total: syncStatus.total,
                  })
                : t('nakkaSyncing')
              : t('nakkaSyncedLabel', {
                  count: syncStatus?.downloaded ?? nakkaMatchesCount,
                })}
          </span>
        </span>
        {isSyncing && (
          <Spinner className="size-3.5 animate-spin text-primary shrink-0" />
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isSyncing}
          onClick={() => void handleManualSync()}
          className="h-8 gap-1.5 text-muted-foreground hover:text-foreground shrink-0"
        >
          <RotateCcw
            className={cn('size-3.5 shrink-0', isSyncing && 'animate-spin')}
          />
          <span>{t('refreshNakkaHistory')}</span>
        </Button>
      </div>
    );
  };

  return (
    <div className={cn('flex flex-col gap-4 transition-all duration-200 ease-out', className)}>
      {syncError && <InlineNotice tone="error">{syncError}</InlineNotice>}

      {/* 1. Summary Metrics & Sync Header */}
      {showSummaryTiles ? (
        <Card className="shadow-xs overflow-hidden">
          <CardHeader className="p-4 sm:p-5 pb-3 sm:pb-4 border-b border-border/40">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <BarChart3 className="size-4 shrink-0 text-primary" />
                <CardTitle className="text-base truncate">
                  {t('leaderboardHeading')}
                </CardTitle>
              </div>

              {renderNakkaIndicator()}
            </div>
          </CardHeader>

          <CardContent className="p-0">
            <StatsMetricGrid layout="kpi6">
                {/* 1. 3-Dart Avg */}
                <StatsMetricCell className="py-3.5">
                  <span className="text-2xl sm:text-3xl font-mono font-bold text-primary tabular-nums">
                    {summaryMetrics.threeDartAvg != null
                      ? summaryMetrics.threeDartAvg.toFixed(2)
                      : summaryMetrics.highestAvg != null
                      ? summaryMetrics.highestAvg.toFixed(2)
                      : '—'}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1">
                    {t('threeDartAvg')}
                  </span>
                  <div className="min-h-[16px] flex items-center justify-center">
                    {summaryMetrics.highestAvg != null && summaryMetrics.bestAvgPlayer && (
                      <span className="text-[11px] font-mono text-muted-foreground tabular-nums truncate max-w-[120px]">
                        {summaryMetrics.bestAvgPlayer.player.team_name ||
                          summaryMetrics.bestAvgPlayer.player.nickname}{' '}
                        ({summaryMetrics.highestAvg.toFixed(1)})
                      </span>
                    )}
                  </div>
                </StatsMetricCell>

                {/* 2. Double % */}
                <StatsMetricCell className="py-3.5">
                  <span className="text-2xl sm:text-3xl font-mono font-bold text-foreground tabular-nums">
                    {summaryMetrics.doublePercentage != null
                      ? `${summaryMetrics.doublePercentage.toFixed(1)}%`
                      : summaryMetrics.highestDoublePct != null
                      ? `${summaryMetrics.highestDoublePct}%`
                      : '—'}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1">
                    {t('doublePct')}
                  </span>
                  <div className="min-h-[16px] flex items-center justify-center">
                    {summaryMetrics.bestDoublesPlayer ? (
                      <span className="text-[11px] font-mono text-muted-foreground tabular-nums truncate max-w-[120px]">
                        {summaryMetrics.bestDoublesPlayer.player.team_name ||
                          summaryMetrics.bestDoublesPlayer.player.nickname}
                        {summaryMetrics.highestDoublePct != null &&
                          ` (${summaryMetrics.highestDoublePct}%)`}
                      </span>
                    ) : summaryMetrics.totalDoublesAttempts > 0 ? (
                      <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                        {summaryMetrics.totalDoublesHit}/{summaryMetrics.totalDoublesAttempts}
                      </span>
                    ) : null}
                  </div>
                </StatsMetricCell>

                {/* 3. 180s & 171s */}
                <StatsMetricCell className="py-3.5">
                  <span className="text-2xl sm:text-3xl font-mono font-bold text-foreground tabular-nums">
                    {summaryMetrics.total180s + (summaryMetrics.total171s || 0)}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1">
                    {(summaryMetrics.total171s || 0) > 0 ? t('the180And171Club') : t('oneEighties')}
                  </span>
                  <div className="min-h-[16px] flex items-center justify-center">
                    {(summaryMetrics.total171s || 0) > 0 ? (
                      <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                        {summaryMetrics.total180s}x 180 • {summaryMetrics.total171s}x 171
                      </span>
                    ) : summaryMetrics.total140Plus > 0 ? (
                      <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                        {summaryMetrics.total140Plus}x 140+
                      </span>
                    ) : summaryMetrics.totalCompletedMatches > 0 ? (
                      <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                        {summaryMetrics.totalCompletedMatches} M
                      </span>
                    ) : null}
                  </div>
                </StatsMetricCell>

                {/* 4. Highest Checkout */}
                <StatsMetricCell className="py-3.5">
                  <span className="text-2xl sm:text-3xl font-mono font-bold text-foreground tabular-nums">
                    {summaryMetrics.highestCheckout != null
                      ? summaryMetrics.highestCheckout
                      : '—'}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1">
                    {t('highestCheckout')}
                  </span>
                  <div className="min-h-[16px] flex items-center justify-center">
                    {summaryMetrics.highestCheckoutPlayer && (
                      <span className="text-[11px] font-mono text-muted-foreground tabular-nums truncate max-w-[120px]">
                        {summaryMetrics.highestCheckoutPlayer.team_name ||
                          summaryMetrics.highestCheckoutPlayer.nickname}
                      </span>
                    )}
                  </div>
                </StatsMetricCell>

                {/* 5. Best Leg */}
                <StatsMetricCell className="py-3.5">
                  <span className="text-2xl sm:text-3xl font-mono font-bold text-foreground tabular-nums">
                    {summaryMetrics.bestLegDarts != null
                      ? t('fastestLegDarts', { count: summaryMetrics.bestLegDarts })
                      : '—'}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1">
                    {t('bestLeg')}
                  </span>
                  <div className="min-h-[16px] flex items-center justify-center">
                    {summaryMetrics.bestLegPlayer && (
                      <span className="text-[11px] font-mono text-muted-foreground tabular-nums truncate max-w-[120px]">
                        {summaryMetrics.bestLegPlayer.team_name ||
                          summaryMetrics.bestLegPlayer.nickname}
                      </span>
                    )}
                  </div>
                </StatsMetricCell>

                {/* 6. Leader */}
                <StatsMetricCell className="py-3.5">
                  <span className="text-lg sm:text-xl font-bold text-foreground truncate max-w-[140px]">
                    {summaryMetrics.leader
                      ? summaryMetrics.leader.player.team_name ||
                        summaryMetrics.leader.player.nickname
                      : '—'}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1">
                    {t('leader')}
                  </span>
                  <div className="min-h-[16px] flex items-center justify-center">
                    {summaryMetrics.leader && (
                      <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                        {summaryMetrics.leader.matchesWon}W
                        {summaryMetrics.leader.matchesPlayed > 0 &&
                          ` (${summaryMetrics.leader.winRate}%)`}
                      </span>
                    )}
                  </div>
                </StatsMetricCell>
              </StatsMetricGrid>
          </CardContent>
        </Card>
      ) : hasNakkaMatches ? (
        <div className="flex items-center justify-between gap-2.5 px-1">
          {renderNakkaIndicator()}
        </div>
      ) : null}

      {/* Tournament Milestones Bar */}
      <CollapsibleBanner
        open={hasAnyMilestone}
        className={cn(
          'transition-[grid-template-rows,opacity,margin] duration-200 ease-out',
          hasAnyMilestone ? 'opacity-100' : '-mt-4 opacity-0 pointer-events-none'
        )}
      >
        <div className="rounded-xl border border-border/40 bg-card/25 backdrop-blur-[2px] overflow-hidden shadow-xs grid grid-cols-1 md:grid-cols-3">
          {/* Section 1: The 180 & 171 Club */}
          <div className="p-3 sm:p-4 flex flex-col gap-2 min-w-0 border-b md:border-b-0 md:border-r border-border/40">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <Crown className="size-3.5 text-primary shrink-0" />
              <span>{t('the180And171Club')}</span>
              {the180Club.length > 0 && (
                <span className="font-mono text-[10px] text-muted-foreground font-normal">
                  ({the180Club.reduce((acc, p) => acc + p.maxes + (p.ton71s || 0), 0)})
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              {the180Club.length > 0 ? (
                the180Club.map((s) => (
                  <Badge
                    key={s.player.id}
                    variant="outline"
                    className="h-7 px-2 rounded-lg font-mono text-xs border-border/60 bg-muted/20 gap-1.5 text-foreground"
                  >
                    <span className="font-sans font-semibold truncate max-w-[100px]">
                      {s.player.nickname}
                    </span>
                    {s.maxes > 0 && (
                      <span className="font-bold text-primary">
                        {s.maxes}x 180
                      </span>
                    )}
                    {(s.ton71s || 0) > 0 && (
                      <span className="font-bold text-amber-500">
                        {s.ton71s}x 171
                      </span>
                    )}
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
              <Target className="size-3.5 text-primary shrink-0" />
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
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-mono font-bold bg-muted/20 text-foreground border border-border/60 shadow-2xs"
                  >
                    <span className="text-primary">{c.finish}</span>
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
      </CollapsibleBanner>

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

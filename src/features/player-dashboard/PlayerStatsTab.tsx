'use client';

import * as React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type {
  NakkaProfileSnapshot,
  PlayerCareerStats,
  PlayerMatchRecord,
  PlayerTournamentSummary,
} from '@/domain/player/stats';
import {
  aggregateExtendedStats,
  buildTrendSeries,
  calculateStatDeltas,
  convertDartifyMatchToExtended,
  filterExtendedMatches,
  getPreviousPeriodMatches,
  type ExtendedMatchRecord,
  type ExtendedStatsFilter,
  type TrendMetricKey,
  type TrendPoint,
  type TrendResolution,
} from '@/domain/player/extended-stats';
import {
  useNakkaPlayerHistory,
  type NakkaHistorySyncState,
} from '@/hooks/useNakkaPlayerHistory';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsBadge, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/EmptyState';
import { InlineNotice } from '@/components/InlineNotice';
import {
  ExtendedFilterBar,
  type ExtendedFilterBarLabels,
} from '@/components/stats/ExtendedFilterBar';
import {
  PlayerTrendChartSvg,
  type TrendTimeRange,
} from '@/components/stats/PlayerTrendChartSvg';
import { StatsMetricCell, StatsMetricGrid } from '@/components/stats/StatsMetricGrid';
import { ScoringHistogramSection } from '@/components/stats/ScoringHistogramSection';
import { LegPacingSection } from '@/components/stats/LegPacingSection';
import { FinishingMatrixSection } from '@/components/stats/FinishingMatrixSection';
import { OpponentsLeaderboardSection } from '@/components/stats/OpponentsLeaderboardSection';
import { RecordsMilestonesSection } from '@/components/stats/RecordsMilestonesSection';
import { MatchHistorySection } from '@/components/stats/MatchHistorySection';
import { MatchDetailDialog } from '@/components/stats/MatchDetailDialog';
import {
  BarChart3,
  Globe,
  Layers,
  RotateCcw,
  Spinner,
  TrendingUp,
} from '@/components/icons';
import { cn } from '@/lib/utils';

interface PlayerStatsTabProps {
  stats: PlayerCareerStats;
  tournaments?: PlayerTournamentSummary[];
  matches?: PlayerMatchRecord[];
  nakkaPlayerId?: string | null;
  nakkaStats?: NakkaProfileSnapshot | null;
  nakkaMatches?: ExtendedMatchRecord[];
  nakkaSyncState?: NakkaHistorySyncState;
  onRefreshNakka?: () => Promise<void> | void;
  isOwner?: boolean;
}

type DeepSectionTab = 'scoring' | 'finishing' | 'opponents' | 'records' | 'matches';

export function PlayerStatsTab({
  stats,
  matches = [],
  nakkaPlayerId,
  nakkaStats,
  nakkaMatches: externalNakkaMatches,
  nakkaSyncState: externalNakkaSyncState,
  onRefreshNakka,
}: PlayerStatsTabProps) {
  const t = useTranslations('PlayerDashboard.stats');
  const locale = useLocale();

  const [filter, setFilter] = React.useState<ExtendedStatsFilter>({
    origin: 'all',
    format: 'all',
    period: 'all',
    startingScore: 'all',
    context: 'all',
    opponent: 'all',
    bucketRange: null,
  });

  const [trendResolution, setTrendResolution] = React.useState<TrendResolution>('match');
  const [trendMetric, setTrendMetric] = React.useState<TrendMetricKey>('avg');
  const [deepTab, setDeepTab] = React.useState<DeepSectionTab>('scoring');
  const [inspectedMatchId, setInspectedMatchId] = React.useState<string | null>(null);

  const isControlled = externalNakkaMatches !== undefined;
  const fallbackSync = useNakkaPlayerHistory(isControlled ? null : nakkaPlayerId);
  const nakkaMatches = isControlled ? externalNakkaMatches : fallbackSync.nakkaMatches;
  const nakkaSyncState =
    externalNakkaSyncState ?? (isControlled ? 'ready' : fallbackSync.nakkaSyncState);
  const handleRefreshNakka = onRefreshNakka ?? fallbackSync.refreshNakkaHistory;

  const dartifyExtended = React.useMemo(
    () => matches.map((m) => convertDartifyMatchToExtended(m)),
    [matches]
  );

  const allMatches = React.useMemo(() => {
    return [...dartifyExtended, ...nakkaMatches].sort((a, b) => b.timestamp - a.timestamp);
  }, [dartifyExtended, nakkaMatches]);

  // Used for populating full opponent dropdown list cleanly even when filtered
  const baselineStats = React.useMemo(
    () => aggregateExtendedStats(allMatches, 'all'),
    [allMatches]
  );

  const filteredMatches = React.useMemo(
    () => filterExtendedMatches(allMatches, filter),
    [allMatches, filter]
  );

  // Keep full chart timeline visible when a chart range/bucket filter is active so users can inspect/re-drag
  const matchesWithoutBucket = React.useMemo(
    () =>
      filter.bucketRange
        ? filterExtendedMatches(allMatches, { ...filter, bucketRange: null })
        : filteredMatches,
    [allMatches, filter, filteredMatches]
  );

  const prevPeriodMatches = React.useMemo(
    () => getPreviousPeriodMatches(allMatches, filter),
    [allMatches, filter]
  );

  const aggStats = React.useMemo(
    () => aggregateExtendedStats(filteredMatches, filter.context),
    [filteredMatches, filter.context]
  );

  const prevAggStats = React.useMemo(() => {
    if (prevPeriodMatches.length === 0) return null;
    return aggregateExtendedStats(prevPeriodMatches, filter.context);
  }, [prevPeriodMatches, filter.context]);

  const deltas = React.useMemo(
    () => calculateStatDeltas(aggStats, prevAggStats),
    [aggStats, prevAggStats]
  );

  const trendSeries = React.useMemo(
    () => buildTrendSeries(matchesWithoutBucket, trendResolution, trendMetric, filter.context),
    [matchesWithoutBucket, trendResolution, trendMetric, filter.context]
  );

  const inspectedMatch = React.useMemo(
    () =>
      inspectedMatchId
        ? allMatches.find((m) => m.id === inspectedMatchId) ?? null
        : null,
    [allMatches, inspectedMatchId]
  );

  const filterBarLabels: ExtendedFilterBarLabels = {
    sourceLabel: t('sourceLabel'),
    originAll: t('originAll'),
    originDartify: t('originDartify'),
    originNakka: t('originNakka'),
    formatLabel: t('filterFormatLabel'),
    formatAll: t('formatAll'),
    formatSingles: t('formatSingles'),
    formatDoubles: t('formatDoubles'),
    formatCricket: t('formatCricket'),
    periodLabel: t('filterPeriodLabel'),
    periodAll: t('periodAll'),
    periodLast10: t('periodLast10'),
    periodLast30: t('periodLast30'),
    periodLast100: t('periodLast100'),
    period7d: t('period7d'),
    period30d: t('period30d'),
    period90d: t('period90d'),
    period1y: t('period1y'),
    filtersToggle: t('filtersToggle'),
    resetFilters: t('resetFilters'),
    contextLabel: t('contextLabel'),
    contextAll: t('contextAll'),
    contextWins: t('contextWins'),
    contextLosses: t('contextLosses'),
    contextWithThrow: t('contextWithThrow'),
    contextAgainstThrow: t('contextAgainstThrow'),
    contextDeciding: t('contextDeciding'),
    startingScoreLabel: t('startingScoreLabel'),
    startingScoreAll: t('startingScoreAll'),
    opponentLabel: t('opponentLabel'),
    opponentAll: t('opponentAll'),
    activeBucketPrefix: t('activeBucketPrefix'),
    clearBucket: t('clearBucket'),
  };

  const handlePointClick = (pt: TrendPoint) => {
    const isBucket =
      trendResolution === 'day' ||
      trendResolution === 'week' ||
      trendResolution === 'month';

    if (isBucket) {
      const isSame =
        filter.bucketRange &&
        filter.bucketRange.start === pt.startTimestamp &&
        filter.bucketRange.end === pt.endTimestamp;
      setFilter((prev) => ({
        ...prev,
        bucketRange: isSame
          ? null
          : { start: pt.startTimestamp, end: pt.endTimestamp, label: pt.label },
      }));
    } else if (pt.matchId) {
      setInspectedMatchId(pt.matchId);
    }
  };

  const handleRangeSelect = (range: TrendTimeRange | null) => {
    setFilter((prev) => ({
      ...prev,
      bucketRange: range,
    }));
  };

  const renderDelta = (val: number | null, invertGood = false, suffix = '') => {
    if (val === null || val === 0) return null;
    const isPositive = val > 0;
    const isGood = invertGood ? !isPositive : isPositive;
    const prefix = isPositive ? '+' : '';
    return (
      <span
        className={cn(
          'text-[11px] font-mono tabular-nums',
          isGood ? 'text-primary' : 'text-destructive'
        )}
      >
        {prefix}
        {val.toFixed(suffix ? 1 : 2)}
        {suffix}
      </span>
    );
  };

  const hasSnapshotFallback =
    allMatches.length === 0 &&
    Boolean(
      nakkaStats &&
        (nakkaStats.threeDartAvg > 0 ||
          (nakkaStats.totalMatchesWon ?? 0) > 0 ||
          (nakkaStats.totalLegsWon ?? 0) > 0 ||
          nakkaStats.oneEighties > 0 ||
          (nakkaStats.highestFinish ?? 0) > 0)
    ) &&
    filter.origin !== 'dartify';

  // Pure empty state when zero matches exist in both local Dartify and Nakka and no snapshot fallback applies
  if (allMatches.length === 0 && nakkaSyncState !== 'loading' && !hasSnapshotFallback) {
    return (
      <div className="space-y-6">
        {nakkaSyncState === 'error' && (
          <InlineNotice tone="error">{t('nakkaSyncError')}</InlineNotice>
        )}
        <EmptyState
          icon={<BarChart3 />}
          title={t('highlightsTitle')}
          description={t('noFilteredStats')}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-12">
      {nakkaSyncState === 'error' && (
        <InlineNotice tone="error">{t('nakkaSyncError')}</InlineNotice>
      )}

      {/* CARD 1: Controls, Filters & Career KPI Snapshot */}
      <Card>
        <CardHeader className="p-4 sm:p-6 pb-3 sm:pb-4 border-b border-border/40">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <BarChart3 className="size-4 shrink-0 text-primary" />
              <CardTitle className="text-base truncate">
                {t('overviewSectionTitle')}
              </CardTitle>
            </div>

            {nakkaPlayerId && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="size-3.5 shrink-0 text-primary" />
                  <span className="hidden sm:inline">
                    {nakkaSyncState === 'loading'
                      ? t('nakkaSyncing')
                      : t('nakkaSyncedLabel', { count: nakkaMatches.length })}
                  </span>
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={nakkaSyncState === 'loading'}
                  onClick={() => void handleRefreshNakka()}
                  className="h-8 gap-1.5 text-muted-foreground hover:text-foreground shrink-0"
                >
                  <RotateCcw
                    className={cn(
                      'size-3.5 shrink-0',
                      nakkaSyncState === 'loading' && 'animate-spin'
                    )}
                  />
                  <span>{t('refreshNakkaHistory')}</span>
                </Button>
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6 pt-4 sm:pt-5 space-y-5">
          {allMatches.length > 0 && (
            <ExtendedFilterBar
              filter={filter}
              onChange={setFilter}
              counts={{
                all: allMatches.length,
                dartify: dartifyExtended.length,
                nakka: nakkaMatches.length,
              }}
              opponents={baselineStats.opponents}
              labels={filterBarLabels}
            />
          )}

          {allMatches.length === 0 ? (
            <div className="space-y-4">
              {hasSnapshotFallback && nakkaStats && (
                <StatsMetricGrid layout="kpi6">
                  <StatsMetricCell className="py-3.5">
                    <span className="text-2xl sm:text-3xl font-mono font-bold text-primary tabular-nums">
                      {nakkaStats.threeDartAvg > 0 ? nakkaStats.threeDartAvg.toFixed(2) : '—'}
                    </span>
                    <span className="text-xs text-muted-foreground mt-1">{t('kpiAvg3')}</span>
                  </StatsMetricCell>

                  <StatsMetricCell className="py-3.5">
                    <span className="text-2xl sm:text-3xl font-mono font-bold text-foreground tabular-nums">
                      {nakkaStats.firstNineAvg && nakkaStats.firstNineAvg > 0
                        ? nakkaStats.firstNineAvg.toFixed(2)
                        : '—'}
                    </span>
                    <span className="text-xs text-muted-foreground mt-1">{t('kpiFirst9')}</span>
                  </StatsMetricCell>

                  <StatsMetricCell className="py-3.5">
                    <span className="text-2xl sm:text-3xl font-mono font-bold text-foreground tabular-nums">
                      —
                    </span>
                    <span className="text-xs text-muted-foreground mt-1">{t('kpiMatchWin')}</span>
                  </StatsMetricCell>

                  <StatsMetricCell className="py-3.5">
                    <span className="text-2xl sm:text-3xl font-mono font-bold text-foreground tabular-nums">
                      —
                    </span>
                    <span className="text-xs text-muted-foreground mt-1">{t('kpiCheckoutPct')}</span>
                  </StatsMetricCell>

                  <StatsMetricCell className="py-3.5">
                    <span className="text-2xl sm:text-3xl font-mono font-bold text-foreground tabular-nums">
                      —
                    </span>
                    <span className="text-xs text-muted-foreground mt-1">{t('kpiAvgDartsLeg')}</span>
                  </StatsMetricCell>

                  <StatsMetricCell className="py-3.5">
                    <span className="text-2xl sm:text-3xl font-mono font-bold text-foreground tabular-nums">
                      {nakkaStats.oneEighties}
                    </span>
                    <span className="text-xs text-muted-foreground mt-1">{t('kpiMaximums')}</span>
                    {nakkaStats.highestFinish && nakkaStats.highestFinish > 0 && (
                      <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                        {t('highestCheckout')}: {nakkaStats.highestFinish}
                      </span>
                    )}
                  </StatsMetricCell>
                </StatsMetricGrid>
              )}

              {!hasSnapshotFallback && nakkaSyncState === 'loading' && (
                <div className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground">
                  <Spinner className="size-4 animate-spin text-primary shrink-0" />
                  <span>{t('nakkaSyncing')}</span>
                </div>
              )}
            </div>
          ) : filteredMatches.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-muted-foreground">{t('noFilteredStats')}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setFilter({
                    origin: 'all',
                    format: 'all',
                    period: 'all',
                    startingScore: 'all',
                    context: 'all',
                    opponent: 'all',
                    bucketRange: null,
                  })
                }
              >
                <RotateCcw className="size-3.5 shrink-0" />
                <span>{t('resetFilters')}</span>
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Mobile-First 2x3 -> Tablet 3x2 -> Desktop 6-Col Hairline-Divided KPI Matrix */}
              <StatsMetricGrid layout="kpi6">
                <StatsMetricCell className="py-3.5">
                  <span className="text-2xl sm:text-3xl font-mono font-bold text-primary tabular-nums">
                    {aggStats.totalDarts > 0
                      ? aggStats.threeDartAvg.toFixed(2)
                      : nakkaStats?.threeDartAvg && filter.origin !== 'dartify'
                      ? nakkaStats.threeDartAvg.toFixed(2)
                      : '—'}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1">
                    {t('kpiAvg3')}
                  </span>
                  <div className="min-h-[16px] flex items-center justify-center">
                    {renderDelta(deltas.threeDartAvg)}
                  </div>
                </StatsMetricCell>

                <StatsMetricCell className="py-3.5">
                  <span className="text-2xl sm:text-3xl font-mono font-bold text-foreground tabular-nums">
                    {aggStats.firstNineAvg !== null
                      ? aggStats.firstNineAvg.toFixed(2)
                      : '—'}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1">
                    {t('kpiFirst9')}
                  </span>
                  <div className="min-h-[16px] flex items-center justify-center">
                    {renderDelta(deltas.firstNineAvg)}
                  </div>
                </StatsMetricCell>

                <StatsMetricCell className="py-3.5">
                  <span className="text-2xl sm:text-3xl font-mono font-bold text-foreground tabular-nums">
                    {aggStats.matchWinRate.toFixed(0)}%
                  </span>
                  <span className="text-xs text-muted-foreground mt-1">
                    {t('kpiMatchWin')}
                  </span>
                  <div className="min-h-[16px] flex items-center justify-center">
                    <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                      {aggStats.wins}W–{aggStats.losses}L
                    </span>
                  </div>
                </StatsMetricCell>

                <StatsMetricCell className="py-3.5">
                  <span className="text-2xl sm:text-3xl font-mono font-bold text-foreground tabular-nums">
                    {aggStats.doublesAttempts > 0
                      ? `${aggStats.checkoutRate.toFixed(1)}%`
                      : '—'}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1">
                    {t('kpiCheckoutPct')}
                  </span>
                  <div className="min-h-[16px] flex items-center justify-center">
                    {renderDelta(deltas.checkoutRate, false, '%')}
                  </div>
                </StatsMetricCell>

                <StatsMetricCell className="py-3.5">
                  <span className="text-2xl sm:text-3xl font-mono font-bold text-foreground tabular-nums">
                    {aggStats.averageWinningDarts !== null
                      ? aggStats.averageWinningDarts.toFixed(1)
                      : '—'}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1">
                    {t('kpiAvgDartsLeg')}
                  </span>
                  <div className="min-h-[16px] flex items-center justify-center">
                    {renderDelta(deltas.averageWinningDarts, true)}
                  </div>
                </StatsMetricCell>

                <StatsMetricCell className="py-3.5">
                  <span className="text-2xl sm:text-3xl font-mono font-bold text-foreground tabular-nums">
                    {aggStats.oneEightiesCount}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1">
                    {t('kpiMaximums')}
                  </span>
                  <div className="min-h-[16px] flex items-center justify-center">
                    {aggStats.highestFinish > 0 && (
                      <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                        {t('highestCheckout')}: {aggStats.highestFinish}
                      </span>
                    )}
                  </div>
                </StatsMetricCell>
              </StatsMetricGrid>

              {/* Clean Footer Summary Strip */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted-foreground min-h-[20px]">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono">
                  {aggStats.totalDarts > 0 && (
                    <span>
                      {t('oneDartAvgNote', {
                        oneDart: aggStats.oneDartAvg.toFixed(2),
                        visits: aggStats.totalVisits,
                      })}
                    </span>
                  )}
                  {aggStats.dartifyMatchesCount > 0 && aggStats.nakkaMatchesCount > 0 && (
                    <span>
                      {t('originComparisonSummary', {
                        dartifyAvg:
                          aggStats.dartifyAvg !== null
                            ? aggStats.dartifyAvg.toFixed(2)
                            : '—',
                        dartifyCount: aggStats.dartifyMatchesCount,
                        nakkaAvg:
                          aggStats.nakkaAvg !== null ? aggStats.nakkaAvg.toFixed(2) : '—',
                        nakkaCount: aggStats.nakkaMatchesCount,
                      })}
                    </span>
                  )}
                </div>

                {filter.origin !== 'nakka' && stats.totalTournaments > 0 && (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono">
                    <span>
                      {t('tournamentsPlayed', { count: stats.totalTournaments })}
                    </span>
                    {stats.tournamentsWon > 0 && (
                      <span>
                        · {stats.tournamentsWon} {t('firstPlaces')}
                      </span>
                    )}
                    {stats.podiumsCount > 0 && (
                      <span>
                        · {stats.podiumsCount} {t('podiums')}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {filteredMatches.length > 0 && (
        <>
          {/* CARD 2: Interactive Performance Trajectory */}
          <Card>
            <CardHeader className="p-4 sm:p-6 pb-3 sm:pb-4 border-b border-border/40">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="size-4 shrink-0 text-primary" />
                  <CardTitle className="text-base">{t('trendSectionTitle')}</CardTitle>
                </div>

                {/* Mobile (< sm): Clean Labeled 2-Col Selects (Zero Pill Cramping) */}
                <div className="grid grid-cols-2 gap-2.5 sm:hidden">
                  <div className="space-y-1">
                    <span className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                      {t('resolutionLabel')}
                    </span>
                    <Select
                      value={trendResolution}
                      onValueChange={(v) => setTrendResolution(v as TrendResolution)}
                    >
                      <SelectTrigger className="h-8 w-full text-xs px-2.5">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="match">{t('resolutionMatch')}</SelectItem>
                        <SelectItem value="leg">{t('resolutionLeg')}</SelectItem>
                        <SelectItem value="day">{t('resolutionDay')}</SelectItem>
                        <SelectItem value="week">{t('resolutionWeek')}</SelectItem>
                        <SelectItem value="month">{t('resolutionMonth')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <span className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                      {t('metricLabel')}
                    </span>
                    <Select
                      value={trendMetric}
                      onValueChange={(v) => setTrendMetric(v as TrendMetricKey)}
                    >
                      <SelectTrigger className="h-8 w-full text-xs px-2.5">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="avg">{t('metricAvg')}</SelectItem>
                        <SelectItem value="f9">{t('metricF9')}</SelectItem>
                        <SelectItem value="co">{t('metricCo')}</SelectItem>
                        <SelectItem value="dpl">{t('metricDpl')}</SelectItem>
                        <SelectItem value="t80">{t('metric180')}</SelectItem>
                        <SelectItem value="legwin">{t('metricLegWin')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Desktop/Tablet (sm+): Inline Resolution Pills + Metric Select */}
                <div className="hidden sm:flex flex-wrap items-center gap-2.5">
                  <Tabs
                    value={trendResolution}
                    onValueChange={(v) => setTrendResolution(v as TrendResolution)}
                  >
                    <TabsList variant="default" size="sm" className="inline-flex">
                      <TabsTrigger value="match" className="h-8 text-xs">
                        {t('resolutionMatch')}
                      </TabsTrigger>
                      <TabsTrigger value="leg" className="h-8 text-xs">
                        {t('resolutionLeg')}
                      </TabsTrigger>
                      <TabsTrigger value="day" className="h-8 text-xs">
                        {t('resolutionDay')}
                      </TabsTrigger>
                      <TabsTrigger value="week" className="h-8 text-xs">
                        {t('resolutionWeek')}
                      </TabsTrigger>
                      <TabsTrigger value="month" className="h-8 text-xs">
                        {t('resolutionMonth')}
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>

                  <Select
                    value={trendMetric}
                    onValueChange={(v) => setTrendMetric(v as TrendMetricKey)}
                  >
                    <SelectTrigger className="h-8 w-[172px] text-xs px-2.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="avg">{t('metricAvg')}</SelectItem>
                      <SelectItem value="f9">{t('metricF9')}</SelectItem>
                      <SelectItem value="co">{t('metricCo')}</SelectItem>
                      <SelectItem value="dpl">{t('metricDpl')}</SelectItem>
                      <SelectItem value="t80">{t('metric180')}</SelectItem>
                      <SelectItem value="legwin">{t('metricLegWin')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-4 sm:p-6 pt-4 sm:pt-5">
              <PlayerTrendChartSvg
                series={trendSeries}
                metric={trendMetric}
                resolution={trendResolution}
                activeBucketStart={filter.bucketRange?.start ?? null}
                activeRange={filter.bucketRange ?? null}
                onPointClick={handlePointClick}
                onRangeSelect={handleRangeSelect}
                locale={locale}
                labels={{
                  noData: t('chartNoData'),
                  seriesLabel:
                    trendMetric === 'avg'
                      ? t('metricAvg')
                      : trendMetric === 'f9'
                      ? t('metricF9')
                      : trendMetric === 'co'
                      ? t('metricCo')
                      : trendMetric === 'dpl'
                      ? t('metricDpl')
                      : trendMetric === 't80'
                      ? t('metric180')
                      : t('metricLegWin'),
                  movingAvgLabel: t('chartMovingAvg'),
                  baselineLabel: t('chartBaseline'),
                  vsPrefix: t('vsPrefix'),
                  winTag: t('winShort'),
                  lossTag: t('lossShort'),
                  matchesInBucket: (count) => t('chartMatchesInBucket', { count }),
                  rangePointsInSelection: (count) => t('chartRangeLegs', { count }),
                  rangeAvgLabel: t('chartRangeAvg'),
                  rangeMinMaxLabel: t('chartRangeMinMax'),
                  clickBucketHint: t('chartClickBucketHint'),
                  clickMatchHint: t('chartClickMatchHint'),
                  clearBucket: t('clearBucket'),
                  inspectPointAction: t('inspectPointAction'),
                  filterPeriodAction: t('filterPeriodAction'),
                }}
              />
            </CardContent>
          </Card>

          {/* CARD 3: Detailed Analytics Breakdown (Progressive Disclosure Tabs) */}
          <Card>
            <CardHeader className="p-4 sm:p-6 pb-0 sm:pb-0 space-y-3">
              <div className="flex items-center gap-2">
                <Layers className="size-4 shrink-0 text-primary" />
                <CardTitle className="text-base">{t('breakdownSectionTitle')}</CardTitle>
              </div>

              <Tabs
                value={deepTab}
                onValueChange={(v) => setDeepTab(v as DeepSectionTab)}
              >
                <TabsList
                  variant="line"
                  className="w-full justify-start overflow-x-auto no-scrollbar"
                >
                  <TabsTrigger value="scoring">{t('tabScoring')}</TabsTrigger>
                  <TabsTrigger value="finishing">
                    <span>{t('tabFinishing')}</span>
                    {aggStats.tonPlusFinishesCount > 0 && (
                      <TabsBadge>{aggStats.tonPlusFinishesCount}</TabsBadge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="opponents">
                    <span>{t('tabOpponents')}</span>
                    {aggStats.opponents.length > 0 && (
                      <TabsBadge>{aggStats.opponents.length}</TabsBadge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="records">{t('tabRecords')}</TabsTrigger>
                  <TabsTrigger value="matches">
                    <span>{t('tabMatches')}</span>
                    <TabsBadge>{filteredMatches.length}</TabsBadge>
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </CardHeader>

            <CardContent className="p-4 sm:p-6 pt-5 sm:pt-6">
              {deepTab === 'scoring' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
                  <ScoringHistogramSection
                    scoreBands={aggStats.scoreBands}
                    oneHundredsCount={aggStats.oneHundredsCount}
                    oneFortiesCount={aggStats.oneFortiesCount}
                    oneEightiesCount={aggStats.oneEightiesCount}
                    totalVisits={aggStats.totalVisits}
                    labels={{
                      title: t('histogramTitle'),
                      subtitle: t('histogramSubtitle'),
                      totalVisits: t('totalVisitsLabel'),
                      oneHundredsLabel: t('oneHundredsLabel'),
                      oneFortiesLabel: t('oneFortiesLabel'),
                      oneEightiesLabel: t('oneEightiesLabel'),
                      noData: t('noHistogramData'),
                    }}
                  />

                  <LegPacingSection
                    bestLegDarts={aggStats.bestLegDarts}
                    averageWinningDarts={aggStats.averageWinningDarts}
                    worstLegDarts={aggStats.worstLegDarts}
                    winning501LegsCount={aggStats.winning501LegsCount}
                    legSpeedBrackets={aggStats.legSpeedBrackets}
                    holdRate={aggStats.holdRate}
                    firstThrowWon={aggStats.firstThrowWon}
                    firstThrowLegs={aggStats.firstThrowLegs}
                    breakRate={aggStats.breakRate}
                    secondThrowWon={aggStats.secondThrowWon}
                    secondThrowLegs={aggStats.secondThrowLegs}
                    decidingLegWinRate={aggStats.decidingLegWinRate}
                    decidingLegsWon={aggStats.decidingLegsWon}
                    decidingLegsPlayed={aggStats.decidingLegsPlayed}
                    scoringVsFinishingDelta={aggStats.scoringVsFinishingDelta}
                    labels={{
                      title: t('pacingTitle'),
                      subtitle: t('pacingSubtitle'),
                      bestLeg: t('bestLegLabel'),
                      avgLeg: t('avgLegLabel'),
                      worstLeg: t('worstLegLabel'),
                      dartsUnit: t('dartsShort'),
                      holdRateLabel: t('holdRateLabel'),
                      breakRateLabel: t('breakRateLabel'),
                      decidingLegsLabel: t('decidingLegsLabel'),
                      firstNineDeltaLabel: t('firstNineDeltaLabel'),
                      noData: t('noPacingData'),
                    }}
                  />
                </div>
              )}

              {deepTab === 'finishing' && (
                <FinishingMatrixSection
                  highestFinish={aggStats.highestFinish}
                  checkoutRate={aggStats.checkoutRate}
                  doublesHit={aggStats.doublesHit}
                  doublesAttempts={aggStats.doublesAttempts}
                  tonPlusFinishesCount={aggStats.tonPlusFinishesCount}
                  finishRanges={aggStats.finishRanges}
                  highFinishesLog={aggStats.highFinishesLog}
                  onInspectMatch={(matchId) => setInspectedMatchId(matchId)}
                  locale={locale}
                  labels={{
                    title: t('finishingMatrixTitle'),
                    highestFinish: t('finishingHighest'),
                    checkoutRate: t('finishingCheckoutPct'),
                    doublesHitAtt: t('finishingDoublesRatio'),
                    tonPlusFinishes: t('finishingTonPlusCount'),
                    rangeMatrixTitle: t('finishingMatrixTitle'),
                    range2_40: t('range2_40'),
                    range41_80: t('range41_80'),
                    range81_120: t('range81_120'),
                    range121_170: t('range121_170'),
                    highFinishesTitle: t('highFinishesTitle'),
                    noHighFinishes: t('noHighFinishes'),
                    casualMatch: t('casualMatch'),
                    vsPrefix: t('vsPrefix'),
                    inspectMatch: t('inspectMatch'),
                  }}
                />
              )}

              {deepTab === 'opponents' && (
                <OpponentsLeaderboardSection
                  opponents={aggStats.opponents}
                  activeOpponentKey={filter.opponent}
                  onSelectOpponent={(key) =>
                    setFilter((prev) => ({ ...prev, opponent: key }))
                  }
                  labels={{
                    title: t('opponentsTitle'),
                    subtitle: t('opponentsSubtitle'),
                    opponentCol: t('colOpponent'),
                    recordCol: t('colRecord'),
                    winPctCol: t('colWinPct'),
                    legsCol: t('colLegs'),
                    myAvgCol: t('colMyAvg'),
                    oppAvgCol: t('colOppAvg'),
                    highFinishCol: t('colHighFinish'),
                    filterAction: t('filterOpponentBtn'),
                    filteredActive: t('filteredOpponentActive'),
                    noOpponents: t('noOpponents'),
                  }}
                />
              )}

              {deepTab === 'records' && (
                <RecordsMilestonesSection
                  records={aggStats.records}
                  milestones={aggStats.milestones}
                  onInspectMatch={(matchId) => setInspectedMatchId(matchId)}
                  locale={locale}
                  labels={{
                    recordsTitle: t('recordsTitle'),
                    milestonesTitle: t('milestonesTitle'),
                    bestMatchAvg: t('recordBestMatchAvg'),
                    bestMatchF9: t('recordBestMatchF9'),
                    bestLegDarts: t('recordBestLeg'),
                    highestFinish: t('recordHighestFinish'),
                    most180sInMatch: t('recordMost180s'),
                    longestMatchWinStreak: t('recordWinStreakMatches'),
                    longestLegWinStreak: t('recordWinStreakLegs'),
                    currentStreak: t('currentStreakLabel'),
                    streakWins: (count) => t('streakWins', { count }),
                    streakLosses: (count) => t('streakLosses', { count }),
                    dartsSuffix: t('dartsFullUnit'),
                    matchesSuffix: t('matchesFullUnit'),
                    legsSuffix: t('legsFullUnit'),
                    vsPrefix: t('vsPrefix'),
                    inspectMatch: t('inspectMatch'),
                    milestoneFirstMatch: t('milestoneFirstMatch'),
                    milestoneFirst180: t('milestoneFirst180'),
                    milestoneFirstTonFinish: t('milestoneFirstTonFinish'),
                    milestoneFirst170: t('milestoneFirst170'),
                    milestoneFirst12Darter: t('milestoneFirst12Darter'),
                    milestoneLocked: t('milestoneLocked'),
                    milestoneMatchNumber: (num) => t('milestoneMatchNumber', { num }),
                  }}
                />
              )}

              {deepTab === 'matches' && (
                <MatchHistorySection
                  matches={filteredMatches}
                  onInspectMatch={(matchId) => setInspectedMatchId(matchId)}
                  locale={locale}
                  labels={{
                    title: t('matchLogTitle'),
                    searchPlaceholder: t('matchSearchPlaceholder'),
                    casualMatch: t('casualMatch'),
                    vsPrefix: t('vsPrefix'),
                    winShort: t('winShort'),
                    lossShort: t('lossShort'),
                    drawShort: t('drawShort'),
                    originDartify: t('originBadgeDartify'),
                    originNakka: t('originBadgeNakka'),
                    avgShort: t('avgShort'),
                    coShort: t('coShort'),
                    inspectMatch: t('inspectMatch'),
                    showMore: (remaining) => t('showMoreMatches', { count: remaining }),
                    noMatches: t('noMatchesLog'),
                  }}
                />
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Match Detail Inspection Modal */}
      <MatchDetailDialog
        match={inspectedMatch}
        open={inspectedMatch !== null}
        onOpenChange={(open) => {
          if (!open) setInspectedMatchId(null);
        }}
        locale={locale}
        labels={{
          titleVs: (opponent) => t('matchModalTitle', { opponent }),
          casualMatch: t('casualMatch'),
          winLabel: t('winLabel'),
          lossLabel: t('lossLabel'),
          drawLabel: t('drawLabel'),
          originDartify: t('originBadgeDartify'),
          originNakka: t('originBadgeNakka'),
          threeDartAvg: t('kpiAvg3'),
          opponentAvg: t('matchModalOppAvg'),
          firstNineAvg: t('kpiFirst9'),
          highestCheckout: t('highestCheckout'),
          checkoutPct: t('kpiCheckoutPct'),
          powerScores: t('matchModalPowerScores'),
          legsTitle: t('matchModalLegsTitle'),
          legColumn: t('colLeg'),
          starterColumn: t('colStarter'),
          starterMe: t('starterMe'),
          starterOpponent: t('starterOpponent'),
          starterUnknown: t('starterUnknown'),
          outcomeColumn: t('colOutcome'),
          wonLeg: t('wonLeg'),
          lostLeg: t('lostLeg'),
          dartsColumn: t('colDarts'),
          avgColumn: t('colAvg'),
          checkoutColumn: t('colCheckout'),
          noLegsData: t('noLegsData'),
        }}
      />
    </div>
  );
}

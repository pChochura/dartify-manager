'use client';

import React, { useMemo, useState } from 'react';
import { Trophy, Target, Flame } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/EmptyState';
import {
  calculatePlayerCareerStats,
  type PlayerCareerStats,
  type PlayerTournamentSummary,
  type PlayerMatchRecord,
} from '@/domain/player/stats';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

interface Props {
  stats: PlayerCareerStats;
  tournaments?: PlayerTournamentSummary[];
  matches?: PlayerMatchRecord[];
}

export function PlayerStatsTab({ stats: initialStats, tournaments = [], matches = [] }: Props) {
  const t = useTranslations('PlayerDashboard');

  const [formatFilter, setFormatFilter] = useState<'all' | 'singles' | 'doubles'>('all');
  const [periodFilter, setPeriodFilter] = useState<'all' | 'year' | 'month'>('all');

  const stats = useMemo(() => {
    if (tournaments.length === 0 && matches.length === 0) return initialStats;
    if (formatFilter === 'all' && periodFilter === 'all') return initialStats;

    const now = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const currentYear = new Date().getFullYear();

    const filteredMatches = matches.filter((m) => {
      if (formatFilter === 'singles' && m.teamFormat === 'doubles') return false;
      if (formatFilter === 'doubles' && m.teamFormat !== 'doubles') return false;

      if (periodFilter === 'month') {
        const matchTime = new Date(m.createdAt).getTime();
        if (now - matchTime > thirtyDaysMs) return false;
      } else if (periodFilter === 'year') {
        const matchYear = new Date(m.createdAt).getFullYear();
        if (matchYear !== currentYear) return false;
      }
      return true;
    });

    const filteredTournaments = tournaments.filter((tItem) => {
      if (formatFilter === 'singles' && tItem.teamFormat === 'doubles') return false;
      if (formatFilter === 'doubles' && tItem.teamFormat !== 'doubles') return false;

      if (periodFilter === 'month') {
        const tTime = new Date(tItem.startsAt || tItem.joinedAt).getTime();
        if (now - tTime > thirtyDaysMs) return false;
      } else if (periodFilter === 'year') {
        const tYear = new Date(tItem.startsAt || tItem.joinedAt).getFullYear();
        if (tYear !== currentYear) return false;
      }
      return true;
    });

    return calculatePlayerCareerStats(filteredTournaments, filteredMatches);
  }, [initialStats, tournaments, matches, formatFilter, periodFilter]);

  const hasData = stats.totalMatches > 0 || stats.totalTournaments > 0;

  const ratioItems = [
    {
      icon: Target,
      iconColor: 'text-muted-foreground',
      label: t('stats.winRate'),
      value: `${stats.matchWinRate}%`,
      valueColor: 'text-foreground',
      subtext: `${stats.matchesWon}W - ${stats.matchesLost}L (${stats.totalMatches} ${t('stats.matches')})`,
    },
    {
      icon: Flame,
      iconColor: 'text-muted-foreground',
      label: t('stats.overallAvg'),
      value: stats.overallThreeDartAvg,
      valueColor: 'text-foreground',
      subtext: t('stats.pointsPer3Darts'),
    },
    {
      icon: Target,
      iconColor: 'text-muted-foreground',
      label: t('stats.doubleAccuracy'),
      value: `${stats.doublePercentage}%`,
      valueColor: 'text-foreground',
      subtext: t('stats.doubleAccuracyDesc'),
    },
    {
      icon: Trophy,
      iconColor: 'text-muted-foreground',
      label: t('stats.tournamentsWon'),
      value: stats.tournamentsWon,
      valueColor: 'text-foreground',
      subtext: t('stats.tournamentsPlayed', { count: stats.totalTournaments }),
    },
    {
      icon: Target,
      iconColor: 'text-muted-foreground',
      label: t('stats.legsRecord'),
      value: `${stats.legWinRate}%`,
      valueColor: 'text-foreground',
      subtext: `${stats.totalLegsWon}W - ${stats.totalLegsLost}L`,
    },
    {
      icon: Trophy,
      iconColor: 'text-muted-foreground',
      label: t('stats.podiums'),
      value: stats.podiumsCount,
      valueColor: 'text-foreground',
      subtext: `${stats.tournamentsWon}x ${t('stats.firstPlaces')}`,
    },
  ];

  const milestoneItems = [
    {
      label: '180s',
      value: stats.total180s,
      desc: t('stats.maximums'),
      color: 'text-amber-600 dark:text-amber-400',
    },
    {
      label: '140+',
      value: stats.total140Plus,
      desc: t('stats.highScores'),
      color: 'text-foreground',
    },
    {
      label: '100+',
      value: stats.total100Plus,
      desc: t('stats.tons'),
      color: 'text-foreground',
    },
    {
      label: t('stats.highestCheckout'),
      value: stats.highestCheckout > 0 ? stats.highestCheckout : '-',
      desc: t('stats.highCheckoutLabel'),
      color: 'text-primary',
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* 0. Filter Bar: Format & Period (Tier 2 Unboxed Card Pills) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl border border-border/40 bg-card/20">
        {/* Format Selector */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mr-1">
            {t('stats.filterFormatLabel')}:
          </span>
          {[
            { id: 'all', label: t('stats.filterAll') },
            { id: 'singles', label: t('stats.filterSingles') },
            { id: 'doubles', label: t('stats.filterDoubles') },
          ].map((item) => (
            <Button
              key={item.id}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFormatFilter(item.id as typeof formatFilter)}
              className={cn(
                'h-8 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer',
                formatFilter === item.id
                  ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                  : 'border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
              )}
            >
              {item.label}
            </Button>
          ))}
        </div>

        {/* Period Selector */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mr-1">
            {t('stats.filterPeriodLabel')}:
          </span>
          {[
            { id: 'all', label: t('stats.filterAllTime') },
            { id: 'year', label: t('stats.filterThisYear') },
            { id: 'month', label: t('stats.filterLast30Days') },
          ].map((item) => (
            <Button
              key={item.id}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPeriodFilter(item.id as typeof periodFilter)}
              className={cn(
                'h-8 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer',
                periodFilter === item.id
                  ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                  : 'border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
              )}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </div>

      {!hasData ? (
        <EmptyState
          icon={<Target />}
          title={t('stats.noFilteredStats')}
        />
      ) : (
        <>
          {/* 1. Career Highlights Table */}
          <section className="flex flex-col gap-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Target className="size-4 text-primary" />
              <span>{t('stats.highlightsTitle')}</span>
            </h3>

            <div className="rounded-2xl border border-border/40 bg-card/40 overflow-hidden divide-y divide-border/30">
              <div className="grid grid-cols-12 px-4 py-2.5 bg-muted/20 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <span className="col-span-5 sm:col-span-4">{t('stats.metricHeader')}</span>
                <span className="col-span-3 sm:col-span-3 text-right">{t('stats.valueHeader')}</span>
                <span className="col-span-4 sm:col-span-5 text-right sm:text-left sm:pl-6">{t('stats.detailsHeader')}</span>
              </div>

              {ratioItems.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-12 px-4 py-3 items-center hover:bg-muted/10 transition-colors"
                  >
                    <div className="col-span-5 sm:col-span-4 flex items-center gap-2.5 min-w-0 pr-2">
                      <Icon className={cn('size-4 shrink-0', item.iconColor)} />
                      <span className="text-xs sm:text-sm font-semibold text-foreground truncate">
                        {item.label}
                      </span>
                    </div>

                    <div className="col-span-3 sm:col-span-3 text-right font-mono text-sm sm:text-base font-black truncate">
                      <span className={item.valueColor}>{item.value}</span>
                    </div>

                    <div className="col-span-4 sm:col-span-5 text-right sm:text-left sm:pl-6 truncate text-xs text-muted-foreground">
                      {item.subtext}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. Milestones Grid */}
          <section className="flex flex-col gap-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Flame className="size-4 text-amber-500" />
              <span>{t('stats.scoringMilestones')}</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {milestoneItems.map((m, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-border/40 bg-card/40 p-4 flex flex-col justify-between"
                >
                  <span className="text-xs font-bold text-muted-foreground tracking-wider uppercase">
                    {m.label}
                  </span>
                  <div className="my-2">
                    <span className={cn('text-2xl sm:text-3xl font-black font-mono', m.color)}>
                      {m.value}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground truncate">
                    {m.desc}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

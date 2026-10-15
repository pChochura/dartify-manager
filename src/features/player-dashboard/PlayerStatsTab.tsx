'use client';

import { Trophy, Target, Flame, Zap, Crosshair } from 'lucide-react';
import type { PlayerCareerStats } from '@/domain/player/stats';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

interface Props {
  stats: PlayerCareerStats;
}

export function PlayerStatsTab({ stats }: Props) {
  const t = useTranslations('PlayerDashboard');

  const ratioItems = [
    {
      icon: Target,
      iconColor: 'text-primary',
      label: t('stats.winRate'),
      value: `${stats.matchWinRate}%`,
      valueColor: 'text-primary',
      subtext: `${stats.matchesWon}W - ${stats.matchesLost}L (${stats.totalMatches} ${t('stats.matches')})`,
    },
    {
      icon: Flame,
      iconColor: 'text-rose-500',
      label: t('stats.overallAvg'),
      value: stats.overallThreeDartAvg,
      valueColor: 'text-foreground',
      subtext: t('stats.pointsPer3Darts'),
    },
    {
      icon: Crosshair,
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      label: t('stats.legsRecord'),
      value: `${stats.legWinRate}%`,
      valueColor: 'text-foreground',
      subtext: `${stats.totalLegsWon}W - ${stats.totalLegsLost}L`,
    },
    {
      icon: Trophy,
      iconColor: 'text-amber-500 dark:text-amber-400',
      label: t('stats.podiums'),
      value: stats.podiumsCount,
      valueColor: 'text-amber-600 dark:text-amber-400',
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
      {/* 1. Core Match & Tournament Ratios - Unified Divided Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rounded-xl border border-border/40 bg-card/10 overflow-hidden">
        {ratioItems.map((item, idx) => (
          <div
            key={item.label}
            className={cn(
              'flex flex-col justify-between p-4 sm:p-5',
              // Mobile (1 col): top border on all items after first
              idx > 0 && 'border-t border-border/40',
              // Tablet / Shrunk (2 cols): horizontal divider between row 1 and row 2
              idx < 2 ? 'sm:border-t-0' : 'sm:border-t sm:border-border/40',
              // Tablet / Shrunk (2 cols): vertical divider between col 0 and col 1
              idx % 2 === 0 ? 'sm:border-r sm:border-border/40' : 'sm:border-r-0',
              // Desktop (4 cols): no horizontal divider (single row)
              'lg:border-t-0',
              // Desktop (4 cols): vertical divider between columns
              idx < 3 ? 'lg:border-r lg:border-border/40' : 'lg:border-r-0'
            )}
          >
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <item.icon className={cn('size-3.5', item.iconColor)} />
              <span>{item.label}</span>
            </span>
            <div className="mt-3 flex flex-col">
              <span className={cn('font-mono tabular-nums text-2xl sm:text-3xl font-black', item.valueColor)}>
                {item.value}
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5">
                {item.subtext}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* 2. Scoring Milestones Section */}
      <section className="flex flex-col gap-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
          <Zap className="size-4 text-primary" />
          <span>{t('stats.scoringMilestones')}</span>
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 rounded-xl border border-border/40 bg-card/10 overflow-hidden">
          {milestoneItems.map((item, idx) => (
            <div
              key={item.label}
              className={cn(
                'flex flex-col items-center justify-center p-4 sm:p-5 text-center',
                // When space is shrunk (2 cols): horizontal divider between row 1 and row 2
                idx >= 2 ? 'border-t border-border/40 sm:border-t-0' : 'border-t-0',
                // When space is shrunk (2 cols): vertical divider between col 0 and col 1
                idx % 2 === 0 ? 'border-r border-border/40' : 'border-r-0',
                // When desktop / wide (4 cols): vertical divider between columns
                idx < 3 ? 'sm:border-r sm:border-border/40' : 'sm:border-r-0'
              )}
            >
              <span className={cn('text-xs font-bold uppercase tracking-widest', item.color)}>
                {item.label}
              </span>
              <span className={cn('font-mono tabular-nums text-2xl sm:text-3xl font-black mt-1', item.color)}>
                {item.value}
              </span>
              <span className="text-[10px] sm:text-xs text-muted-foreground mt-0.5">
                {item.desc}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

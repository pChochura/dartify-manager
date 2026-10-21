'use client';

import { Trophy, Target, Flame, Zap } from '@/components/icons';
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
      {/* 1. Career Highlights Table */}
      <section className="flex flex-col gap-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
          <Target className="size-4 text-primary" />
          <span>{t('stats.highlightsTitle')}</span>
        </h3>

        <div className="w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] min-w-0 -mx-4 sm:w-full sm:max-w-full sm:mx-0 rounded-none sm:rounded-2xl border-x-0 sm:border-x border-y sm:border border-border/40 bg-card/10 overflow-hidden">
          <div className="overflow-x-auto stylized-scrollbar">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-border/40 bg-muted/10 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                  <th className="py-3 px-4 sm:px-6">{t('stats.metricHeader')}</th>
                  <th className="py-3 px-4 sm:px-6 text-right sm:text-left">{t('stats.valueHeader')}</th>
                  <th className="py-3 px-4 sm:px-6 hidden sm:table-cell">{t('stats.detailsHeader')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {ratioItems.map((item) => (
                  <tr
                    key={item.label}
                    className="hover:bg-muted/10 transition-colors"
                  >
                    {/* Metric Name + Icon */}
                    <td className="py-3.5 px-4 sm:px-6">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <item.icon className={cn('size-4 shrink-0', item.iconColor)} />
                        <div className="flex flex-col min-w-0">
                          <span className="font-semibold text-foreground text-xs sm:text-sm truncate">
                            {item.label}
                          </span>
                          {/* Mobile-only subtext shown beneath label */}
                          <span className="text-[11px] text-muted-foreground sm:hidden mt-0.5 truncate">
                            {item.subtext}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Value */}
                    <td className="py-3.5 px-4 sm:px-6 text-right sm:text-left font-mono font-bold text-sm sm:text-base tabular-nums text-foreground whitespace-nowrap">
                      {item.value}
                    </td>

                    {/* Desktop Breakdown / Details */}
                    <td className="py-3.5 px-4 sm:px-6 hidden sm:table-cell text-xs text-muted-foreground">
                      {item.subtext}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 2. Scoring Milestones Section */}
      <section className="flex flex-col gap-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
          <Zap className="size-4 text-primary" />
          <span>{t('stats.scoringMilestones')}</span>
        </h3>

        <div className="w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] min-w-0 -mx-4 sm:w-full sm:max-w-full sm:mx-0 rounded-none sm:rounded-2xl border-x-0 sm:border-x border-y sm:border border-border/40 bg-card/10 overflow-hidden">
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border/30">
            {milestoneItems.map((item, idx) => (
              <div
                key={item.label}
                className={cn(
                  'flex flex-col items-center justify-center p-4 sm:p-5 text-center',
                  idx % 2 === 0 ? 'border-r border-border/30 sm:border-r-0' : ''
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
        </div>
      </section>
    </div>
  );
}

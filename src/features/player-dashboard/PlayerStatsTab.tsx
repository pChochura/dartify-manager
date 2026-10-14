'use client';

import { Trophy, Target, Flame, Zap, Crosshair } from 'lucide-react';
import type { PlayerCareerStats } from '@/domain/player/stats';
import { useTranslations } from 'next-intl';

interface Props {
  stats: PlayerCareerStats;
}

export function PlayerStatsTab({ stats }: Props) {
  const t = useTranslations('PlayerDashboard');

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Core Match & Tournament Ratios - Unified Divided Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rounded-xl border border-border/40 bg-card/10 overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-border/40">
        <div className="flex flex-col justify-between p-4 sm:p-5">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Target className="size-3.5 text-primary" />
            <span>{t('stats.winRate')}</span>
          </span>
          <div className="mt-3 flex flex-col">
            <span className="font-mono tabular-nums text-2xl sm:text-3xl font-black text-primary">
              {stats.matchWinRate}%
            </span>
            <span className="text-[11px] text-muted-foreground mt-0.5">
              {stats.matchesWon}W - {stats.matchesLost}L ({stats.totalMatches} {t('stats.matches')})
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between p-4 sm:p-5">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Flame className="size-3.5 text-rose-500" />
            <span>{t('stats.overallAvg')}</span>
          </span>
          <div className="mt-3 flex flex-col">
            <span className="font-mono tabular-nums text-2xl sm:text-3xl font-black text-foreground">
              {stats.overallThreeDartAvg}
            </span>
            <span className="text-[11px] text-muted-foreground mt-0.5">
              {t('stats.pointsPer3Darts')}
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between p-4 sm:p-5">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Crosshair className="size-3.5 text-emerald-400" />
            <span>{t('stats.legsRecord')}</span>
          </span>
          <div className="mt-3 flex flex-col">
            <span className="font-mono tabular-nums text-2xl sm:text-3xl font-black text-foreground">
              {stats.legWinRate}%
            </span>
            <span className="text-[11px] text-muted-foreground mt-0.5">
              {stats.totalLegsWon}W - {stats.totalLegsLost}L
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between p-4 sm:p-5">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Trophy className="size-3.5 text-amber-400" />
            <span>{t('stats.podiums')}</span>
          </span>
          <div className="mt-3 flex flex-col">
            <span className="font-mono tabular-nums text-2xl sm:text-3xl font-black text-amber-400">
              {stats.podiumsCount}
            </span>
            <span className="text-[11px] text-muted-foreground mt-0.5">
              {stats.tournamentsWon}x {t('stats.firstPlaces')}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Scoring Milestones Section */}
      <div className="rounded-xl border border-border/40 bg-card/10 overflow-hidden p-5 sm:p-6 flex flex-col gap-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
          <Zap className="size-4 text-primary" />
          <span>{t('stats.scoringMilestones')}</span>
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-border/40 rounded-lg border border-border/40 bg-background/30 overflow-hidden">
          <div className="flex flex-col items-center justify-center p-4 text-center">
            <span className="text-xs font-bold text-amber-400 uppercase tracking-widest">
              180s
            </span>
            <span className="font-mono tabular-nums text-2xl sm:text-3xl font-black text-amber-400 mt-1">
              {stats.total180s}
            </span>
            <span className="text-[10px] text-muted-foreground mt-0.5">
              {t('stats.maximums')}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center p-4 text-center">
            <span className="text-xs font-bold text-foreground uppercase tracking-widest">
              140+
            </span>
            <span className="font-mono tabular-nums text-2xl sm:text-3xl font-black text-foreground mt-1">
              {stats.total140Plus}
            </span>
            <span className="text-[10px] text-muted-foreground mt-0.5">
              {t('stats.highScores')}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center p-4 text-center">
            <span className="text-xs font-bold text-foreground uppercase tracking-widest">
              100+
            </span>
            <span className="font-mono tabular-nums text-2xl sm:text-3xl font-black text-foreground mt-1">
              {stats.total100Plus}
            </span>
            <span className="text-[10px] text-muted-foreground mt-0.5">
              {t('stats.tons')}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center p-4 text-center">
            <span className="text-xs font-bold text-primary uppercase tracking-widest">
              {t('stats.highestCheckout')}
            </span>
            <span className="font-mono tabular-nums text-2xl sm:text-3xl font-black text-primary mt-1">
              {stats.highestCheckout > 0 ? stats.highestCheckout : '-'}
            </span>
            <span className="text-[10px] text-muted-foreground mt-0.5">
              {t('stats.highCheckoutLabel')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import {
  Shield,
  Calendar,
  Trophy,
  Users,
  CheckCircle2,
  Lock,
  Flame,
} from '@/components/icons';
import { cn } from '@/lib/utils';
import type { ProposedRound, ScheduleCadence, PointsScheme } from '@/domain/league/types';
import { DEFAULT_POINTS_SCHEME } from '@/domain/league/types';

interface LeagueStructureVisualizerProps {
  name: string;
  seasonName: string;
  clubName?: string | null;
  allowGuests: boolean;
  requiresApproval: boolean;
  isPrivate: boolean;
  totalRounds: number;
  bestNRounds: number | null;
  qualificationCutoff: number | null;
  scheduleCadence: ScheduleCadence;
  proposedRounds: ProposedRound[];
  pointsScheme?: PointsScheme;
  t: (key: string, values?: Record<string, string | number>) => string;
  className?: string;
}

export function LeagueStructureVisualizer({
  name,
  seasonName,
  clubName,
  allowGuests,
  requiresApproval,
  isPrivate,
  totalRounds,
  bestNRounds,
  qualificationCutoff,
  scheduleCadence,
  proposedRounds,
  pointsScheme = DEFAULT_POINTS_SCHEME,
  t,
  className,
}: LeagueStructureVisualizerProps) {
  const effectiveBestN = bestNRounds ?? totalRounds;
  const winnerPoints = pointsScheme.placements?.winner ?? 25;
  const runnerUpPoints = pointsScheme.placements?.runner_up ?? 18;

  return (
    <div
      className={cn(
        'flex flex-col gap-5 rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-4 sm:p-5 shadow-xs lg:sticky lg:top-20',
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center gap-3">
        <Shield className="size-5 text-primary shrink-0" />
        <div className="flex flex-col min-w-0">
          <h3 className="text-sm font-bold tracking-tight text-foreground truncate">
            {name.trim() || t('previewLeagueTitle')}
          </h3>
          <p className="text-xs text-muted-foreground truncate">
            {seasonName.trim() || t('previewSeasonDefault')} • {clubName || t('independentLeague')}
          </p>
        </div>
      </div>

      {/* Pacing Quick Metrics - Single Divided Strip matching Design System */}
      <div className="grid grid-cols-4 divide-x divide-border/40 border-y border-border/40 py-2.5">
        <div className="flex flex-col items-center justify-center text-center p-1.5 min-w-0">
          <div className="flex items-center gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <Calendar className="size-3.5 text-muted-foreground shrink-0" />
            <span className="truncate">{t('metricRounds')}</span>
          </div>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground mt-0.5">
            {totalRounds}
          </span>
        </div>

        <div className="flex flex-col items-center justify-center text-center p-1.5 min-w-0">
          <div className="flex items-center gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <Trophy className="size-3.5 text-muted-foreground shrink-0" />
            <span className="truncate">{t('metricCounted')}</span>
          </div>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground mt-0.5">
            {effectiveBestN} / {totalRounds}
          </span>
        </div>

        <div className="flex flex-col items-center justify-center text-center p-1.5 min-w-0">
          <div className="flex items-center gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <Users className="size-3.5 text-muted-foreground shrink-0" />
            <span className="truncate">{t('metricPlayoffs')}</span>
          </div>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
            {qualificationCutoff ? `Top ${qualificationCutoff}` : '—'}
          </span>
        </div>

        <div className="flex flex-col items-center justify-center text-center p-1.5 min-w-0">
          <div className="flex items-center gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <Flame className="size-3.5 text-muted-foreground shrink-0" />
            <span className="truncate">{t('metricWinner')}</span>
          </div>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground mt-0.5">
            {winnerPoints} pt
          </span>
        </div>
      </div>

      {/* Badges Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border font-mono',
            allowGuests
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
              : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20'
          )}
        >
          {allowGuests ? <CheckCircle2 className="size-3" /> : <Lock className="size-3" />}
          <span>{allowGuests ? t('guestsWelcomeBadge') : t('membersOnlyBadge')}</span>
        </span>

        {requiresApproval && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20 font-mono">
            {t('approvalRequiredBadge')}
          </span>
        )}

        {isPrivate && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border bg-muted/40 text-muted-foreground border-border/60 font-mono">
            <Lock className="size-3" />
            <span>{t('privateLeagueBadge')}</span>
          </span>
        )}

        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border bg-muted/30 text-foreground/80 border-border/40 font-mono capitalize">
          {scheduleCadence === 'weekly' ? t('cadenceWeekly') : scheduleCadence === 'biweekly' ? t('cadenceBiweekly') : t('cadenceCustom')}
        </span>
      </div>

      {/* Points Summary */}
      <div className="flex flex-col gap-2 rounded-xl border border-border/40 bg-muted/15 p-3">
        <div className="flex items-center justify-between text-xs font-semibold text-foreground">
          <span>{t('pointsSchemeSummary')}</span>
          <span className="text-muted-foreground font-mono text-[11px]">
            1st: {winnerPoints}p • 2nd: {runnerUpPoints}p
          </span>
        </div>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          {bestNRounds && bestNRounds < totalRounds
            ? t('dropRuleExplanation', { best: bestNRounds, total: totalRounds })
            : t('allRoundsCountExplanation')}
        </p>
      </div>

      {/* Proposed Rounds Timeline Preview */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('proposedRoundsTitle')} ({proposedRounds.length})
          </span>
        </div>

        <div className="flex flex-col gap-1.5 max-h-[260px] overflow-y-auto pr-1">
          {proposedRounds.map((rnd) => {
            const formattedDate = rnd.date ? new Date(rnd.date).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }) : t('dateToBeAnnounced');

            const isCutlineRound = rnd.roundNumber === totalRounds;

            return (
              <div
                key={rnd.roundNumber}
                className={cn(
                  'flex items-center justify-between gap-3 px-3 py-2 rounded-xl border text-xs transition-colors',
                  isCutlineRound
                    ? 'border-emerald-500/40 bg-emerald-500/5 text-emerald-900 dark:text-emerald-100 font-semibold'
                    : 'border-border/40 bg-card/40 text-foreground'
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-muted-foreground w-6 shrink-0">
                    #{rnd.roundNumber}
                  </span>
                  <span className="truncate">{rnd.name}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 text-muted-foreground font-mono text-[11px]">
                  <Calendar className="size-3" />
                  <span>{formattedDate}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

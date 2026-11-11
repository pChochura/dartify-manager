'use client';

import * as React from 'react';
import { StatsMetricCell, StatsMetricGrid } from '@/components/stats/StatsMetricGrid';
import { Flame } from '@/components/icons';
import { cn } from '@/lib/utils';
import type { ScoreBandsTuple } from '@/domain/player/stats';

export interface ScoringHistogramLabels {
  title: string;
  subtitle: string;
  totalVisits: string;
  oneHundredsLabel: string;
  oneFortiesLabel: string;
  oneEightiesLabel: string;
  noData: string;
}

interface ScoringHistogramSectionProps {
  scoreBands: ScoreBandsTuple;
  oneHundredsCount: number;
  oneFortiesCount: number;
  oneEightiesCount: number;
  totalVisits: number;
  labels: ScoringHistogramLabels;
}

const BAND_LABELS = [
  '0–39',
  '40+',
  '60+',
  '80+',
  '100+',
  '120+',
  '140+',
  '160+',
  '170+',
  '180',
] as const;

export function ScoringHistogramSection({
  scoreBands,
  oneHundredsCount,
  oneFortiesCount,
  oneEightiesCount,
  totalVisits,
  labels,
}: ScoringHistogramSectionProps) {
  const maxBandCount = Math.max(1, ...scoreBands);
  const sumBands = scoreBands.reduce((acc, n) => acc + n, 0);

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
        <div className="flex items-center gap-2">
          <Flame className="size-4 shrink-0 text-primary" />
          <h4 className="text-sm font-semibold text-foreground">{labels.title}</h4>
          <span className="text-xs text-muted-foreground hidden sm:inline">
            · {labels.subtitle}
          </span>
        </div>
        <span className="text-xs font-mono text-muted-foreground tabular-nums">
          {labels.totalVisits}: {totalVisits}
        </span>
      </div>

      {/* 3-Column Hairline-Divided KPI Matrix */}
      <StatsMetricGrid layout="triple">
        <StatsMetricCell>
          <span className="text-xl sm:text-2xl font-mono font-bold text-foreground tabular-nums">
            {oneHundredsCount}
          </span>
          <span className="text-xs text-muted-foreground mt-0.5">
            {labels.oneHundredsLabel}
          </span>
        </StatsMetricCell>
        <StatsMetricCell>
          <span className="text-xl sm:text-2xl font-mono font-bold text-foreground tabular-nums">
            {oneFortiesCount}
          </span>
          <span className="text-xs text-muted-foreground mt-0.5">
            {labels.oneFortiesLabel}
          </span>
        </StatsMetricCell>
        <StatsMetricCell>
          <span className="text-xl sm:text-2xl font-mono font-bold text-primary tabular-nums">
            {oneEightiesCount}
          </span>
          <span className="text-xs text-muted-foreground mt-0.5">
            {labels.oneEightiesLabel}
          </span>
        </StatsMetricCell>
      </StatsMetricGrid>

      {sumBands === 0 ? (
        <p className="text-xs text-muted-foreground py-4 text-center">{labels.noData}</p>
      ) : (
        <div className="divide-y divide-border/25">
          {BAND_LABELS.map((bandLabel, idx) => {
            const count = scoreBands[idx] || 0;
            const widthPct = Math.round((count / maxBandCount) * 100);
            const sharePct = sumBands > 0 ? ((count / sumBands) * 100).toFixed(1) : '0.0';
            const isHighPower = idx >= 4;
            const isMaximum = idx === 9;

            return (
              <div
                key={bandLabel}
                className="flex items-center gap-3 py-2 text-xs"
              >
                <span
                  className={cn(
                    'w-12 font-mono shrink-0',
                    isMaximum
                      ? 'font-bold text-primary'
                      : isHighPower
                      ? 'font-semibold text-foreground'
                      : 'text-muted-foreground'
                  )}
                >
                  {bandLabel}
                </span>
                <div className="flex-1 h-2.5 bg-muted/30 rounded-full overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-[width] duration-300',
                      isMaximum
                        ? 'bg-primary'
                        : isHighPower
                        ? 'bg-primary/70'
                        : 'bg-foreground/45'
                    )}
                    style={{ width: `${Math.max(count > 0 ? 3 : 0, widthPct)}%` }}
                  />
                </div>
                <span className="w-10 text-right font-mono font-semibold text-foreground tabular-nums shrink-0">
                  {count}
                </span>
                <span className="w-12 text-right font-mono text-muted-foreground tabular-nums shrink-0">
                  {sharePct}%
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

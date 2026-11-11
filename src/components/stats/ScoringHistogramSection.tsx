'use client';

import * as React from 'react';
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
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flame className="size-4 shrink-0 text-primary" />
          <h4 className="text-sm font-semibold text-foreground">{labels.title}</h4>
          <span className="text-xs text-muted-foreground">· {labels.subtitle}</span>
        </div>
        <span className="text-xs font-mono text-muted-foreground tabular-nums">
          {labels.totalVisits}: {totalVisits}
        </span>
      </div>

      {/* Prominent Milestone Totals (Hairline Divided Horizontal Strip) */}
      <div className="flex items-stretch divide-x divide-border/40 overflow-x-auto stylized-scrollbar border-y border-border/30 py-3">
        <div className="flex-1 min-w-[100px] px-4 first:pl-0 flex flex-col items-center text-center">
          <span className="text-xl sm:text-2xl font-mono font-bold text-foreground tabular-nums">
            {oneHundredsCount}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
            {labels.oneHundredsLabel}
          </span>
        </div>
        <div className="flex-1 min-w-[100px] px-4 flex flex-col items-center text-center">
          <span className="text-xl sm:text-2xl font-mono font-bold text-foreground tabular-nums">
            {oneFortiesCount}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
            {labels.oneFortiesLabel}
          </span>
        </div>
        <div className="flex-1 min-w-[100px] px-4 last:pr-0 flex flex-col items-center text-center">
          <span className="text-xl sm:text-2xl font-mono font-bold text-primary tabular-nums">
            {oneEightiesCount}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
            {labels.oneEightiesLabel}
          </span>
        </div>
      </div>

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
                className="flex items-center gap-3 py-1.5 text-xs"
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
                <div className="flex-1 h-2 bg-muted/30 rounded-full overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-[width] duration-300',
                      isMaximum
                        ? 'bg-primary'
                        : isHighPower
                        ? 'bg-primary/70'
                        : 'bg-foreground/45'
                    )}
                    style={{ width: `${Math.max(count > 0 ? 2 : 0, widthPct)}%` }}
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

'use client';

import * as React from 'react';
import { StatsMetricCell, StatsMetricGrid } from '@/components/stats/StatsMetricGrid';
import { Clock } from '@/components/icons';
import { cn } from '@/lib/utils';

export interface LegPacingLabels {
  title: string;
  subtitle: string;
  bestLeg: string;
  avgLeg: string;
  worstLeg: string;
  dartsUnit: string;
  holdRateLabel: string;
  breakRateLabel: string;
  decidingLegsLabel: string;
  firstNineDeltaLabel: string;
  noData: string;
}

interface LegPacingSectionProps {
  bestLegDarts: number | null;
  averageWinningDarts: number | null;
  worstLegDarts: number | null;
  winning501LegsCount: number;
  legSpeedBrackets: [number, number, number, number, number, number, number, number, number];
  holdRate: number | null;
  firstThrowWon: number;
  firstThrowLegs: number;
  breakRate: number | null;
  secondThrowWon: number;
  secondThrowLegs: number;
  decidingLegWinRate: number | null;
  decidingLegsWon: number;
  decidingLegsPlayed: number;
  scoringVsFinishingDelta: number | null;
  labels: LegPacingLabels;
}

const SPEED_BRACKET_LABELS = [
  '9–12',
  '13–15',
  '16–18',
  '19–21',
  '22–24',
  '25–27',
  '28–30',
  '31–33',
  '34+',
] as const;

export function LegPacingSection({
  bestLegDarts,
  averageWinningDarts,
  worstLegDarts,
  winning501LegsCount,
  legSpeedBrackets,
  holdRate,
  firstThrowWon,
  firstThrowLegs,
  breakRate,
  secondThrowWon,
  secondThrowLegs,
  decidingLegWinRate,
  decidingLegsWon,
  decidingLegsPlayed,
  scoringVsFinishingDelta,
  labels,
}: LegPacingSectionProps) {
  const maxBracketCount = Math.max(1, ...legSpeedBrackets);

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <Clock className="size-4 shrink-0 text-primary" />
        <h4 className="text-sm font-semibold text-foreground">{labels.title}</h4>
        <span className="text-xs text-muted-foreground hidden sm:inline">
          · {labels.subtitle}
        </span>
      </div>

      {/* Best / Average / Worst 501 Leg Hairline-Divided Strip */}
      <StatsMetricGrid layout="triple">
        <StatsMetricCell>
          <span className="text-xl sm:text-2xl font-mono font-bold text-primary tabular-nums">
            {bestLegDarts !== null ? bestLegDarts : '—'}
          </span>
          <span className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 leading-tight">
            {labels.bestLeg}
          </span>
        </StatsMetricCell>
        <StatsMetricCell>
          <span className="text-xl sm:text-2xl font-mono font-bold text-foreground tabular-nums">
            {averageWinningDarts !== null ? averageWinningDarts.toFixed(1) : '—'}
          </span>
          <span className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 leading-tight">
            {labels.avgLeg}
          </span>
        </StatsMetricCell>
        <StatsMetricCell>
          <span className="text-xl sm:text-2xl font-mono font-bold text-foreground tabular-nums">
            {worstLegDarts !== null ? worstLegDarts : '—'}
          </span>
          <span className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 leading-tight">
            {labels.worstLeg}
          </span>
        </StatsMetricCell>
      </StatsMetricGrid>

      {/* 9-Bucket Leg Speed Distribution */}
      {winning501LegsCount === 0 ? (
        <p className="text-xs text-muted-foreground py-4 text-center">{labels.noData}</p>
      ) : (
        <div className="divide-y divide-border/25">
          {SPEED_BRACKET_LABELS.map((rangeLabel, idx) => {
            const count = legSpeedBrackets[idx] || 0;
            const widthPct = Math.round((count / maxBracketCount) * 100);
            const sharePct =
              winning501LegsCount > 0
                ? ((count / winning501LegsCount) * 100).toFixed(1)
                : '0.0';
            const isFast = idx <= 2;

            return (
              <div key={rangeLabel} className="flex items-center gap-3 py-2 text-xs">
                <span
                  className={cn(
                    'w-14 font-mono shrink-0',
                    isFast ? 'font-semibold text-foreground' : 'text-muted-foreground'
                  )}
                >
                  {rangeLabel} {labels.dartsUnit}
                </span>
                <div className="flex-1 h-2.5 bg-muted/30 rounded-full overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-[width] duration-300',
                      idx === 0
                        ? 'bg-primary'
                        : isFast
                        ? 'bg-primary/75'
                        : 'bg-foreground/45'
                    )}
                    style={{ width: `${Math.max(count > 0 ? 3 : 0, widthPct)}%` }}
                  />
                </div>
                <span className="w-8 text-right font-mono font-semibold text-foreground tabular-nums shrink-0">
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

      {/* Situational Edge Divided Matrix: 2x2 Mobile -> 4-Column Desktop */}
      <StatsMetricGrid layout="quad">
        <StatsMetricCell>
          <span className="text-lg font-mono font-bold text-foreground tabular-nums">
            {holdRate !== null ? `${holdRate.toFixed(1)}%` : '—'}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
            {labels.holdRateLabel}
            {firstThrowLegs > 0 ? ` (${firstThrowWon}/${firstThrowLegs})` : ''}
          </span>
        </StatsMetricCell>

        <StatsMetricCell>
          <span className="text-lg font-mono font-bold text-foreground tabular-nums">
            {breakRate !== null ? `${breakRate.toFixed(1)}%` : '—'}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
            {labels.breakRateLabel}
            {secondThrowLegs > 0 ? ` (${secondThrowWon}/${secondThrowLegs})` : ''}
          </span>
        </StatsMetricCell>

        <StatsMetricCell>
          <span className="text-lg font-mono font-bold text-foreground tabular-nums">
            {decidingLegWinRate !== null ? `${decidingLegWinRate.toFixed(1)}%` : '—'}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
            {labels.decidingLegsLabel}
            {decidingLegsPlayed > 0 ? ` (${decidingLegsWon}/${decidingLegsPlayed})` : ''}
          </span>
        </StatsMetricCell>

        <StatsMetricCell>
          <span className="text-lg font-mono font-bold text-foreground tabular-nums">
            {scoringVsFinishingDelta !== null
              ? `${scoringVsFinishingDelta > 0 ? '+' : ''}${scoringVsFinishingDelta.toFixed(1)}`
              : '—'}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
            {labels.firstNineDeltaLabel}
          </span>
        </StatsMetricCell>
      </StatsMetricGrid>
    </section>
  );
}

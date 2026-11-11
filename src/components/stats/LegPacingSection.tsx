'use client';

import * as React from 'react';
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
        <span className="text-xs text-muted-foreground">· {labels.subtitle}</span>
      </div>

      {/* Best / Average / Worst 501 Leg Divided Strip */}
      <div className="flex items-stretch divide-x divide-border/40 overflow-x-auto stylized-scrollbar border-y border-border/30 py-3">
        <div className="flex-1 min-w-[95px] px-4 first:pl-0 flex flex-col items-center text-center">
          <span className="text-xl sm:text-2xl font-mono font-bold text-primary tabular-nums">
            {bestLegDarts !== null ? bestLegDarts : '—'}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
            {labels.bestLeg}
          </span>
        </div>
        <div className="flex-1 min-w-[95px] px-4 flex flex-col items-center text-center">
          <span className="text-xl sm:text-2xl font-mono font-bold text-foreground tabular-nums">
            {averageWinningDarts !== null ? averageWinningDarts.toFixed(1) : '—'}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
            {labels.avgLeg}
          </span>
        </div>
        <div className="flex-1 min-w-[95px] px-4 last:pr-0 flex flex-col items-center text-center">
          <span className="text-xl sm:text-2xl font-mono font-bold text-foreground tabular-nums">
            {worstLegDarts !== null ? worstLegDarts : '—'}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
            {labels.worstLeg}
          </span>
        </div>
      </div>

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
              <div key={rangeLabel} className="flex items-center gap-3 py-1.5 text-xs">
                <span
                  className={cn(
                    'w-14 font-mono shrink-0',
                    isFast ? 'font-semibold text-foreground' : 'text-muted-foreground'
                  )}
                >
                  {rangeLabel} {labels.dartsUnit}
                </span>
                <div className="flex-1 h-2 bg-muted/30 rounded-full overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-[width] duration-300',
                      idx === 0
                        ? 'bg-primary'
                        : isFast
                        ? 'bg-primary/75'
                        : 'bg-foreground/45'
                    )}
                    style={{ width: `${Math.max(count > 0 ? 2 : 0, widthPct)}%` }}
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

      {/* Situational Edge Strip: Hold / Break / Deciders / Dropoff */}
      <div className="flex items-stretch divide-x divide-border/40 overflow-x-auto stylized-scrollbar border-t border-border/30 pt-3">
        <div className="flex-1 min-w-[115px] px-3 first:pl-0 flex flex-col items-center text-center">
          <span className="text-base sm:text-lg font-mono font-bold text-foreground tabular-nums">
            {holdRate !== null ? `${holdRate.toFixed(1)}%` : '—'}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
            {labels.holdRateLabel}
            {firstThrowLegs > 0 ? ` (${firstThrowWon}/${firstThrowLegs})` : ''}
          </span>
        </div>

        <div className="flex-1 min-w-[115px] px-3 flex flex-col items-center text-center">
          <span className="text-base sm:text-lg font-mono font-bold text-foreground tabular-nums">
            {breakRate !== null ? `${breakRate.toFixed(1)}%` : '—'}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
            {labels.breakRateLabel}
            {secondThrowLegs > 0 ? ` (${secondThrowWon}/${secondThrowLegs})` : ''}
          </span>
        </div>

        <div className="flex-1 min-w-[115px] px-3 flex flex-col items-center text-center">
          <span className="text-base sm:text-lg font-mono font-bold text-foreground tabular-nums">
            {decidingLegWinRate !== null ? `${decidingLegWinRate.toFixed(1)}%` : '—'}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
            {labels.decidingLegsLabel}
            {decidingLegsPlayed > 0 ? ` (${decidingLegsWon}/${decidingLegsPlayed})` : ''}
          </span>
        </div>

        <div className="flex-1 min-w-[115px] px-3 last:pr-0 flex flex-col items-center text-center">
          <span className="text-base sm:text-lg font-mono font-bold text-foreground tabular-nums">
            {scoringVsFinishingDelta !== null
              ? `${scoringVsFinishingDelta > 0 ? '+' : ''}${scoringVsFinishingDelta.toFixed(1)}`
              : '—'}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
            {labels.firstNineDeltaLabel}
          </span>
        </div>
      </div>
    </section>
  );
}

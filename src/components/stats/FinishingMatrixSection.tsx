'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Target, ChevronRight } from '@/components/icons';
import { cn } from '@/lib/utils';
import type { FinishEvent } from '@/domain/player/extended-stats';

export interface FinishingMatrixLabels {
  title: string;
  highestFinish: string;
  checkoutRate: string;
  doublesHitAtt: string;
  tonPlusFinishes: string;
  rangeMatrixTitle: string;
  range2_40: string;
  range41_80: string;
  range81_120: string;
  range121_170: string;
  highFinishesTitle: string;
  noHighFinishes: string;
  casualMatch: string;
  vsPrefix: string;
  inspectMatch: string;
}

interface FinishingMatrixSectionProps {
  highestFinish: number;
  checkoutRate: number;
  doublesHit: number;
  doublesAttempts: number;
  tonPlusFinishesCount: number;
  finishRanges: {
    r2_40: number;
    r41_80: number;
    r81_120: number;
    r121_170: number;
  };
  highFinishesLog: FinishEvent[];
  onInspectMatch: (matchId: string) => void;
  labels: FinishingMatrixLabels;
  locale?: string;
}

export function FinishingMatrixSection({
  highestFinish,
  checkoutRate,
  doublesHit,
  doublesAttempts,
  tonPlusFinishesCount,
  finishRanges,
  highFinishesLog,
  onInspectMatch,
  labels,
  locale,
}: FinishingMatrixSectionProps) {
  const ranges = [
    { key: '2_40', label: labels.range2_40, count: finishRanges.r2_40, accent: false },
    { key: '41_80', label: labels.range41_80, count: finishRanges.r41_80, accent: false },
    { key: '81_120', label: labels.range81_120, count: finishRanges.r81_120, accent: true },
    { key: '121_170', label: labels.range121_170, count: finishRanges.r121_170, accent: true },
  ];

  const totalFinishesRecorded = ranges.reduce((s, r) => s + r.count, 0);
  const maxRangeCount = Math.max(1, ...ranges.map((r) => r.count));
  const tonPlusOnly = highFinishesLog.filter((f) => f.value >= 100);

  return (
    <div className="space-y-6">
      {/* KPI Divided Strip */}
      <div className="flex items-stretch divide-x divide-border/40 overflow-x-auto stylized-scrollbar border-y border-border/30 py-3.5">
        <div className="flex-1 min-w-[115px] px-4 first:pl-0 flex flex-col items-center text-center">
          <span className="text-2xl font-mono font-bold text-primary tabular-nums">
            {highestFinish > 0 ? highestFinish : '—'}
          </span>
          <span className="text-xs text-muted-foreground mt-0.5 whitespace-nowrap">
            {labels.highestFinish}
          </span>
        </div>
        <div className="flex-1 min-w-[115px] px-4 flex flex-col items-center text-center">
          <span className="text-2xl font-mono font-bold text-foreground tabular-nums">
            {doublesAttempts > 0 ? `${checkoutRate.toFixed(1)}%` : '—'}
          </span>
          <span className="text-xs text-muted-foreground mt-0.5 whitespace-nowrap">
            {labels.checkoutRate}
          </span>
        </div>
        <div className="flex-1 min-w-[115px] px-4 flex flex-col items-center text-center">
          <span className="text-2xl font-mono font-bold text-foreground tabular-nums">
            {doublesHit}/{doublesAttempts}
          </span>
          <span className="text-xs text-muted-foreground mt-0.5 whitespace-nowrap">
            {labels.doublesHitAtt}
          </span>
        </div>
        <div className="flex-1 min-w-[115px] px-4 last:pr-0 flex flex-col items-center text-center">
          <span className="text-2xl font-mono font-bold text-foreground tabular-nums">
            {tonPlusFinishesCount}
          </span>
          <span className="text-xs text-muted-foreground mt-0.5 whitespace-nowrap">
            {labels.tonPlusFinishes}
          </span>
        </div>
      </div>

      {/* Split Layout: Range Breakdown & 100+ Checkout Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Target className="size-4 shrink-0 text-primary" />
            <h4 className="text-sm font-semibold text-foreground">
              {labels.rangeMatrixTitle}
            </h4>
          </div>

          <div className="divide-y divide-border/25">
            {ranges.map((r) => {
              const widthPct = Math.round((r.count / maxRangeCount) * 100);
              const sharePct =
                totalFinishesRecorded > 0
                  ? ((r.count / totalFinishesRecorded) * 100).toFixed(1)
                  : '0.0';
              return (
                <div key={r.key} className="flex items-center gap-3 py-2 text-xs">
                  <span
                    className={cn(
                      'w-20 font-mono shrink-0',
                      r.accent ? 'font-semibold text-foreground' : 'text-muted-foreground'
                    )}
                  >
                    {r.label}
                  </span>
                  <div className="flex-1 h-2 bg-muted/30 rounded-full overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full transition-[width] duration-300',
                        r.key === '121_170'
                          ? 'bg-primary'
                          : r.accent
                          ? 'bg-primary/70'
                          : 'bg-foreground/45'
                      )}
                      style={{ width: `${Math.max(r.count > 0 ? 2 : 0, widthPct)}%` }}
                    />
                  </div>
                  <span className="w-8 text-right font-mono font-semibold text-foreground tabular-nums shrink-0">
                    {r.count}
                  </span>
                  <span className="w-12 text-right font-mono text-muted-foreground tabular-nums shrink-0">
                    {sharePct}%
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground">
            {labels.highFinishesTitle}
          </h4>

          {tonPlusOnly.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center border-t border-border/30">
              {labels.noHighFinishes}
            </p>
          ) : (
            <div className="divide-y divide-border/30 border-t border-border/30 max-h-72 overflow-y-auto stylized-scrollbar">
              {tonPlusOnly.slice(0, 30).map((evt, idx) => (
                <div
                  key={`${evt.matchId}_${evt.value}_${idx}`}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        'font-mono text-base font-bold tabular-nums w-10 shrink-0',
                        evt.value >= 160 ? 'text-primary' : 'text-foreground'
                      )}
                    >
                      {evt.value}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {labels.vsPrefix} {evt.opponentName}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {new Date(evt.timestamp).toLocaleDateString(locale || undefined, {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}{' '}
                        · {evt.tournamentName || labels.casualMatch}
                      </p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onInspectMatch(evt.matchId)}
                    className="h-8 gap-1 shrink-0 text-muted-foreground hover:text-foreground"
                  >
                    <span>{labels.inspectMatch}</span>
                    <ChevronRight className="size-3.5 shrink-0" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

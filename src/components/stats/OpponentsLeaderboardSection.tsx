'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Swords, Check } from '@/components/icons';
import { cn } from '@/lib/utils';
import type { OpponentStatRecord } from '@/domain/player/extended-stats';

export interface OpponentsLeaderboardLabels {
  title: string;
  subtitle: string;
  opponentCol: string;
  recordCol: string;
  winPctCol: string;
  legsCol: string;
  myAvgCol: string;
  oppAvgCol: string;
  highFinishCol: string;
  filterAction: string;
  filteredActive: string;
  noOpponents: string;
}

interface OpponentsLeaderboardSectionProps {
  opponents: OpponentStatRecord[];
  activeOpponentKey: string;
  onSelectOpponent: (opponentKey: string) => void;
  labels: OpponentsLeaderboardLabels;
}

export function OpponentsLeaderboardSection({
  opponents,
  activeOpponentKey,
  onSelectOpponent,
  labels,
}: OpponentsLeaderboardSectionProps) {
  return (
    <section className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-2">
        <div className="flex items-center gap-2">
          <Swords className="size-4 shrink-0 text-primary" />
          <h4 className="text-sm font-semibold text-foreground">{labels.title}</h4>
        </div>
        <span className="text-xs text-muted-foreground">{labels.subtitle}</span>
      </div>

      {opponents.length === 0 ? (
        <p className="text-xs text-muted-foreground py-6 text-center border-t border-border/30">
          {labels.noOpponents}
        </p>
      ) : (
        <>
          {/* Mobile Stacked Rows (Zero Horizontal Table Scrolling) */}
          <div className="md:hidden divide-y divide-border/30 border-t border-border/30">
            {opponents.map((opp) => {
              const isSelected = activeOpponentKey === opp.key;
              const recordStr =
                opp.draws > 0
                  ? `${opp.wins}-${opp.losses}-${opp.draws}`
                  : `${opp.wins}-${opp.losses}`;

              return (
                <div
                  key={opp.key}
                  className={cn(
                    'py-3 space-y-2',
                    isSelected && 'bg-primary/5 -mx-2 px-2 rounded-lg'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground truncate">
                      {opp.name}
                    </span>
                    <div className="flex items-center gap-2 font-mono text-xs shrink-0 tabular-nums">
                      <span className="text-muted-foreground">{recordStr}</span>
                      <span className="font-bold text-primary">
                        {opp.winRate.toFixed(0)}%
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-muted-foreground tabular-nums">
                      <span>
                        {labels.myAvgCol}:{' '}
                        <strong className="text-foreground">
                          {opp.myAvg !== null ? opp.myAvg.toFixed(2) : '—'}
                        </strong>
                      </span>
                      {opp.oppAvg !== null && (
                        <span>
                          {labels.oppAvgCol}: {opp.oppAvg.toFixed(2)}
                        </span>
                      )}
                      <span>
                        {labels.legsCol}: {opp.legsWon}:{opp.legsLost}
                      </span>
                      {opp.highestFinish > 0 && (
                        <span>
                          {labels.highFinishCol}: {opp.highestFinish}
                        </span>
                      )}
                    </div>

                    <Button
                      type="button"
                      variant={isSelected ? 'outline' : 'ghost'}
                      size="sm"
                      onClick={() => onSelectOpponent(isSelected ? 'all' : opp.key)}
                      className="h-8 px-2.5 text-xs gap-1 shrink-0"
                    >
                      {isSelected && <Check className="size-3 shrink-0 text-primary" />}
                      <span>
                        {isSelected ? labels.filteredActive : labels.filterAction}
                      </span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop 7-Column Full Comparison Table */}
          <div className="hidden md:block overflow-x-auto stylized-scrollbar border-t border-border/30">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-border/40 text-muted-foreground font-medium">
                  <th className="py-2.5 pr-3">{labels.opponentCol}</th>
                  <th className="py-2.5 px-3 font-mono text-right">{labels.recordCol}</th>
                  <th className="py-2.5 px-3 font-mono text-right">{labels.winPctCol}</th>
                  <th className="py-2.5 px-3 font-mono text-right">{labels.legsCol}</th>
                  <th className="py-2.5 px-3 font-mono text-right">{labels.myAvgCol}</th>
                  <th className="py-2.5 px-3 font-mono text-right">{labels.oppAvgCol}</th>
                  <th className="py-2.5 px-3 font-mono text-right">{labels.highFinishCol}</th>
                  <th className="py-2.5 pl-3 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/25">
                {opponents.map((opp) => {
                  const isSelected = activeOpponentKey === opp.key;
                  const recordStr =
                    opp.draws > 0
                      ? `${opp.wins}-${opp.losses}-${opp.draws}`
                      : `${opp.wins}-${opp.losses}`;

                  return (
                    <tr
                      key={opp.key}
                      className={cn(
                        'transition-colors hover:bg-muted/20',
                        isSelected && 'bg-primary/5'
                      )}
                    >
                      <td className="py-2.5 pr-3 font-medium text-foreground whitespace-nowrap">
                        {opp.name}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-foreground">
                        {recordStr}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-foreground">
                        {opp.winRate.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-muted-foreground">
                        {opp.legsWon}:{opp.legsLost}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-foreground">
                        {opp.myAvg !== null ? opp.myAvg.toFixed(2) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-muted-foreground">
                        {opp.oppAvg !== null ? opp.oppAvg.toFixed(2) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-foreground">
                        {opp.highestFinish > 0 ? opp.highestFinish : '—'}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <Button
                          type="button"
                          variant={isSelected ? 'outline' : 'ghost'}
                          size="sm"
                          onClick={() => onSelectOpponent(isSelected ? 'all' : opp.key)}
                          className="h-8 px-2.5 text-xs gap-1 shrink-0"
                        >
                          {isSelected && <Check className="size-3 shrink-0 text-primary" />}
                          <span>
                            {isSelected ? labels.filteredActive : labels.filterAction}
                          </span>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

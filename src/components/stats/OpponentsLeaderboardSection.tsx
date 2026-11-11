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
      <div className="flex items-center gap-2">
        <Swords className="size-4 shrink-0 text-primary" />
        <h4 className="text-sm font-semibold text-foreground">{labels.title}</h4>
        <span className="text-xs text-muted-foreground">· {labels.subtitle}</span>
      </div>

      {opponents.length === 0 ? (
        <p className="text-xs text-muted-foreground py-6 text-center border-t border-border/30">
          {labels.noOpponents}
        </p>
      ) : (
        <div className="overflow-x-auto stylized-scrollbar border-t border-border/30">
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
                        className="h-7 px-2.5 text-[11px] gap-1 shrink-0"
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
      )}
    </section>
  );
}

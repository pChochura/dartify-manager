'use client';

import * as React from 'react';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from '@/components/ui/dialog';
import { StatusBadge } from '@/components/StatusBadge';
import { Target } from '@/components/icons';
import { cn } from '@/lib/utils';
import type { ExtendedMatchRecord } from '@/domain/player/extended-stats';

export interface MatchDetailDialogLabels {
  titleVs: (opponent: string) => string;
  casualMatch: string;
  winLabel: string;
  lossLabel: string;
  drawLabel: string;
  originDartify: string;
  originNakka: string;
  threeDartAvg: string;
  opponentAvg: string;
  firstNineAvg: string;
  highestCheckout: string;
  checkoutPct: string;
  powerScores: string;
  legsTitle: string;
  legColumn: string;
  starterColumn: string;
  starterMe: string;
  starterOpponent: string;
  starterUnknown: string;
  outcomeColumn: string;
  wonLeg: string;
  lostLeg: string;
  dartsColumn: string;
  avgColumn: string;
  checkoutColumn: string;
  noLegsData: string;
}

interface MatchDetailDialogProps {
  match: ExtendedMatchRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  labels: MatchDetailDialogLabels;
  locale?: string;
}

export function MatchDetailDialog({
  match,
  open,
  onOpenChange,
  labels,
  locale,
}: MatchDetailDialogProps) {
  if (!match) return null;

  const dateFormatted = new Date(match.timestamp).toLocaleDateString(locale || undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const outcomeTone =
    match.isWinner === true ? 'brand' : match.isWinner === false ? 'danger' : 'neutral';
  const outcomeLabel =
    match.isWinner === true
      ? labels.winLabel
      : match.isWinner === false
      ? labels.lossLabel
      : labels.drawLabel;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader
          icon={<Target className="size-5 shrink-0 text-primary" />}
          title={labels.titleVs(match.opponentName)}
          description={`${match.tournamentName || labels.casualMatch} · ${dateFormatted} · ${match.gameMode}`}
        />

        <DialogBody className="space-y-5">
          {/* Top Scoreboard & Origin Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 pb-4">
            <div className="flex items-center gap-2">
              <StatusBadge tone={outcomeTone}>{outcomeLabel}</StatusBadge>
              <StatusBadge tone="neutral">
                {match.origin === 'nakka' ? labels.originNakka : labels.originDartify}
              </StatusBadge>
            </div>

            <div className="flex items-baseline gap-2 font-mono text-2xl font-bold text-foreground tabular-nums">
              <span>{match.playerScore}</span>
              <span className="text-muted-foreground text-lg">:</span>
              <span>{match.opponentScore}</span>
            </div>
          </div>

          {/* Match Summary Strip (Hairline Divided) */}
          <div className="flex items-stretch divide-x divide-border/40 overflow-x-auto stylized-scrollbar border-b border-border/40 pb-4">
            <div className="flex-1 min-w-[85px] px-3 first:pl-0 flex flex-col items-center text-center">
              <span className="text-lg font-mono font-bold text-foreground tabular-nums">
                {match.threeDartAvg.toFixed(2)}
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
                {labels.threeDartAvg}
              </span>
            </div>

            {match.firstNineAvg !== null && (
              <div className="flex-1 min-w-[85px] px-3 flex flex-col items-center text-center">
                <span className="text-lg font-mono font-bold text-foreground tabular-nums">
                  {match.firstNineAvg.toFixed(2)}
                </span>
                <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
                  {labels.firstNineAvg}
                </span>
              </div>
            )}

            {match.opponentThreeDartAvg !== null && (
              <div className="flex-1 min-w-[85px] px-3 flex flex-col items-center text-center">
                <span className="text-lg font-mono font-bold text-muted-foreground tabular-nums">
                  {match.opponentThreeDartAvg.toFixed(2)}
                </span>
                <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
                  {labels.opponentAvg}
                </span>
              </div>
            )}

            <div className="flex-1 min-w-[85px] px-3 flex flex-col items-center text-center">
              <span className="text-lg font-mono font-bold text-foreground tabular-nums">
                {match.highestCheckout > 0 ? match.highestCheckout : '—'}
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
                {labels.highestCheckout}
              </span>
            </div>

            <div className="flex-1 min-w-[85px] px-3 flex flex-col items-center text-center">
              <span className="text-lg font-mono font-bold text-foreground tabular-nums">
                {match.doublesAttempts > 0 ? `${match.doublePercentage.toFixed(1)}%` : '—'}
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
                {labels.checkoutPct}
              </span>
            </div>

            <div className="flex-1 min-w-[100px] px-3 last:pr-0 flex flex-col items-center text-center">
              <span className="text-lg font-mono font-bold text-foreground tabular-nums">
                {match.count100Plus} / {match.count140Plus} / {match.count180}
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5 whitespace-nowrap">
                {labels.powerScores}
              </span>
            </div>
          </div>

          {/* Leg-by-Leg Chronology */}
          <div className="space-y-2.5">
            <h4 className="text-sm font-semibold text-foreground">{labels.legsTitle}</h4>

            {match.legs.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                {labels.noLegsData}
              </p>
            ) : (
              <div className="overflow-x-auto stylized-scrollbar border-t border-border/30">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border/40 text-muted-foreground font-medium">
                      <th className="py-2 pr-3">{labels.legColumn}</th>
                      <th className="py-2 px-3">{labels.starterColumn}</th>
                      <th className="py-2 px-3">{labels.outcomeColumn}</th>
                      <th className="py-2 px-3 text-right font-mono">{labels.dartsColumn}</th>
                      <th className="py-2 px-3 text-right font-mono">{labels.avgColumn}</th>
                      <th className="py-2 pl-3 text-right font-mono">{labels.checkoutColumn}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/25">
                    {match.legs.map((leg) => (
                      <tr key={leg.legNumber} className="hover:bg-muted/20">
                        <td className="py-2 pr-3 font-mono font-semibold text-foreground">
                          #{leg.legNumber}
                        </td>
                        <td className="py-2 px-3 text-muted-foreground">
                          {leg.startedFirst === true
                            ? labels.starterMe
                            : leg.startedFirst === false
                            ? labels.starterOpponent
                            : labels.starterUnknown}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={cn(
                              'font-medium',
                              leg.isWinner ? 'text-primary' : 'text-muted-foreground'
                            )}
                          >
                            {leg.isWinner ? labels.wonLeg : labels.lostLeg}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-foreground">
                          {leg.dartsThrown > 0 ? leg.dartsThrown : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-foreground">
                          {leg.threeDartAvg > 0 ? leg.threeDartAvg.toFixed(2) : '—'}
                        </td>
                        <td className="py-2 pl-3 text-right font-mono tabular-nums font-semibold text-foreground">
                          {leg.isWinner && leg.finishingScore > 0 ? leg.finishingScore : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </DialogBody>

        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  );
}

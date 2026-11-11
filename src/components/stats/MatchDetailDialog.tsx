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
import { StatsMetricCell, StatsMetricGrid } from '@/components/stats/StatsMetricGrid';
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

  const hasOptionalTelemetry =
    match.firstNineAvg !== null || match.opponentThreeDartAvg !== null;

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
          <div className="flex flex-wrap items-center justify-between gap-3">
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

          {/* Match Summary Perfect Responsive Divided Matrix */}
          <StatsMetricGrid layout="auto">
            <StatsMetricCell>
              <span className="text-lg font-mono font-bold text-foreground tabular-nums">
                {match.threeDartAvg.toFixed(2)}
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
                {labels.threeDartAvg}
              </span>
            </StatsMetricCell>

            {hasOptionalTelemetry && (
              <StatsMetricCell>
                <span className="text-lg font-mono font-bold text-foreground tabular-nums">
                  {match.firstNineAvg !== null ? match.firstNineAvg.toFixed(2) : '—'}
                </span>
                <span className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
                  {labels.firstNineAvg}
                </span>
              </StatsMetricCell>
            )}

            {hasOptionalTelemetry && (
              <StatsMetricCell>
                <span className="text-lg font-mono font-bold text-muted-foreground tabular-nums">
                  {match.opponentThreeDartAvg !== null
                    ? match.opponentThreeDartAvg.toFixed(2)
                    : '—'}
                </span>
                <span className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
                  {labels.opponentAvg}
                </span>
              </StatsMetricCell>
            )}

            <StatsMetricCell>
              <span className="text-lg font-mono font-bold text-foreground tabular-nums">
                {match.highestCheckout > 0 ? match.highestCheckout : '—'}
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
                {labels.highestCheckout}
              </span>
            </StatsMetricCell>

            <StatsMetricCell>
              <span className="text-lg font-mono font-bold text-foreground tabular-nums">
                {match.doublesAttempts > 0
                  ? `${match.doublePercentage.toFixed(1)}%`
                  : '—'}
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
                {labels.checkoutPct}
              </span>
            </StatsMetricCell>

            <StatsMetricCell>
              <span className="text-lg font-mono font-bold text-foreground tabular-nums">
                {match.count100Plus} / {match.count140Plus} / {match.count180}
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
                {labels.powerScores}
              </span>
            </StatsMetricCell>
          </StatsMetricGrid>

          {/* Leg-by-Leg Chronology */}
          <div className="space-y-2.5">
            <h4 className="text-sm font-semibold text-foreground">{labels.legsTitle}</h4>

            {match.legs.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                {labels.noLegsData}
              </p>
            ) : (
              <div className="overflow-x-auto stylized-scrollbar border-t border-border/40">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border/40 text-muted-foreground font-medium">
                      <th className="py-2 pr-2">{labels.legColumn}</th>
                      <th className="py-2 px-2">{labels.starterColumn}</th>
                      <th className="py-2 px-2">{labels.outcomeColumn}</th>
                      <th className="py-2 px-2 text-right font-mono">{labels.dartsColumn}</th>
                      <th className="py-2 px-2 text-right font-mono">{labels.avgColumn}</th>
                      <th className="py-2 pl-2 text-right font-mono">{labels.checkoutColumn}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/25">
                    {match.legs.map((leg) => (
                      <tr key={leg.legNumber} className="hover:bg-muted/20">
                        <td className="py-2 pr-2 font-mono font-semibold text-foreground">
                          #{leg.legNumber}
                        </td>
                        <td className="py-2 px-2 text-muted-foreground">
                          {leg.startedFirst === true
                            ? labels.starterMe
                            : leg.startedFirst === false
                            ? labels.starterOpponent
                            : labels.starterUnknown}
                        </td>
                        <td className="py-2 px-2">
                          <span
                            className={cn(
                              'font-medium',
                              leg.isWinner ? 'text-primary' : 'text-muted-foreground'
                            )}
                          >
                            {leg.isWinner ? labels.wonLeg : labels.lostLeg}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-foreground">
                          {leg.dartsThrown > 0 ? leg.dartsThrown : '—'}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-foreground">
                          {leg.threeDartAvg > 0 ? leg.threeDartAvg.toFixed(2) : '—'}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono tabular-nums font-semibold text-foreground">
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

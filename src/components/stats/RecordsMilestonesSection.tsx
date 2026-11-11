'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Medal, Trophy, Check, ChevronRight } from '@/components/icons';
import { cn } from '@/lib/utils';
import type {
  AggregatedExtendedStats,
  MilestoneEntry,
} from '@/domain/player/extended-stats';

export interface RecordsMilestonesLabels {
  recordsTitle: string;
  milestonesTitle: string;
  bestMatchAvg: string;
  bestMatchF9: string;
  bestLegDarts: string;
  highestFinish: string;
  most180sInMatch: string;
  longestMatchWinStreak: string;
  longestLegWinStreak: string;
  currentStreak: string;
  streakWins: (count: number) => string;
  streakLosses: (count: number) => string;
  dartsSuffix: string;
  matchesSuffix: string;
  legsSuffix: string;
  vsPrefix: string;
  inspectMatch: string;
  milestoneFirstMatch: string;
  milestoneFirst180: string;
  milestoneFirstTonFinish: string;
  milestoneFirst170: string;
  milestoneFirst12Darter: string;
  milestoneLocked: string;
  milestoneMatchNumber: (num: number) => string;
}

interface RecordsMilestonesSectionProps {
  records: AggregatedExtendedStats['records'];
  milestones: MilestoneEntry[];
  onInspectMatch: (matchId: string) => void;
  labels: RecordsMilestonesLabels;
  locale?: string;
}

export function RecordsMilestonesSection({
  records,
  milestones,
  onInspectMatch,
  labels,
  locale,
}: RecordsMilestonesSectionProps) {
  const milestoneTitle = (key: MilestoneEntry['key']): string => {
    switch (key) {
      case 'first_match':
        return labels.milestoneFirstMatch;
      case 'first_180':
        return labels.milestoneFirst180;
      case 'first_ton_finish':
        return labels.milestoneFirstTonFinish;
      case 'first_170':
        return labels.milestoneFirst170;
      case 'first_12_darter':
        return labels.milestoneFirst12Darter;
    }
  };

  const formatEntryMeta = (
    ts?: number,
    opponentName?: string
  ): string | null => {
    if (!ts && !opponentName) return null;
    const parts: string[] = [];
    if (opponentName) parts.push(`${labels.vsPrefix} ${opponentName}`);
    if (ts) {
      parts.push(
        new Date(ts).toLocaleDateString(locale || undefined, {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      );
    }
    return parts.join(' · ');
  };

  const recordRows: Array<{
    key: string;
    label: string;
    valueDisplay: string;
    meta: string | null;
    matchId?: string;
    accent?: boolean;
  }> = [
    {
      key: 'bestMatchAvg',
      label: labels.bestMatchAvg,
      valueDisplay: records.bestMatchAvg ? records.bestMatchAvg.value.toFixed(2) : '—',
      meta: formatEntryMeta(records.bestMatchAvg?.timestamp, records.bestMatchAvg?.opponentName),
      matchId: records.bestMatchAvg?.matchId,
      accent: true,
    },
    {
      key: 'bestMatchF9',
      label: labels.bestMatchF9,
      valueDisplay: records.bestMatchF9 ? records.bestMatchF9.value.toFixed(2) : '—',
      meta: formatEntryMeta(records.bestMatchF9?.timestamp, records.bestMatchF9?.opponentName),
      matchId: records.bestMatchF9?.matchId,
    },
    {
      key: 'bestLegDarts',
      label: labels.bestLegDarts,
      valueDisplay: records.bestLegDarts
        ? `${records.bestLegDarts.value} ${labels.dartsSuffix}`
        : '—',
      meta: formatEntryMeta(records.bestLegDarts?.timestamp, records.bestLegDarts?.opponentName),
      matchId: records.bestLegDarts?.matchId,
      accent: true,
    },
    {
      key: 'highestFinish',
      label: labels.highestFinish,
      valueDisplay: records.highestFinish ? String(records.highestFinish.value) : '—',
      meta: formatEntryMeta(records.highestFinish?.timestamp, records.highestFinish?.opponentName),
      matchId: records.highestFinish?.matchId,
      accent: true,
    },
    {
      key: 'most180sInMatch',
      label: labels.most180sInMatch,
      valueDisplay: records.most180sInMatch ? String(records.most180sInMatch.value) : '0',
      meta: formatEntryMeta(records.most180sInMatch?.timestamp, records.most180sInMatch?.opponentName),
      matchId: records.most180sInMatch?.matchId,
    },
    {
      key: 'longestMatchWinStreak',
      label: labels.longestMatchWinStreak,
      valueDisplay: `${records.longestMatchWinStreak} ${labels.matchesSuffix}`,
      meta:
        records.currentStreakType && records.currentStreakCount > 0
          ? `${labels.currentStreak}: ${
              records.currentStreakType === 'W'
                ? labels.streakWins(records.currentStreakCount)
                : labels.streakLosses(records.currentStreakCount)
            }`
          : null,
    },
    {
      key: 'longestLegWinStreak',
      label: labels.longestLegWinStreak,
      valueDisplay: `${records.longestLegWinStreak} ${labels.legsSuffix}`,
      meta: null,
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* Personal Records Divided List */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Trophy className="size-4 shrink-0 text-primary" />
          <h4 className="text-sm font-semibold text-foreground">{labels.recordsTitle}</h4>
        </div>

        <div className="divide-y divide-border/30 border-t border-border/30">
          {recordRows.map((row) => (
            <div
              key={row.key}
              className="flex items-center justify-between gap-3 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <p className="font-medium text-foreground">{row.label}</p>
                {row.meta && (
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {row.meta}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={cn(
                    'font-mono text-base font-bold tabular-nums',
                    row.accent ? 'text-primary' : 'text-foreground'
                  )}
                >
                  {row.valueDisplay}
                </span>
                {row.matchId && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={labels.inspectMatch}
                    onClick={() => onInspectMatch(row.matchId as string)}
                  >
                    <ChevronRight className="size-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Career Milestones Timeline */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Medal className="size-4 shrink-0 text-primary" />
          <h4 className="text-sm font-semibold text-foreground">
            {labels.milestonesTitle}
          </h4>
        </div>

        <div className="divide-y divide-border/30 border-t border-border/30">
          {milestones.map((ms) => {
            const detailParts: string[] = [];
            if (ms.achieved) {
              if (ms.numericValue !== undefined) {
                detailParts.push(
                  ms.key === 'first_12_darter'
                    ? `${ms.numericValue} ${labels.dartsSuffix}`
                    : String(ms.numericValue)
                );
              }
              if (ms.opponentName) {
                detailParts.push(`${labels.vsPrefix} ${ms.opponentName}`);
              }
              if (ms.timestamp) {
                detailParts.push(
                  new Date(ms.timestamp).toLocaleDateString(locale || undefined, {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                );
              }
              if (ms.matchesIntoCareer !== undefined && ms.key !== 'first_match') {
                detailParts.push(labels.milestoneMatchNumber(ms.matchesIntoCareer));
              }
            }

            return (
              <div
                key={ms.key}
                className="flex items-center justify-between gap-3 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Check
                    className={cn(
                      'size-4 shrink-0',
                      ms.achieved ? 'text-primary' : 'text-muted-foreground/35'
                    )}
                  />
                  <div className="min-w-0">
                    <p
                      className={cn(
                        'font-medium truncate',
                        ms.achieved ? 'text-foreground' : 'text-muted-foreground'
                      )}
                    >
                      {milestoneTitle(ms.key)}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                      {ms.achieved ? detailParts.join(' · ') : labels.milestoneLocked}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

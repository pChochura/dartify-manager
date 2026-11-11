'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '@/components/StatusBadge';
import { ChevronRight, History, Search } from '@/components/icons';
import type { ExtendedMatchRecord } from '@/domain/player/extended-stats';

export interface MatchHistoryLabels {
  title: string;
  searchPlaceholder: string;
  casualMatch: string;
  vsPrefix: string;
  winShort: string;
  lossShort: string;
  drawShort: string;
  originDartify: string;
  originNakka: string;
  avgShort: string;
  coShort: string;
  inspectMatch: string;
  showMore: (remaining: number) => string;
  noMatches: string;
}

interface MatchHistorySectionProps {
  matches: ExtendedMatchRecord[];
  onInspectMatch: (matchId: string) => void;
  labels: MatchHistoryLabels;
  locale?: string;
}

export function MatchHistorySection({
  matches,
  onInspectMatch,
  labels,
  locale,
}: MatchHistorySectionProps) {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [visibleLimit, setVisibleLimit] = React.useState(25);

  const filteredBySearch = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matches;
    return matches.filter(
      (m) =>
        m.opponentName.toLowerCase().includes(q) ||
        (m.tournamentName && m.tournamentName.toLowerCase().includes(q)) ||
        m.gameMode.toLowerCase().includes(q)
    );
  }, [matches, searchQuery]);

  const displayedMatches = filteredBySearch.slice(0, visibleLimit);
  const remainingCount = filteredBySearch.length - displayedMatches.length;

  return (
    <section className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <History className="size-4 shrink-0 text-primary" />
          <h4 className="text-sm font-semibold text-foreground">{labels.title}</h4>
          <span className="font-mono text-xs text-muted-foreground">
            ({filteredBySearch.length})
          </span>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="size-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleLimit(25);
            }}
            placeholder={labels.searchPlaceholder}
            className="h-8 pl-8 text-xs"
          />
        </div>
      </div>

      {displayedMatches.length === 0 ? (
        <p className="text-xs text-muted-foreground py-6 text-center border-t border-border/30">
          {labels.noMatches}
        </p>
      ) : (
        <div className="divide-y divide-border/30 border-t border-border/30">
          {displayedMatches.map((m) => {
            const outcomeTone =
              m.isWinner === true ? 'brand' : m.isWinner === false ? 'danger' : 'neutral';
            const outcomeLabel =
              m.isWinner === true
                ? labels.winShort
                : m.isWinner === false
                ? labels.lossShort
                : labels.drawShort;

            const dateStr = new Date(m.timestamp).toLocaleDateString(locale || undefined, {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });

            return (
              <div
                key={m.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge tone={outcomeTone}>{outcomeLabel}</StatusBadge>
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {m.origin === 'nakka' ? labels.originNakka : labels.originDartify}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {labels.vsPrefix} {m.opponentName}{' '}
                      <span className="font-mono font-bold ml-1">
                        {m.playerScore}:{m.opponentScore}
                      </span>
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {dateStr} · {m.tournamentName || labels.casualMatch} · {m.gameMode}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 text-xs">
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span>
                      <span className="text-muted-foreground mr-1">{labels.avgShort}</span>
                      <span className="font-semibold text-foreground">
                        {m.threeDartAvg.toFixed(2)}
                      </span>
                    </span>
                    {m.highestCheckout > 0 && (
                      <span>
                        <span className="text-muted-foreground mr-1">{labels.coShort}</span>
                        <span className="font-semibold text-foreground">
                          {m.highestCheckout}
                        </span>
                      </span>
                    )}
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onInspectMatch(m.id)}
                    className="h-8 gap-1 shrink-0 text-muted-foreground hover:text-foreground"
                  >
                    <span>{labels.inspectMatch}</span>
                    <ChevronRight className="size-3.5 shrink-0" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {remainingCount > 0 && (
        <div className="pt-2 flex justify-center">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setVisibleLimit((prev) => prev + 25)}
            className="h-8"
          >
            {labels.showMore(remainingCount)}
          </Button>
        </div>
      )}
    </section>
  );
}

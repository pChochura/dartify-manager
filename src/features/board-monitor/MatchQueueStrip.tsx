'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Clock, Play } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import type { QueueItem } from '@/domain/tournament/board-allocation';
import type { PlayerRow } from '@/types/rows';

interface MatchQueueStripProps {
  queue: QueueItem[];
  playerMap: Map<string, PlayerRow>;
  idleBoardsCount: number;
  onCallMatch?: (matchId: string) => void;
  callingMatchId?: string | null;
}

export function MatchQueueStrip({
  queue,
  playerMap,
  idleBoardsCount,
  onCallMatch,
  callingMatchId,
}: MatchQueueStripProps) {
  const t = useTranslations('Tournament.boardMonitor');

  if (queue.length === 0) return null;

  return (
    <div className="flex flex-col gap-2.5 w-full max-w-full min-w-0">
      {/* Strip Title & Count */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="size-4 text-muted-foreground" />
          <h3 className="text-xs font-bold tracking-tight uppercase text-muted-foreground">
            {t('queueTitle')}
          </h3>
        </div>
        <Badge
          variant="outline"
          className="font-mono text-[11px] font-semibold px-2 py-0.5 text-muted-foreground border-border/40 ml-auto shrink-0"
        >
          {t('queueCount', { count: queue.length })}
        </Badge>
      </div>

      {/* Horizontal Carousel */}
      <div className="w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] min-w-0 flex items-stretch gap-3 overflow-x-auto stylized-scrollbar pb-1.5 -mx-4 sm:w-full sm:max-w-full sm:mx-0 px-4 sm:px-1">
        {queue.map((item) => {
          const p1 = item.player1Id ? playerMap.get(item.player1Id) : null;
          const p2 = item.player2Id ? playerMap.get(item.player2Id) : null;
          const isCallingThis = callingMatchId === item.matchId;

          const mins = Math.floor(item.restRemainingSeconds / 60);
          const secs = item.restRemainingSeconds % 60;
          const restTimeFormatted = `${mins}:${secs.toString().padStart(2, '0')}`;

          const isReady = item.status === 'ready';

          return (
            <div
              key={item.matchId}
              className={`min-w-[210px] max-w-[250px] shrink-0 rounded-xl border p-3 flex flex-col justify-between gap-2.5 transition-all duration-150 backdrop-blur-[2px] shadow-xs ${
                isReady
                  ? 'border-emerald-500/30 bg-emerald-500/[0.03] hover:border-emerald-500/50'
                  : 'border-border/40 bg-card/40'
              }`}
            >
              {/* Header / Match Order & Status */}
              <div className={`flex items-center gap-1.5 text-[10px] ${item.groupNumber !== null ? 'justify-between' : 'justify-end'}`}>
                {item.groupNumber !== null && (
                  <span className="font-mono font-bold text-muted-foreground px-1.5 py-0.5 rounded bg-muted/20 border border-border/30 shrink-0">
                    {`Gr. ${formatGroupLetter(item.groupNumber)}`}
                  </span>
                )}

                {item.status === 'ready' && (
                  <span className="font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    {t('statusReady')}
                  </span>
                )}
                {item.status === 'resting' && (
                  <span className="font-mono font-semibold text-sky-400 bg-sky-500/10 border border-sky-500/30 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                    {t('statusResting', { time: restTimeFormatted })}
                  </span>
                )}
                {item.status === 'referee_busy' && (
                  <span className="font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full shrink-0">
                    {t('statusRefereeBusy')}
                  </span>
                )}
                {item.status === 'player_busy' && (
                  <span className="font-semibold text-muted-foreground bg-muted/30 border border-border/40 px-2 py-0.5 rounded-full shrink-0">
                    {t('statusPlayerBusy')}
                  </span>
                )}
                {item.status === 'unpaired' && (
                  <span className="font-semibold text-muted-foreground bg-muted/20 border border-border/30 px-2 py-0.5 rounded-full shrink-0">
                    {t('statusUnpaired')}
                  </span>
                )}
              </div>

              {/* Player Names */}
              <div className="flex flex-col gap-1 text-xs">
                <div className="flex items-center justify-between font-semibold truncate">
                  {p1 ? (
                    <Link
                      href={`/player/${p1.user_id || p1.id}`}
                      target="_blank"
                      className="hover:underline hover:text-primary transition-colors truncate"
                    >
                      {p1.nickname}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">--</span>
                  )}
                </div>
                <div className="flex items-center justify-between font-semibold truncate">
                  {p2 ? (
                    <Link
                      href={`/player/${p2.user_id || p2.id}`}
                      target="_blank"
                      className="hover:underline hover:text-primary transition-colors truncate"
                    >
                      {p2.nickname}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">--</span>
                  )}
                </div>
              </div>

              {/* Footer: Dedicated Board or Action */}
              {(Boolean(item.suggestedBoardNumber) || (isReady && idleBoardsCount > 0 && Boolean(onCallMatch))) && (
                <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-border/30">
                  {item.suggestedBoardNumber ? (
                    <span className="font-mono text-[10px] text-muted-foreground font-medium">
                      {t('groupBoardBadge', { number: item.suggestedBoardNumber })}
                    </span>
                  ) : (
                    <span />
                  )}

                  {isReady && idleBoardsCount > 0 && onCallMatch && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isCallingThis}
                      onClick={() => onCallMatch(item.matchId)}
                      className="h-6 px-2 text-[11px] font-semibold rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground gap-1 shadow-xs ml-auto"
                    >
                      <Play className="size-3" />
                      <span>{t('callMatchNow')}</span>
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

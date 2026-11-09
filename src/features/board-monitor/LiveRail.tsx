'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { AlertTriangle, CheckCircle2, Clock, Play } from '@/components/icons';
import { PlayerNameLink } from '@/components/PlayerNameLink';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import type { QueueItem } from '@/domain/tournament/board-allocation';
import type { AttentionItem } from '@/domain/tournament/live-attention';
import type { PlayerRow } from '@/types/rows';
import { cn } from '@/lib/utils';

interface LiveRailProps {
  queue: QueueItem[];
  attention: AttentionItem[];
  playerMap: Map<string, PlayerRow>;
  idleBoardsCount: number;
  onCallMatch?: (matchId: string) => void;
  callingMatchId?: string | null;
  className?: string;
}

/**
 * Right-hand rail of the live dashboard: exceptions that need attention plus a
 * compact vertical "on deck" queue with one-click calls.
 */
export function LiveRail({
  queue,
  attention,
  playerMap,
  idleBoardsCount,
  onCallMatch,
  callingMatchId,
  className,
}: LiveRailProps) {
  const t = useTranslations('Tournament.boardMonitor');

  const attentionLabel = (item: AttentionItem) => {
    switch (item.kind) {
      case 'overdueCall':
        return item.boardNumber !== undefined
          ? t('attentionOverdueCall', { number: item.boardNumber, time: item.elapsed ?? '' })
          : t('attentionOverdueCallNoBoard', { time: item.elapsed ?? '' });
      case 'idleWithReady':
        return t('attentionIdleWithReady', { count: item.count ?? 0 });
      case 'autoAssignPaused':
        return t('attentionAutoAssignPaused');
    }
  };

  const name = (id: string | null) => {
    const p = id ? playerMap.get(id) : null;
    return p ? (
      <PlayerNameLink
        name={p.nickname}
        fallbackId={p.user_id}
        teamPlayer1Name={p.team_player1_name}
        teamPlayer2Name={p.team_player2_name}
        teamPlayer1Id={p.team_player1_user_id}
        teamPlayer2Id={p.team_player2_user_id}
        className="truncate"
        linkClassName="truncate hover:underline hover:text-primary transition-colors"
      />
    ) : (
      <span className="text-muted-foreground">--</span>
    );
  };

  return (
    <aside className={cn('flex min-w-0 flex-col gap-4', className)}>
      {/* Attention */}
      <section className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-xs">
        <header className="flex items-center justify-between gap-2 border-b border-border/40 px-3.5 py-2.5">
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-tight text-muted-foreground">
            <AlertTriangle className="size-4" />
            {t('attentionTitle')}
          </h3>
          {attention.length > 0 && (
            <Badge variant="outline" className="font-mono text-[11px] border-amber-500/40 bg-amber-500/10 text-amber-500 dark:text-amber-400">
              {attention.length}
            </Badge>
          )}
        </header>
        {attention.length === 0 ? (
          <p className="flex items-center gap-2 px-3.5 py-3 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-4 shrink-0" />
            {t('attentionAllClear')}
          </p>
        ) : (
          <ul className="divide-y divide-border/40">
            {attention.map((item, i) => (
              <li
                key={`${item.kind}-${item.matchId ?? i}`}
                className="flex items-start gap-2 px-3.5 py-2.5 text-xs font-medium text-amber-600 dark:text-amber-400"
              >
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                <span className="leading-snug">{attentionLabel(item)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* On deck queue */}
      <section className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-xs">
        <header className="flex items-center justify-between gap-2 border-b border-border/40 px-3.5 py-2.5">
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-tight text-muted-foreground">
            <Clock className="size-4" />
            {t('queueTitle')}
          </h3>
          <Badge variant="outline" className="font-mono text-[11px] font-semibold text-muted-foreground border-border/40">
            {queue.length}
          </Badge>
        </header>

        {queue.length === 0 ? (
          <p className="px-3.5 py-3 text-xs text-muted-foreground">{t('queueEmpty')}</p>
        ) : (
          <ul className="max-h-[calc(100vh-22rem)] divide-y divide-border/40 overflow-y-auto stylized-scrollbar">
            {queue.map((item) => {
              const isReady = item.status === 'ready';
              const mins = Math.floor(item.restRemainingSeconds / 60);
              const secs = item.restRemainingSeconds % 60;
              const rest = `${mins}:${secs.toString().padStart(2, '0')}`;

              return (
                <li key={item.matchId} className="flex items-center gap-2.5 px-3.5 py-2.5">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-xs font-semibold">
                    <div className="flex min-w-0 items-center gap-1.5">{name(item.player1Id)}</div>
                    <div className="flex min-w-0 items-center gap-1.5">{name(item.player2Id)}</div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <div className="flex items-center gap-1.5">
                      {item.groupNumber !== null && (
                        <span className="rounded border border-border/30 bg-muted/20 px-1.5 font-mono text-[10px] font-bold text-muted-foreground">
                          {`Gr. ${formatGroupLetter(item.groupNumber)}`}
                        </span>
                      )}
                      {isReady && idleBoardsCount > 0 && onCallMatch ? (
                        <Button
                          type="button"
                          size="sm"
                          disabled={callingMatchId === item.matchId}
                          onClick={() => onCallMatch(item.matchId)}
                          className="h-7 gap-1 rounded-lg bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground shadow-xs hover:bg-primary/90"
                        >
                          <Play className="size-3" />
                          <span>{t('callMatchNow')}</span>
                        </Button>
                      ) : (
                        <span
                          className={cn(
                            'rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap',
                            isReady && 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                            item.status === 'resting' && 'border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400',
                            item.status === 'referee_busy' && 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400',
                            (item.status === 'player_busy' || item.status === 'unpaired') &&
                              'border-border/40 bg-muted/30 text-muted-foreground'
                          )}
                        >
                          {item.status === 'ready' && t('statusReady')}
                          {item.status === 'resting' && t('statusResting', { time: rest })}
                          {item.status === 'referee_busy' && t('statusRefereeBusy')}
                          {item.status === 'player_busy' && t('statusPlayerBusy')}
                          {item.status === 'unpaired' && t('statusUnpaired')}
                        </span>
                      )}
                    </div>
                    {item.suggestedBoardNumber ? (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {t('groupBoardBadge', { number: item.suggestedBoardNumber })}
                      </span>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </aside>
  );
}

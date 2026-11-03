'use client';

import React from 'react';
import { Play, Clock } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import type { Translator } from './model';

export interface NextMatchInfo {
  matchId: string;
  round: number;
  matchOrder: number;
  groupNumber: number | null;
  stage: 'winners' | 'losers' | 'final';
  player1Name: string;
  player2Name: string;
  player1Id: string | null;
  player2Id: string | null;
  refereeName?: string | null;
  refereeId?: string | null;
  status: string;
  isPinnedToBoard: boolean;
  isPlayerBusy?: boolean;
  busyPlayerName?: string | null;
}

interface IdleMatchHeroProps {
  match: NextMatchInfo | null;
  isStartingMatch?: boolean;
  onStartMatch?: (matchId: string) => void;
  t: Translator;
  tBracket: (key: string, values?: Record<string, string | number>) => string;
}

export function IdleMatchHero({
  match,
  isStartingMatch = false,
  onStartMatch,
  t,
  tBracket,
}: IdleMatchHeroProps) {
  if (!match) {
    return (
      <div className="w-full flex flex-col items-center justify-center text-center py-10 sm:py-16 px-4">
        <h2 className="text-2xl sm:text-4xl md:text-5xl font-black tracking-tight text-foreground/90 uppercase">
          {t('boardFree')}
        </h2>
        <p className="mt-2 text-xs sm:text-sm md:text-base font-medium text-muted-foreground max-w-md">
          {t('waitingNextMatch')}
        </p>
      </div>
    );
  }

  const p1 = match.player1Name || tBracket('tbd');
  const p2 = match.player2Name || tBracket('tbd');

  // Stage display label
  const stageLabel = match.groupNumber != null
    ? `${tBracket('groupLetter', { letter: formatGroupLetter(match.groupNumber) })} • ${tBracket('round', { round: match.round })}`
    : tBracket('round', { round: match.round });

  return (
    <div className="w-full flex flex-col items-center">
      {/* DESKTOP / LANDSCAPE VIEW: Giant Chalkboard Style Legible from 3m+ */}
      <div className="hidden md:flex flex-col items-center w-full py-8 lg:py-12 px-6">
        {/* Stage Context (clean, subtle monochrome text, no badges, avoid red) */}
        <div className="mb-4">
          <span className="font-mono text-xs lg:text-sm uppercase tracking-widest text-muted-foreground font-semibold">
            {stageLabel}
          </span>
        </div>

        {/* 50/50 Giant Matchup Split */}
        <div className="w-full max-w-5xl grid grid-cols-[1fr_auto_1fr] items-center gap-4 lg:gap-8 my-2">
          {/* Player 1 */}
          <div className="text-right min-w-0">
            <span className="text-3xl lg:text-5xl xl:text-6xl font-black text-foreground tracking-tight block">
              {p1}
            </span>
          </div>

          {/* VS Divider */}
          <div className="flex items-center justify-center px-2">
            <span className="font-mono text-lg lg:text-2xl font-black text-muted-foreground/50 tracking-wider">
              VS
            </span>
          </div>

          {/* Player 2 */}
          <div className="text-left min-w-0">
            <span className="text-3xl lg:text-5xl xl:text-6xl font-black text-foreground tracking-tight block">
              {p2}
            </span>
          </div>
        </div>

        {/* Referee badge / chip */}
        {match.refereeName && (
          <div className="mt-3 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-card/60 border border-border/50 text-foreground shadow-2xs">
            <span className="text-xs uppercase font-mono font-bold tracking-wider text-muted-foreground">
              {t('refereeShort')}:
            </span>
            <span className="text-sm font-extrabold text-foreground">
              {match.refereeName}
            </span>
          </div>
        )}

        {/* Action Button: Start Match (or on deck badge / player busy) */}
        <div className="mt-6 flex flex-col items-center justify-center gap-2">
          {onStartMatch ? (
            <Button
              type="button"
              onClick={() => onStartMatch(match.matchId)}
              disabled={isStartingMatch || Boolean(match.isPlayerBusy)}
              className={cn(
                'h-12 px-8 rounded-xl font-black text-sm uppercase tracking-wider gap-2 shadow-none transition-all',
                match.isPlayerBusy
                  ? 'border border-border/40 bg-muted/20 text-muted-foreground cursor-not-allowed opacity-80'
                  : 'bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer enabled:active:scale-95'
              )}
            >
              {isStartingMatch ? (
                <Play className="size-4 fill-current" />
              ) : match.isPlayerBusy ? (
                <Clock className="size-4" />
              ) : (
                <Play className="size-4 fill-current" />
              )}
              <span>
                {match.isPlayerBusy
                  ? match.busyPlayerName
                    ? `${match.busyPlayerName}: ${t('statusPlayerBusy')}`
                    : t('playerBusy')
                  : match.status === 'in_progress'
                  ? t('resumeMatch')
                  : t('startMatch')}
              </span>
            </Button>
          ) : (
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground px-3.5 py-1.5 rounded-full border border-border/40 bg-muted/20">
              {t('onDeck')}
            </span>
          )}

          {match.isPlayerBusy && (
            <span className="font-mono text-xs text-muted-foreground">
              {match.busyPlayerName ? `${match.busyPlayerName} — ${t('playerInAnotherMatch')}` : t('playerInAnotherMatch')}
            </span>
          )}
        </div>
      </div>

      {/* MOBILE / PORTRAIT VIEW: Matching Mobile Scorer Top Card */}
      <div className="md:hidden w-full p-3.5 sm:p-4">
        <div className="w-full rounded-2xl border border-border/40 bg-card/30 p-4 sm:p-5 flex flex-col gap-3.5">
          {/* Top Stage Header (monochrome text, avoid red) */}
          <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-2">
            <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              {stageLabel}
            </span>
          </div>

          {/* Player Names (No truncating) */}
          <div className="flex flex-col gap-1.5">
            <div className="text-lg sm:text-xl font-bold text-foreground">
              {p1}
            </div>
            <div className="font-mono text-[11px] font-semibold text-muted-foreground/60 uppercase">
              vs
            </div>
            <div className="text-lg sm:text-xl font-bold text-foreground">
              {p2}
            </div>
          </div>

          {/* Mobile Referee Row */}
          {match.refereeName && (
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-card/50 border border-border/50 text-xs">
              <span className="font-mono text-[11px] uppercase font-bold text-muted-foreground tracking-wider">
                {t('refereeShort')}
              </span>
              <span className="font-bold text-foreground truncate max-w-[200px]">
                {match.refereeName}
              </span>
            </div>
          )}

          {/* Action on Mobile: Start Match or On Deck Status */}
          <div className="pt-1 w-full flex flex-col gap-2">
            {onStartMatch ? (
              <Button
                type="button"
                onClick={() => onStartMatch(match.matchId)}
                disabled={isStartingMatch || Boolean(match.isPlayerBusy)}
                className={cn(
                  'w-full h-13 sm:h-14 rounded-xl sm:rounded-2xl font-black text-sm uppercase tracking-wider gap-2 shadow-none transition-all',
                  match.isPlayerBusy
                    ? 'border border-border/40 bg-muted/20 text-muted-foreground cursor-not-allowed opacity-80'
                    : 'bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer enabled:active:scale-95'
                )}
              >
                {isStartingMatch ? (
                  <Play className="size-4 fill-current" />
                ) : match.isPlayerBusy ? (
                  <Clock className="size-4" />
                ) : (
                  <Play className="size-4 fill-current" />
                )}
                <span>
                  {match.isPlayerBusy
                    ? match.busyPlayerName
                      ? `${match.busyPlayerName}: ${t('statusPlayerBusy')}`
                      : t('playerBusy')
                    : match.status === 'in_progress'
                    ? t('resumeMatch')
                    : t('startMatch')}
                </span>
              </Button>
            ) : (
              <div className="w-full h-11 rounded-xl border border-border/40 bg-muted/20 flex items-center justify-center font-mono text-xs uppercase tracking-wider font-bold text-muted-foreground">
                {t('onDeck')}
              </div>
            )}

            {match.isPlayerBusy && (
              <span className="font-mono text-[11px] text-center text-muted-foreground">
                {match.busyPlayerName ? `${match.busyPlayerName} — ${t('playerInAnotherMatch')}` : t('playerInAnotherMatch')}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

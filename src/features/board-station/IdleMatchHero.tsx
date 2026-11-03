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
      <div className="w-full flex flex-col items-center justify-center text-center py-8 sm:py-16 px-4">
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
    <div className="w-full flex flex-col items-center py-4 sm:py-8 lg:py-12 px-2 sm:px-6">
      {/* Stage Context - Clean flat text */}
      <div className="mb-2 sm:mb-4">
        <span className="font-mono text-xs sm:text-sm uppercase tracking-widest text-muted-foreground font-semibold">
          {stageLabel}
        </span>
      </div>

      {/* Flat Matchup: Names legible across all viewports, zero enclosing boxes */}
      <div className="w-full max-w-5xl flex flex-col sm:grid sm:grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 lg:gap-8 my-2 text-center">
        {/* Player 1 */}
        <div className="w-full sm:text-right min-w-0">
          <span className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-black text-foreground tracking-tight block">
            {p1}
          </span>
        </div>

        {/* VS Divider */}
        <div className="flex items-center justify-center px-2 py-0.5 sm:py-0">
          <span className="font-mono text-xs sm:text-lg lg:text-2xl font-black text-muted-foreground/50 tracking-wider uppercase">
            VS
          </span>
        </div>

        {/* Player 2 */}
        <div className="w-full sm:text-left min-w-0">
          <span className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-black text-foreground tracking-tight block">
            {p2}
          </span>
        </div>
      </div>

      {/* Referee (if present) - Flat inline text without enclosing cards */}
      {match.refereeName && (
        <div className="mt-3 flex items-center gap-1.5 text-xs sm:text-sm text-muted-foreground">
          <span className="font-mono font-bold uppercase tracking-wider">{t('refereeShort')}:</span>
          <span className="font-extrabold text-foreground">{match.refereeName}</span>
        </div>
      )}

      {/* Action Button: Start Match (or on deck status) - Flat, clean action */}
      <div className="mt-5 sm:mt-6 w-full max-w-sm sm:max-w-md flex flex-col items-center justify-center gap-2">
        {onStartMatch ? (
          <Button
            type="button"
            onClick={() => onStartMatch(match.matchId)}
            disabled={isStartingMatch || Boolean(match.isPlayerBusy)}
            className={cn(
              'w-full h-12 sm:h-13 rounded-xl sm:rounded-2xl font-black text-sm uppercase tracking-wider gap-2 shadow-none transition-all',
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
          <span className="font-mono text-xs text-muted-foreground text-center">
            {match.busyPlayerName ? `${match.busyPlayerName} — ${t('playerInAnotherMatch')}` : t('playerInAnotherMatch')}
          </span>
        )}
      </div>
    </div>
  );
}

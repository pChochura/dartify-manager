'use client';

import { Clock, Lock, Target } from 'lucide-react';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Translator } from './model';
import type { BoardRow, MatchRow, TournamentRow } from '@/types/rows';

interface Props {
  t: Translator;
  board: BoardRow;
  tournament: TournamentRow;
  currentMatch: MatchRow | null;
  onLock: () => void;
}

/** Waiting screen shown when no match is assigned to this board. */
export function IdleStationScreen({
  t,
  board,
  tournament,
  currentMatch,
  onLock: handleLockStation,
}: Props) {
  return (
    <div className="min-h-[100dvh] bg-transparent text-foreground flex flex-col justify-between selection:bg-primary/20 select-none p-4 sm:p-6 font-sans relative z-10">
      {/* Top Bar */}
      <header className="w-full max-w-xl mx-auto flex items-center justify-between pb-4 border-b border-border/40">
        <div className="flex items-center gap-2.5">
          <Badge
            variant="outline"
            className="font-mono text-xs sm:text-sm font-black px-3 py-1 bg-primary/10 border-primary/25 text-primary"
          >
            #{board.board_number}
          </Badge>
          <div>
            <h1 className="font-bold text-sm sm:text-base leading-tight text-foreground">
              {t('boardTitle', { number: board.board_number })}
            </h1>
            <p className="text-[11px] text-muted-foreground truncate max-w-[180px] sm:max-w-xs">
              {tournament.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleLockStation}
            className="rounded-xl h-9 text-xs font-semibold gap-1.5 border-border/70 text-muted-foreground hover:text-foreground"
            title={t('lockPanel')}
          >
            <Lock className="size-3.5" />
            <span className="hidden sm:inline">{t('lockPanel')}</span>
          </Button>

          <ThemeToggle />
          <LanguageSwitcher />
        </div>
      </header>

      {/* Center Idle Waiting Translucent Card */}
      <div className="w-full max-w-md mx-auto rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs p-6 sm:p-8 flex flex-col items-center text-center gap-5 my-auto">
        <div className="relative">
          <div className="size-20 sm:size-24 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-xs">
            <Target className="size-10 sm:size-12 stroke-[1.75] motion-safe:animate-pulse" />
          </div>
          <span className="absolute -top-1 -right-1 flex size-3.5">
            <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full size-3.5 bg-emerald-500" />
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
            {t('idleTitle')}
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-xs">
            {t('idleSubtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-muted/20 border border-border/60 text-xs font-semibold text-muted-foreground shadow-2xs">
          <Clock className="size-3.5 text-primary" />
          <span>{t('waitingNextMatch')}</span>
        </div>

        {/* Small venue instructions card */}
        <div className="w-full bg-background/30 border border-border/50 rounded-xl p-3.5 flex flex-col gap-1.5 text-left shadow-xs mt-2">
          <div className="flex items-center justify-between text-xs font-bold text-foreground">
            <span>{t('stationActive')}</span>
            <span className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-wider">
              {t('onlineBadge')}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground/80 leading-relaxed">
            {t('stationActiveDesc', { number: board.board_number })}
          </p>
        </div>
      </div>

      {/* Footer */}
      <footer className="w-full max-w-xl mx-auto flex items-center justify-between pt-4 border-t border-border/40 text-[11px] text-muted-foreground">
        <span>{t('gameFormat', { format: currentMatch?.game_mode || tournament.game_mode })}</span>
        <span>{t('firstToLegs', { count: currentMatch?.legs_to_win ?? tournament.legs_to_win })}</span>
      </footer>
    </div>
  );
}

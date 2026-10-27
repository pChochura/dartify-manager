'use client';

import { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Clock, Lock, Menu, Target, X } from '@/components/icons';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useDismissOnBack } from '@/hooks/useDismissOnBack';
import type { Translator } from './model';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import type { BoardDispatchMode } from '@/domain/tournament/board-allocation';
import { StationNextMatchStrip } from './StationNextMatchStrip';

interface Props {
  t: Translator;
  board: BoardRow;
  tournament: TournamentRow;
  currentMatch: MatchRow | null;
  tournamentMatches?: MatchRow[];
  tournamentPlayers?: PlayerRow[];
  tournamentBoards?: BoardRow[];
  onLock: () => void;
}

/** Waiting screen shown when no match is assigned to this board. */
export function IdleStationScreen({
  t,
  board,
  tournament,
  currentMatch,
  tournamentMatches = [],
  tournamentPlayers = [],
  tournamentBoards,
  onLock: handleLockStation,
}: Props) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const tNav = useTranslations('Nav');
  const tCommon = useTranslations('Common');

  // Close overlay on back button / swipe gesture
  useDismissOnBack({
    isOpen: mobileMenuOpen,
    onDismiss: () => setMobileMenuOpen(false),
  });

  // Handle ESC key and scroll lock for mobile menu
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [mobileMenuOpen]);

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

        {/* Controls: Lock + Menu on all screen sizes */}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleLockStation}
            className="rounded-xl h-9 text-xs font-semibold gap-1.5 border-border/70 text-muted-foreground hover:text-foreground px-2.5 sm:px-3"
            title={t('lockPanel')}
            aria-label={t('lockPanel')}
          >
            <Lock className="size-3.5" />
            <span className="hidden sm:inline">{t('lockPanel')}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setMobileMenuOpen(true)}
            className="rounded-xl h-9 w-9 border-border/70 bg-card/30 hover:bg-card/70 shadow-xs"
            aria-label={tNav('openMenu')}
          >
            <Menu className="size-4" />
          </Button>
        </div>
      </header>

      {/* Top Persistent Station Next Match Strip */}
      <div className="w-full max-w-xl mx-auto mt-2">
        <StationNextMatchStrip
          board={board}
          currentMatchId={currentMatch?.id}
          allMatches={tournamentMatches}
          tournamentPlayers={tournamentPlayers}
          dispatchMode={tournament.board_dispatch_mode as BoardDispatchMode}
          totalBoardsCount={tournamentBoards?.length}
          allBoardNumbers={tournamentBoards?.map((b) => b.board_number)}
          customGroupAssignments={(tournament.board_group_assignments ?? {}) as Record<number, number>}
          className="rounded-xl border border-border/40 bg-card/30"
        />
      </div>

      {/* Station Menu Sheet (All screen sizes) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50">
          {/* Backdrop Blur */}
          <div
            className="fixed inset-0 bg-background/80 backdrop-blur-md transition-opacity animate-in fade-in-0 duration-150"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Sliding Dialog Sheet */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tNav('navigation')}
            className="fixed inset-x-3 sm:inset-x-auto sm:right-6 top-3 sm:w-[400px] max-h-[calc(100vh-1.5rem)] overflow-y-auto rounded-3xl border border-border/60 bg-card/95 p-5 shadow-2xl backdrop-blur-2xl flex flex-col gap-4 animate-in fade-in-0 zoom-in-95 duration-150 z-50"
          >
            {/* Header: Station & Close Button */}
            <div className="flex items-center justify-between pb-3 border-b border-border/40">
              <div className="flex items-center gap-2.5">
                <Badge
                  variant="outline"
                  className="font-mono text-xs font-black px-2.5 py-0.5 bg-primary/10 border-primary/25 text-primary"
                >
                  #{board.board_number}
                </Badge>
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-bold truncate text-foreground">
                    {t('boardTitle', { number: board.board_number })}
                  </span>
                  <span className="text-[10px] text-muted-foreground truncate max-w-[180px]">
                    {tournament.name}
                  </span>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setMobileMenuOpen(false)}
                className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors shrink-0 flex items-center justify-center cursor-pointer border-0 shadow-none"
                aria-label={tNav('closeMenu')}
              >
                <X className="size-4" />
              </Button>
            </div>

            {/* Quick Actions List */}
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLockStation();
                }}
                className="w-full h-11 justify-start gap-3 rounded-2xl border-border/50 text-foreground font-semibold text-xs"
              >
                <Lock className="size-4 text-muted-foreground" />
                <span>{t('lockPanel')}</span>
              </Button>
            </div>

            {/* Footer Utilities Divider */}
            <div className="border-t border-border/40 pt-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-muted-foreground">
                  {tCommon('theme')}
                </span>
                <ThemeToggle />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-muted-foreground">
                  {tCommon('language')}
                </span>
                <LanguageSwitcher />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Center Idle Waiting Translucent Card */}
      <div className="w-full max-w-md mx-auto rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs p-6 sm:p-8 flex flex-col items-center text-center gap-5 my-auto">
        <div className="relative">
          <Target className="size-16 sm:size-20 text-muted-foreground" />
          <span className="absolute -top-1 -right-1 size-3.5 rounded-full bg-emerald-500" />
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
          <Clock className="size-3.5 text-muted-foreground" />
          <span>{t('waitingNextMatch')}</span>
        </div>

        {/* Next Match on this Station */}
        {tournamentMatches.length > 0 && (
          <div className="w-full">
            <StationNextMatchStrip
              board={board}
              currentMatchId={currentMatch?.id}
              allMatches={tournamentMatches}
              tournamentPlayers={tournamentPlayers}
              dispatchMode={tournament.board_dispatch_mode as BoardDispatchMode}
              totalBoardsCount={tournamentBoards?.length}
              allBoardNumbers={tournamentBoards?.map((b) => b.board_number)}
              customGroupAssignments={(tournament.board_group_assignments ?? {}) as Record<number, number>}
              className="rounded-xl border border-border/50 bg-card/40"
            />
          </div>
        )}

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
      <footer className="w-full max-w-xl mx-auto flex items-center justify-between pt-2 text-[11px] text-muted-foreground">
        <span>{t('gameFormat', { format: currentMatch?.game_mode || tournament.game_mode })}</span>
        <span>{t('firstToLegs', { count: currentMatch?.legs_to_win ?? tournament.legs_to_win })}</span>
      </footer>
    </div>
  );
}

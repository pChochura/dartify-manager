'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AlertTriangle, ArrowLeft, Loader2, Play, Target } from '@/components/icons';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import type { BoardDispatchMode } from '@/domain/tournament/board-allocation';
import { parseTournamentPhases } from '@/domain/tournament/phases';
import { PreMatchGroupStandings } from './PreMatchGroupStandings';
import { StationNextMatchStrip } from '@/features/board-station/StationNextMatchStrip';

interface MatchIntentGuardScreenProps {
  tournament: TournamentRow;
  match: MatchRow;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  board?: BoardRow | null;
  tournamentMatches?: MatchRow[];
  tournamentPlayers?: PlayerRow[];
  tournamentBoards?: BoardRow[];
  isStarting?: boolean;
  onConfirmAndEnter: () => void;
  onCancel?: () => void;
  backHref?: string;
}

export function MatchIntentGuardScreen({
  tournament,
  match,
  player1,
  player2,
  board,
  tournamentMatches,
  tournamentPlayers,
  tournamentBoards,
  isStarting = false,
  onConfirmAndEnter,
  onCancel,
  backHref,
}: MatchIntentGuardScreenProps) {
  const t = useTranslations('Tournament.intentGuard');
  const tBoard = useTranslations('Tournament.boardPanel');

  const p1Name = player1?.nickname || tBoard('playerFallback1');
  const p2Name = player2?.nickname || tBoard('playerFallback2');
  const isCalling = match.status === 'calling';

  const qualifiersPerGroup = React.useMemo(() => {
    const phases = parseTournamentPhases(tournament.phases);
    const currentPhase = phases[match.phase_index ?? 0] || phases[0];
    return currentPhase?.qualifiersPerGroup ?? 2;
  }, [tournament.phases, match.phase_index]);

  return (
    <div className="min-h-[100dvh] bg-transparent text-foreground flex flex-col justify-between selection:bg-primary/20 select-none px-3.5 sm:px-6 py-3.5 sm:py-6 font-sans relative z-10 overflow-y-auto">
      {/* Top Bar */}
      <header className="w-full max-w-xl mx-auto flex items-center justify-between pb-3 sm:pb-4 pt-safe sm:pt-2 border-b border-border/40 shrink-0">
        <div className="flex items-center gap-2.5">
          {board?.board_number != null ? (
            <Badge
              variant="outline"
              className="font-mono text-xs sm:text-sm font-black px-3 py-1 bg-primary/10 border-primary/25 text-primary"
            >
              #{board.board_number}
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="font-mono text-xs font-bold px-2.5 py-1 bg-primary/10 border-primary/25 text-primary gap-1"
            >
              <Target className="size-3.5" />
              <span>{t('matchBadge')}</span>
            </Badge>
          )}

          <div>
            <h1 className="font-bold text-sm sm:text-base leading-tight text-foreground">
              {board?.board_number != null
                ? tBoard('boardTitle', { number: board.board_number })
                : tournament.name}
            </h1>
            <p className="text-[11px] text-muted-foreground truncate max-w-[180px] sm:max-w-xs">
              {tournament.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <LanguageSwitcher />
        </div>
      </header>

      {/* Station Upcoming Match Strip */}
      {tournamentMatches && tournamentMatches.length > 0 && (
        <div className="w-full max-w-xl mx-auto my-2 shrink-0">
          <StationNextMatchStrip
            board={board}
            currentMatchId={match.id}
            allMatches={tournamentMatches}
            tournamentPlayers={tournamentPlayers}
            dispatchMode={tournament.board_dispatch_mode as BoardDispatchMode}
            totalBoardsCount={tournamentBoards?.length}
            allBoardNumbers={tournamentBoards?.map((b) => b.board_number)}
            customGroupAssignments={(tournament.board_group_assignments ?? {}) as Record<number, number>}
            className="rounded-xl border border-border/40 bg-card/30"
          />
        </div>
      )}

      {/* Center Intent Guard Modal / Card */}
      <div className="w-full max-w-xl mx-auto rounded-2xl sm:rounded-3xl border border-border/60 bg-card/40 backdrop-blur-[4px] p-4 sm:p-6 md:p-8 flex flex-col items-center gap-4 sm:gap-6 my-auto shrink-0">
        {/* Format & Status Strip */}
        <div className="w-full flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
            <span className="font-bold uppercase text-foreground">
              {match.game_mode || tournament.game_mode}
            </span>
            <span>•</span>
            <span>
              {tBoard('firstToLegs', { count: match.legs_to_win ?? tournament.legs_to_win })}
            </span>
          </div>

          <Badge
            variant="outline"
            className={`font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
              isCalling
                ? 'bg-amber-500/15 border-amber-500/30 text-amber-800 dark:text-amber-400'
                : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-800 dark:text-emerald-400'
            }`}
          >
            {isCalling ? t('callingBadge') : t('inProgressBadge')}
          </Badge>
        </div>

        {/* Big Matchup Card */}
        <div className="w-full grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 p-3.5 sm:p-5 rounded-2xl bg-card/40 border border-border/50">
          {/* Player 1 */}
          <div className="flex flex-col items-start text-left min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 max-w-full">
              <span className="font-black text-base sm:text-xl text-foreground truncate tracking-tight">
                {p1Name}
              </span>
              {player1?.seed_number != null && (
                <Badge
                  variant="outline"
                  className="font-mono text-[10px] px-1.5 py-0 border-border/60 text-muted-foreground shrink-0"
                >
                  #{player1.seed_number}
                </Badge>
              )}
            </div>
            <span className="text-[10px] sm:text-[11px] text-muted-foreground mt-0.5 truncate max-w-full">
              {tournament.team_format === 'doubles' && player1?.team_player1_name && player1?.team_player2_name
                ? `A: ${player1.team_player1_name} • B: ${player1.team_player2_name}`
                : tBoard('playerFallback1')}
            </span>
          </div>

          {/* VS Divider */}
          <div className="flex items-center justify-center px-1">
            <span className="size-7 sm:size-9 rounded-full bg-muted/30 border border-border/50 font-mono text-[10px] sm:text-xs font-black text-muted-foreground flex items-center justify-center shrink-0">
              VS
            </span>
          </div>

          {/* Player 2 */}
          <div className="flex flex-col items-end text-right min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 max-w-full justify-end">
              {player2?.seed_number != null && (
                <Badge
                  variant="outline"
                  className="font-mono text-[10px] px-1.5 py-0 border-border/60 text-muted-foreground shrink-0"
                >
                  #{player2.seed_number}
                </Badge>
              )}
              <span className="font-black text-base sm:text-xl text-foreground truncate tracking-tight">
                {p2Name}
              </span>
            </div>
            <span className="text-[10px] sm:text-[11px] text-muted-foreground mt-0.5 truncate max-w-full">
              {tournament.team_format === 'doubles' && player2?.team_player1_name && player2?.team_player2_name
                ? `A: ${player2.team_player1_name} • B: ${player2.team_player2_name}`
                : tBoard('playerFallback2')}
            </span>
          </div>
        </div>

        {/* Group Standings Before Match Starts */}
        {match.group_number != null && tournamentMatches && tournamentPlayers && (
          <PreMatchGroupStandings
            groupNumber={match.group_number}
            matches={tournamentMatches}
            players={tournamentPlayers}
            player1Id={match.player1_id}
            player2Id={match.player2_id}
            qualifiersPerGroup={qualifiersPerGroup}
          />
        )}

        {/* Warning Banner with High-Contrast WCAG-Compliant Typography */}
        <div className="w-full p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 sm:gap-3">
          <AlertTriangle className="size-4 sm:size-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div className="flex flex-col gap-0.5 sm:gap-1 text-xs leading-relaxed">
            <span className="font-bold tracking-tight text-amber-950 dark:text-amber-100">
              {t('title')}
            </span>
            <p className="text-amber-900/90 dark:text-amber-200/90 text-[11px] sm:text-xs leading-relaxed">
              {t('warning', { p1: p1Name, p2: p2Name })}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="w-full flex flex-col gap-2 pt-1 sm:pt-2">
          <Button
            type="button"
            disabled={isStarting}
            onClick={onConfirmAndEnter}
            className="w-full h-11 sm:h-13 rounded-xl sm:rounded-2xl font-black text-sm sm:text-base bg-primary hover:bg-primary/90 text-primary-foreground gap-2.5 enabled:active:scale-[0.98] transition-transform"
          >
            {isStarting ? (
              <>
                <Loader2 className="size-5 animate-spin" />
                <span>{tBoard('verifying')}</span>
              </>
            ) : (
              <>
                <Play className="size-4 fill-current" />
                <span>{isCalling ? t('startAndScore') : t('confirmAndScore')}</span>
              </>
            )}
          </Button>

          {onCancel ? (
            <Button
              type="button"
              variant="ghost"
              onClick={onCancel}
              disabled={isStarting}
              className="w-full h-9 sm:h-10 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/30"
            >
              {t('cancelReturn')}
            </Button>
          ) : backHref ? (
            <Button
              asChild
              variant="ghost"
              className="w-full h-9 sm:h-10 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/30 gap-1.5"
            >
              <Link href={backHref} replace>
                <ArrowLeft className="size-3.5 rtl:-scale-x-100" />
                <span>{t('backToTournament')}</span>
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Footer */}
      <footer className="w-full max-w-xl mx-auto flex items-center justify-between pt-3 sm:pt-4 text-[11px] text-muted-foreground shrink-0 pb-safe">
        <span>{tournament.name}</span>
        <span>
          {board?.board_number != null
            ? tBoard('boardTitle', { number: board.board_number })
            : t('unassignedBoard')}
        </span>
      </footer>
    </div>
  );
}

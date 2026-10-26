'use client';

import Link from 'next/link';
import { Trophy, CheckCircle2, UserX, AlertTriangle, RotateCcw, Loader2, Play, ArrowLeftRight } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { MatchSide, SettlementMode, SettlementState } from '@/domain/tournament/manage-match';
import type { Translator } from './model';
import type { MatchRow, PlayerRow } from '@/types/rows';

interface Props {
  t: Translator;
  tModal: Translator;
  match: MatchRow;
  legsToWin: number;
  playerMap: Map<string, PlayerRow>;
  settlement: SettlementState;
  isSubmitting: boolean;
  isCompleted?: boolean;
  isResetting?: boolean;
  onReset?: () => void;
  isReopening?: boolean;
  onReopen?: () => void;
  onSetMode: (mode: SettlementMode) => void;
  onSetLegs: (side: MatchSide, legs: number) => void;
  onSetQuickWinner: (side: MatchSide) => void;
  onSetWinner: (winnerId: string | null) => void;
  onSubstitutePlayer?: (player: PlayerRow) => void;
}

/** Unified score settlement and walkover outcome controls. */
export function ScoreSettlementSection({
  t,
  tModal,
  match,
  legsToWin,
  playerMap,
  settlement,
  isSubmitting,
  isCompleted = false,
  isResetting = false,
  onReset,
  isReopening = false,
  onReopen,
  onSetMode,
  onSetLegs,
  onSetQuickWinner,
  onSetWinner,
  onSubstitutePlayer,
}: Props) {
  const { mode, p1Legs, p2Legs, winnerId } = settlement;
  const p1 = match.player1_id ? playerMap.get(match.player1_id) : null;
  const p2 = match.player2_id ? playerMap.get(match.player2_id) : null;
  const scoreOptions = Array.from({ length: legsToWin + 1 }, (_, i) => i);

  return (
    <div className="px-5 py-4 flex flex-col gap-4 min-w-0 w-full">
      {/* Section Header & Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 min-w-0 truncate">
          <Trophy className="size-3.5 text-primary shrink-0" />
          <span className="truncate">
            {tModal('scoreSection')}
            {mode === 'score' && ` (${t('firstToLegs', { count: legsToWin })})`}
          </span>
        </span>

        {/* Unboxed Mode Tab Switcher */}
        <div
          role="tablist"
          aria-label={tModal('scoreSection')}
          className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 bg-transparent border-0 p-0 shrink-0 w-full sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'score'}
            onClick={() => onSetMode('score')}
            disabled={isSubmitting}
            className={cn(
              'flex items-center justify-center text-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-xl transition-all duration-150 cursor-pointer w-full sm:w-auto',
              mode === 'score'
                ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                : 'border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
            )}
          >
            <Trophy className="size-3 text-primary shrink-0" />
            <span>{tModal('modeScore')}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'walkover'}
            onClick={() => onSetMode('walkover')}
            disabled={isSubmitting}
            className={cn(
              'flex items-center justify-center text-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-xl transition-all duration-150 cursor-pointer w-full sm:w-auto',
              mode === 'walkover'
                ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                : 'border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
            )}
          >
            <UserX className="size-3 text-amber-500 shrink-0" />
            <span>{tModal('modeWalkover')}</span>
          </button>
        </div>
      </div>

      {isCompleted && (() => {
        const isWalkover =
          match.status === 'walkover' ||
          (match.player1_legs_won === 0 && match.player2_legs_won === 0 && Boolean(match.winner_id));

        return (
          <div className="p-3.5 rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] flex flex-col gap-2.5">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="flex flex-col gap-1 min-w-0 flex-1">
                <span className="text-xs font-bold text-amber-500 flex items-center gap-1.5">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  {isWalkover ? tModal('walkoverSettledBadge') : tModal('completedMatchBadge')}
                </span>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {isWalkover ? tModal('walkoverSettledNotice') : tModal('editCompletedNotice')}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-start sm:self-center flex-wrap">
                {onReopen && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isSubmitting || isReopening || isResetting}
                    onClick={onReopen}
                    className="h-8 px-3 rounded-xl text-xs font-semibold border-amber-500/40 text-amber-500 dark:text-amber-400 hover:bg-amber-500/10 hover:text-amber-400 shrink-0 gap-1.5"
                    title={isWalkover ? tModal('undoWalkoverDesc') : undefined}
                  >
                    {isReopening ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin shrink-0" />
                        <span>{isWalkover ? tModal('undoingWalkover') : tModal('reopeningMatch')}</span>
                      </>
                    ) : (
                      <>
                        <RotateCcw className="size-3.5 shrink-0" />
                        <span>{isWalkover ? tModal('undoWalkover') : tModal('reopenMatch')}</span>
                      </>
                    )}
                  </Button>
                )}
                {onReset && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isSubmitting || isReopening || isResetting}
                    onClick={onReset}
                    className="h-8 px-3 rounded-xl text-xs font-semibold border-border/60 bg-muted/20 text-muted-foreground hover:text-destructive hover:border-destructive/40 hover:bg-destructive/10 shrink-0 gap-1.5 transition-colors enabled:active:scale-[0.96]"
                    title={tModal('resetMatchDesc')}
                  >
                    {isResetting ? (
                      <Loader2 className="size-3.5 animate-spin shrink-0" />
                    ) : (
                      <RotateCcw className="size-3.5 shrink-0" />
                    )}
                    <span>{tModal('resetMatch')}</span>
                  </Button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {!isCompleted && match.status === 'in_progress' && (
        <div className="p-3.5 rounded-2xl border border-sky-500/30 bg-sky-500/[0.06] flex flex-col gap-2.5">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex flex-col gap-1 min-w-0 flex-1">
              <span className="text-xs font-bold text-sky-500 flex items-center gap-1.5">
                <Play className="size-3.5 fill-current shrink-0" />
                {tModal('inProgressMatchBadge')}
              </span>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                {tModal('inProgressMatchNotice')}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
              {onReset && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSubmitting || isReopening || isResetting}
                  onClick={onReset}
                  className="h-8 px-3 rounded-xl text-xs font-semibold border-border/60 bg-muted/20 text-muted-foreground hover:text-destructive hover:border-destructive/40 hover:bg-destructive/10 shrink-0 gap-1.5 transition-colors enabled:active:scale-[0.96]"
                  title={tModal('resetMatchDesc')}
                >
                  {isResetting ? (
                    <Loader2 className="size-3.5 animate-spin shrink-0" />
                  ) : (
                    <RotateCcw className="size-3.5 shrink-0" />
                  )}
                  <span>{tModal('resetMatch')}</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {mode === 'score' ? (
        /* Regular Match Score Settlement */
        <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border/40 rounded-2xl border border-border/40 bg-card/15 overflow-hidden min-w-0 w-full">
          {/* Player 1 Half */}
          <div className="p-4 flex flex-col gap-2.5 min-w-0 overflow-hidden">
            <div className="flex items-center justify-between min-w-0 gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider truncate">
                  {tModal('player1')}
                </span>
                {p1?.seed_number && (
                  <span className="text-[10px] font-mono font-semibold text-muted-foreground shrink-0">
                    #{p1.seed_number}
                  </span>
                )}
              </div>

              {winnerId === match.player1_id ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-400 shrink-0">
                  <Trophy className="size-3" />
                  <span>{tModal('winnerBadge')}</span>
                </span>
              ) : (
                match.player1_id && (
                  <button
                    type="button"
                    onClick={() => onSetQuickWinner('p1')}
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:underline transition-colors cursor-pointer shrink-0"
                    title={tModal('setWinnerBtn')}
                  >
                    <Trophy className="size-3 text-muted-foreground" />
                    <span>{tModal('setWinnerBtn')}</span>
                  </button>
                )
              )}
            </div>

            <div className="flex items-center justify-between gap-2 min-w-0">
              {p1 ? (
                <Link
                  href={`/player/${p1.user_id || p1.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-sm truncate hover:underline hover:text-primary transition-colors flex-1 min-w-0"
                  title={p1.nickname}
                >
                  {p1.nickname}
                </Link>
              ) : (
                <span className="font-bold text-sm truncate text-muted-foreground flex-1 min-w-0">{tModal('player1')}</span>
              )}

              {!isCompleted && p1 && onSubstitutePlayer && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onSubstitutePlayer(p1)}
                  className="h-7 px-2 text-[11px] font-medium text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg gap-1 shrink-0 cursor-pointer"
                  title={tModal('substitutePlayerDesc')}
                >
                  <ArrowLeftRight className="size-3 text-primary" />
                  <span className="hidden sm:inline">{tModal('substitutePlayer')}</span>
                </Button>
              )}
            </div>

            {/* Score Selector */}
            <div className="flex items-center gap-2 mt-1 min-w-0 flex-wrap">
              <input
                type="number"
                min={0}
                max={legsToWin}
                value={p1Legs}
                disabled={isSubmitting}
                onChange={(e) => onSetLegs('p1', Math.max(0, parseInt(e.target.value, 10) || 0))}
                className="w-12 h-9 px-1.5 py-0.5 rounded-xl border border-border/70 bg-background text-base font-mono font-bold text-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                {scoreOptions.map((num) => (
                  <Button
                    key={num}
                    type="button"
                    size="sm"
                    variant={p1Legs === num ? 'default' : 'outline'}
                    disabled={isSubmitting}
                    onClick={() => onSetLegs('p1', num)}
                    className={cn(
                      'h-9 w-9 p-0 text-xs sm:text-sm font-mono font-bold rounded-xl shrink-0 enabled:active:scale-[0.96]',
                      p1Legs === num
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'border border-border/50 hover:bg-muted/30'
                    )}
                  >
                    {num}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          {/* Player 2 Half */}
          <div className="p-4 flex flex-col gap-2.5 min-w-0 overflow-hidden">
            <div className="flex items-center justify-between min-w-0 gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider truncate">
                  {tModal('player2')}
                </span>
                {p2?.seed_number && (
                  <span className="text-[10px] font-mono font-semibold text-muted-foreground shrink-0">
                    #{p2.seed_number}
                  </span>
                )}
              </div>

              {winnerId === match.player2_id ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-400 shrink-0">
                  <Trophy className="size-3" />
                  <span>{tModal('winnerBadge')}</span>
                </span>
              ) : (
                match.player2_id && (
                  <button
                    type="button"
                    onClick={() => onSetQuickWinner('p2')}
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:underline transition-colors cursor-pointer shrink-0"
                    title={tModal('setWinnerBtn')}
                  >
                    <Trophy className="size-3 text-muted-foreground" />
                    <span>{tModal('setWinnerBtn')}</span>
                  </button>
                )
              )}
            </div>

            <div className="flex items-center justify-between gap-2 min-w-0">
              {p2 ? (
                <Link
                  href={`/player/${p2.user_id || p2.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-sm truncate hover:underline hover:text-primary transition-colors flex-1 min-w-0"
                  title={p2.nickname}
                >
                  {p2.nickname}
                </Link>
              ) : (
                <span className="font-bold text-sm truncate text-muted-foreground flex-1 min-w-0">{tModal('player2')}</span>
              )}

              {!isCompleted && p2 && onSubstitutePlayer && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onSubstitutePlayer(p2)}
                  className="h-7 px-2 text-[11px] font-medium text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg gap-1 shrink-0 cursor-pointer"
                  title={tModal('substitutePlayerDesc')}
                >
                  <ArrowLeftRight className="size-3 text-primary" />
                  <span className="hidden sm:inline">{tModal('substitutePlayer')}</span>
                </Button>
              )}
            </div>

            {/* Score Selector */}
            <div className="flex items-center gap-2 mt-1 min-w-0 flex-wrap">
              <input
                type="number"
                min={0}
                max={legsToWin}
                value={p2Legs}
                disabled={isSubmitting}
                onChange={(e) => onSetLegs('p2', Math.max(0, parseInt(e.target.value, 10) || 0))}
                className="w-12 h-9 px-1.5 py-0.5 rounded-xl border border-border/70 bg-background text-base font-mono font-bold text-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                {scoreOptions.map((num) => (
                  <Button
                    key={num}
                    type="button"
                    size="sm"
                    variant={p2Legs === num ? 'default' : 'outline'}
                    disabled={isSubmitting}
                    onClick={() => onSetLegs('p2', num)}
                    className={cn(
                      'h-9 w-9 p-0 text-xs sm:text-sm font-mono font-bold rounded-xl shrink-0 enabled:active:scale-[0.96]',
                      p2Legs === num
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'border border-border/50 hover:bg-muted/30'
                    )}
                  >
                    {num}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Walkover Outcome Selection */
        <div className="flex flex-col gap-3 min-w-0">
          <p className="text-xs text-muted-foreground">
            {tModal('walkoverPrompt')}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border/40 rounded-2xl border border-border/40 bg-card/15 overflow-hidden min-w-0 w-full">
            {/* Player 1 Walkover Option */}
            <button
              type="button"
              disabled={!match.player1_id || isSubmitting}
              onClick={() => onSetWinner(match.player1_id || null)}
              className={cn(
                'p-4 flex flex-col gap-2 text-left transition-all cursor-pointer min-w-0 overflow-hidden',
                winnerId === match.player1_id
                  ? 'bg-primary/[0.08] text-foreground font-semibold shadow-xs'
                  : 'hover:bg-muted/20 text-muted-foreground hover:text-foreground'
              )}
            >
              <div className="flex items-center justify-between min-w-0 gap-2">
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground truncate">
                  {tModal('player1')}
                </span>
                {winnerId === match.player1_id && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-400 shrink-0">
                    <Trophy className="size-3" />
                    <span>{tModal('winnerBadge')}</span>
                  </span>
                )}
              </div>

              <span className="font-bold text-sm text-foreground truncate">
                {p1?.nickname || tModal('player1')}
              </span>

              <span className="text-xs text-muted-foreground leading-relaxed flex items-center gap-1.5 mt-0.5">
                {winnerId === match.player1_id ? (
                  <>
                    <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                    <span className="text-foreground font-medium">
                      {tModal('playerAwardedWalkover', { name: p1?.nickname || tModal('player1') })}
                    </span>
                  </>
                ) : (
                  <span>{tModal('playerAwardedWalkover', { name: p1?.nickname || tModal('player1') })}</span>
                )}
              </span>
            </button>

            {/* Player 2 Walkover Option */}
            <button
              type="button"
              disabled={!match.player2_id || isSubmitting}
              onClick={() => onSetWinner(match.player2_id || null)}
              className={cn(
                'p-4 flex flex-col gap-2 text-left transition-all cursor-pointer min-w-0 overflow-hidden',
                winnerId === match.player2_id
                  ? 'bg-primary/[0.08] text-foreground font-semibold shadow-xs'
                  : 'hover:bg-muted/20 text-muted-foreground hover:text-foreground'
              )}
            >
              <div className="flex items-center justify-between min-w-0 gap-2">
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground truncate">
                  {tModal('player2')}
                </span>
                {winnerId === match.player2_id && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-400 shrink-0">
                    <Trophy className="size-3" />
                    <span>{tModal('winnerBadge')}</span>
                  </span>
                )}
              </div>

              <span className="font-bold text-sm text-foreground truncate">
                {p2?.nickname || tModal('player2')}
              </span>

              <span className="text-xs text-muted-foreground leading-relaxed flex items-center gap-1.5 mt-0.5">
                {winnerId === match.player2_id ? (
                  <>
                    <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                    <span className="text-foreground font-medium">
                      {tModal('playerAwardedWalkover', { name: p2?.nickname || tModal('player2') })}
                    </span>
                  </>
                ) : (
                  <span>{tModal('playerAwardedWalkover', { name: p2?.nickname || tModal('player2') })}</span>
                )}
              </span>
            </button>
          </div>

          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {tModal('walkoverDesc')}
          </p>
        </div>
      )}
    </div>
  );
}

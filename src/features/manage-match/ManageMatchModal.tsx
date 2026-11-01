'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  AlertCircle,
  RotateCcw,
  Loader2,
  Minus,
  Plus,
  ArrowLeftRight,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { isMatchSettled } from '@/domain/tournament/manage-match';
import { substitutePlayerAction } from '@/app/dashboard/tournaments/actions';
import { SubstitutePlayerDialog } from '@/features/roster-manager/SubstitutePlayerDialog';
import type { Translator } from './model';
import { useManageMatch } from './useManageMatch';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';
import { cn } from '@/lib/utils';

interface ManageMatchModalProps {
  tournamentId: string;
  match: MatchRow | null;
  isOpen: boolean;
  onClose: () => void;
  legsToWin: number;
  players: PlayerRow[];
  boards: BoardRow[];
  allMatches: MatchRow[];
  onMatchUpdated?: (updated: MatchRow) => void;
}

export function ManageMatchModal({
  tournamentId,
  match,
  isOpen,
  onClose,
  legsToWin,
  players,
  boards,
  onMatchUpdated,
}: ManageMatchModalProps) {
  const tBracket = useTranslations('Tournament.bracket') as unknown as Translator;
  const tModal = useTranslations('Tournament.manageMatchModal') as unknown as Translator;
  const tCommon = useTranslations('Common');
  const state = useManageMatch({ tournamentId, match, legsToWin, onClose, onMatchUpdated });
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [substitutingPlayer, setSubstitutingPlayer] = useState<PlayerRow | null>(null);

  if (!match) return null;

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const p1 = match.player1_id ? playerMap.get(match.player1_id) : null;
  const p2 = match.player2_id ? playerMap.get(match.player2_id) : null;
  const isCompleted = isMatchSettled(match);
  const scoreOptions = Array.from({ length: state.currentLegsToWin + 1 }, (_, i) => i);
  const currentAssignedBoard = boards.find((b) => b.id === state.selectedBoardId);

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && !state.isSavingAll && onClose()}>
        <DialogContent className="max-w-md sm:max-w-lg">
          {/* Clean Top Bar: Direct Title & Subtitle without any boxed icons */}
          <DialogHeader onClose={state.isSavingAll ? undefined : onClose}>
            <DialogTitle>
              {match.group_number !== null
                ? `${tBracket('groupLetter', { letter: formatGroupLetter(match.group_number) })} • ${tBracket('match', { order: match.match_order })}`
                : tModal('subtitle', { round: match.round, order: match.match_order })}
            </DialogTitle>
            <DialogDescription>
              {isCompleted
                ? tModal('completedMatchBadge')
                : match.status === 'calling'
                ? tModal('callingMatchBadge')
                : match.status === 'in_progress'
                ? tModal('inProgressMatchBadge')
                : tModal('title')}
            </DialogDescription>
          </DialogHeader>

          {/* Uniform Settings Form */}
          <DialogBody className="p-5 gap-4">
            {state.actionError && (
              <div className="px-3.5 py-2 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span className="font-medium">{state.actionError}</span>
              </div>
            )}

            <div className="divide-y divide-border/40 border border-border/40 rounded-2xl bg-card/25 overflow-hidden">
              {/* Setting 1: Mode (Score vs Walkover) */}
              <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <span className="text-xs font-semibold text-foreground block">
                    {tModal('scoreSection')}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {state.settlement.mode === 'score' ? tModal('modeScore') : tModal('modeWalkover')}
                  </span>
                </div>

                {/* Segmented Control for Mode Selection */}
                <div className="p-1 rounded-xl bg-muted/20 border border-border/40 grid grid-cols-2 gap-1 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => state.setMode('score')}
                    className={cn(
                      'h-8 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center',
                      state.settlement.mode === 'score'
                        ? 'bg-card text-foreground border border-border/70 shadow-xs ring-1 ring-border/50'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/30'
                    )}
                  >
                    {tModal('modeScore')}
                  </button>
                  <button
                    type="button"
                    onClick={() => state.setMode('walkover')}
                    className={cn(
                      'h-8 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center',
                      state.settlement.mode === 'walkover'
                        ? 'bg-card text-foreground border border-border/70 shadow-xs ring-1 ring-border/50'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/30'
                    )}
                  >
                    {tModal('modeWalkover')}
                  </button>
                </div>
              </div>

              {/* Setting 2: Score or Walkover Winner */}
              {state.settlement.mode === 'score' ? (
                <div className="p-3.5 sm:p-4 flex flex-col gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {/* Player 1 Score Setting */}
                    <div className="p-3 rounded-xl border border-border/40 bg-background/50 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-1.5 min-w-0">
                        <span className="font-bold text-xs sm:text-sm text-foreground truncate">
                          {p1?.nickname || tModal('player1')}
                        </span>
                        {!isCompleted && p1 && (
                          <button
                            type="button"
                            onClick={() => setSubstitutingPlayer(p1)}
                            className="text-[11px] text-muted-foreground hover:text-primary transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                            title={tModal('substitutePlayerDesc')}
                          >
                            <ArrowLeftRight className="size-3" />
                            <span>{tModal('substitutePlayer')}</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1 flex-wrap">
                        {scoreOptions.map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => state.setLegs('p1', num)}
                            className={cn(
                              'size-8 rounded-lg font-mono text-xs font-bold transition-all cursor-pointer',
                              state.settlement.p1Legs === num
                                ? 'bg-primary text-primary-foreground shadow-xs'
                                : 'border border-border/40 bg-card text-muted-foreground hover:bg-muted/30 hover:text-foreground'
                            )}
                          >
                            {num}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Player 2 Score Setting */}
                    <div className="p-3 rounded-xl border border-border/40 bg-background/50 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-1.5 min-w-0">
                        <span className="font-bold text-xs sm:text-sm text-foreground truncate">
                          {p2?.nickname || tModal('player2')}
                        </span>
                        {!isCompleted && p2 && (
                          <button
                            type="button"
                            onClick={() => setSubstitutingPlayer(p2)}
                            className="text-[11px] text-muted-foreground hover:text-primary transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                            title={tModal('substitutePlayerDesc')}
                          >
                            <ArrowLeftRight className="size-3" />
                            <span>{tModal('substitutePlayer')}</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1 flex-wrap">
                        {scoreOptions.map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => state.setLegs('p2', num)}
                            className={cn(
                              'size-8 rounded-lg font-mono text-xs font-bold transition-all cursor-pointer',
                              state.settlement.p2Legs === num
                                ? 'bg-primary text-primary-foreground shadow-xs'
                                : 'border border-border/40 bg-card text-muted-foreground hover:bg-muted/30 hover:text-foreground'
                            )}
                          >
                            {num}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Walkover Winner Selection (Segmented Control) */
                <div className="p-3.5 sm:p-4 flex flex-col gap-2.5">
                  <span className="text-xs font-semibold text-foreground">
                    {tModal('walkoverPrompt')}
                  </span>
                  <div className="p-1 rounded-2xl bg-muted/20 border border-border/40 grid grid-cols-2 gap-1.5 w-full">
                    <button
                      type="button"
                      onClick={() => state.setWinner(match.player1_id || null)}
                      className={cn(
                        'h-11 sm:h-12 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer truncate',
                        state.settlement.winnerId === match.player1_id
                          ? 'bg-card text-foreground border border-border/70 shadow-xs ring-1 ring-border/50'
                          : 'text-muted-foreground hover:text-foreground hover:bg-muted/30'
                      )}
                    >
                      <span className="truncate">{p1?.nickname || tModal('player1')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => state.setWinner(match.player2_id || null)}
                      className={cn(
                        'h-11 sm:h-12 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer truncate',
                        state.settlement.winnerId === match.player2_id
                          ? 'bg-card text-foreground border border-border/70 shadow-xs ring-1 ring-border/50'
                          : 'text-muted-foreground hover:text-foreground hover:bg-muted/30'
                      )}
                    >
                      <span className="truncate">{p2?.nickname || tModal('player2')}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Setting 3: Assigned Dartboard */}
              <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <label htmlFor="board-setting-select" className="text-xs font-semibold text-foreground block">
                    {tModal('boardSection')}
                  </label>
                  <span className="text-[11px] text-muted-foreground">
                    {currentAssignedBoard
                      ? tBracket('boardBadge', { number: currentAssignedBoard.board_number })
                      : tBracket('waitingBoard')}
                  </span>
                </div>

                <select
                  id="board-setting-select"
                  value={state.selectedBoardId}
                  onChange={(e) => state.selectBoard(e.target.value)}
                  className="h-9 px-3 rounded-xl border border-border/50 bg-background text-xs sm:text-sm font-medium focus:outline-none focus:ring-1 focus:ring-primary truncate sm:max-w-[210px] cursor-pointer"
                >
                  <option value="">{tModal('noBoard')}</option>
                  {boards.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.id === match.board_id
                        ? tModal('boardCurrent', { number: b.board_number })
                        : tModal('boardIdle', { number: b.board_number })}
                    </option>
                  ))}
                </select>
              </div>

              {/* Setting 4: Match Format (Legs to Win) */}
              <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <span className="text-xs font-semibold text-foreground block">
                    {tModal('formatSection')}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {tModal('legsToWinLabel', { bestOf: state.currentLegsToWin * 2 - 1 })}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center h-9 rounded-xl bg-background border border-border/60 p-0.5">
                    <button
                      type="button"
                      disabled={state.currentLegsToWin <= 1}
                      onClick={() => state.setCurrentLegsToWin(Math.max(1, state.currentLegsToWin - 1))}
                      className="size-7.5 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-30 cursor-pointer"
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <span className="font-mono font-bold text-xs px-2.5 min-w-[24px] text-center text-foreground tabular-nums">
                      {state.currentLegsToWin}
                    </span>
                    <button
                      type="button"
                      disabled={state.currentLegsToWin >= 21}
                      onClick={() => state.setCurrentLegsToWin(Math.min(21, state.currentLegsToWin + 1))}
                      className="size-7.5 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-30 cursor-pointer"
                    >
                      <Plus className="size-3.5" />
                    </button>
                  </div>

                  {match.status === 'pending' && (
                    <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none">
                      <Checkbox
                        checked={state.applyToAllPending}
                        onCheckedChange={(checked) => state.setApplyToAllPending(Boolean(checked))}
                        className="rounded-full"
                      />
                      <span className="text-[11px]">{tModal('applyToAllPendingLabel')}</span>
                    </label>
                  )}
                </div>
              </div>
            </div>
          </DialogBody>

          {/* Footer: Reset / Reopen on Left, Cancel & Save on Right */}
          <DialogFooter className="justify-between sm:justify-between">
            <div className="flex items-center gap-1.5">
              {isCompleted && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={state.isSavingAll || state.isReopeningMatch}
                  onClick={state.reopenMatch}
                  className="h-9 px-3 rounded-xl text-xs sm:text-sm font-semibold text-amber-500 hover:text-amber-400 hover:bg-amber-500/10 gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="size-3.5" />
                  <span>{tModal('reopenMatch')}</span>
                </Button>
              )}

              {(isCompleted || match.status === 'in_progress') && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={state.isSavingAll || state.isResettingMatch}
                  onClick={() => setShowResetConfirm(true)}
                  className="h-9 px-3 rounded-xl text-xs sm:text-sm font-semibold text-muted-foreground hover:text-destructive hover:bg-destructive/10 gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="size-3.5" />
                  <span>{tModal('resetMatch')}</span>
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={state.isSavingAll}
                onClick={onClose}
                className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={state.isSavingAll}
                onClick={state.saveAll}
                className="h-9 px-5 rounded-xl text-xs sm:text-sm font-bold gap-2 shadow-xs enabled:active:scale-[0.96]"
              >
                {state.isSavingAll ? (
                  <>
                    <Loader2 className="size-4 animate-spin shrink-0" />
                    <span>{tCommon('saving')}</span>
                  </>
                ) : (
                  <span>{tCommon('save')}</span>
                )}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Match Confirmation Dialog */}
      <Dialog open={showResetConfirm} onOpenChange={setShowResetConfirm}>
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => setShowResetConfirm(false)}>
            <DialogTitle className="truncate text-destructive">
              {tModal('resetMatchModalTitle')}
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="gap-3 p-5">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {tModal('resetMatchModalDesc')}
            </p>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={state.isResettingMatch}
              onClick={() => setShowResetConfirm(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60 transition-colors"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={state.isResettingMatch}
              onClick={async () => {
                await state.resetMatch();
                setShowResetConfirm(false);
              }}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {state.isResettingMatch ? (
                <>
                  <Loader2 className="size-4 animate-spin shrink-0" />
                  <span>{tModal('resettingMatch')}</span>
                </>
              ) : (
                <>
                  <RotateCcw className="size-4 shrink-0" />
                  <span>{tModal('resetMatch')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Standalone Substitute Player Dialog */}
      <SubstitutePlayerDialog
        open={Boolean(substitutingPlayer)}
        onOpenChange={(open) => !open && setSubstitutingPlayer(null)}
        player={substitutingPlayer}
        onSubstitute={async (oldPlayerId, newNickname) => {
          const res = await substitutePlayerAction(tournamentId, oldPlayerId, newNickname);
          if (res.error) {
            return false;
          }
          if (res.newPlayer && match) {
            const updatedMatch: MatchRow = {
              ...match,
              player1_id: match.player1_id === oldPlayerId ? res.newPlayer.id : match.player1_id,
              player2_id: match.player2_id === oldPlayerId ? res.newPlayer.id : match.player2_id,
              current_turn_player_id:
                match.current_turn_player_id === oldPlayerId ? res.newPlayer.id : match.current_turn_player_id,
            };
            onMatchUpdated?.(updatedMatch);
          }
          setSubstitutingPlayer(null);
          onClose();
          return true;
        }}
      />
    </>
  );
}

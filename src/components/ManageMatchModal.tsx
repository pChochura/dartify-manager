'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { 
  Trophy, 
  Target, 
  Swords, 
  CheckCircle2, 
  AlertCircle,
  Loader2,
  AlertTriangle,
  Save,
  Check,
  RotateCcw
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Database } from '@/types/database';
import { 
  advanceMatchWinnerAction, 
  walkoverMatchAction,
  reassignMatchBoardAction,
  resetMatchResultAction 
} from '@/app/dashboard/tournaments/actions';

type BoardRow = Database['public']['Tables']['boards']['Row'];
type MatchRow = Database['public']['Tables']['matches']['Row'];
type PlayerRow = Database['public']['Tables']['players']['Row'];

interface ManageMatchModalProps {
  tournamentId: string;
  match: MatchRow | null;
  isOpen: boolean;
  onClose: () => void;
  legsToWin: number;
  players: PlayerRow[];
  boards: BoardRow[];
  allMatches: MatchRow[];
}

export function ManageMatchModal({
  tournamentId,
  match,
  isOpen,
  onClose,
  legsToWin,
  players,
  boards,
  allMatches,
}: ManageMatchModalProps) {
  const t = useTranslations('Tournament');
  const tBracket = useTranslations('Tournament.bracket');
  const tModal = useTranslations('Tournament.manageMatchModal');
  const router = useRouter();
  const [, startTransition] = useTransition();

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const boardMap = new Map(boards.map((b) => [b.id, b]));

  // Board management state
  const [selectedBoardId, setSelectedBoardId] = useState<string>('');
  const [isSavingBoard, setIsSavingBoard] = useState(false);
  const [boardSavedSuccess, setBoardSavedSuccess] = useState(false);

  // Score settlement state
  const [p1Legs, setP1Legs] = useState<number>(0);
  const [p2Legs, setP2Legs] = useState<number>(0);
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const [isSubmittingResult, setIsSubmittingResult] = useState(false);
  const [isResettingMatch, setIsResettingMatch] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Sync state whenever opened with a match
  // If match was already completed or walkover: populate with existing score & winner for editing
  // Otherwise default to 0 : 0
  useEffect(() => {
    if (match) {
      setSelectedBoardId(match.board_id || '');
      const isDone = match.status === 'completed' || match.status === 'walkover';
      if (isDone) {
        setP1Legs(match.player1_legs_won ?? 0);
        setP2Legs(match.player2_legs_won ?? 0);
        setWinnerId(match.winner_id ?? null);
      } else {
        setP1Legs(0);
        setP2Legs(0);
        setWinnerId(null);
      }
      setActionError(null);
      setBoardSavedSuccess(false);
    }
  }, [match]);

  if (!match) return null;

  const p1 = match.player1_id ? playerMap.get(match.player1_id) : null;
  const p2 = match.player2_id ? playerMap.get(match.player2_id) : null;
  const currentAssignedBoard = match.board_id ? boardMap.get(match.board_id) : null;
  const isCompleted = match.status === 'completed' || match.status === 'walkover';

  // Check if selected board is currently used by another match
  const conflictMatch = selectedBoardId
    ? allMatches.find(
        (m) => m.board_id === selectedBoardId && m.id !== match.id
      )
    : null;

  const conflictP1 = conflictMatch?.player1_id ? playerMap.get(conflictMatch.player1_id) : null;
  const conflictP2 = conflictMatch?.player2_id ? playerMap.get(conflictMatch.player2_id) : null;
  const conflictBoard = selectedBoardId ? boardMap.get(selectedBoardId) : null;

  // Board save handler
  const handleSaveBoard = async () => {
    setIsSavingBoard(true);
    setActionError(null);
    setBoardSavedSuccess(false);

    try {
      const res = await reassignMatchBoardAction(
        tournamentId,
        match.id,
        selectedBoardId ? selectedBoardId : null
      );

      if (res?.error) {
        setActionError(res.error);
      } else {
        setBoardSavedSuccess(true);
        startTransition(() => {
          router.refresh();
        });
      }
    } catch {
      setActionError('Failed to update board assignment.');
    } finally {
      setIsSavingBoard(false);
    }
  };

  // Quick leg score setters
  const handleSetP1Legs = (val: number) => {
    setP1Legs(val);
    if (val >= legsToWin && match.player1_id) {
      setWinnerId(match.player1_id);
    } else if (p2Legs >= legsToWin && match.player2_id) {
      setWinnerId(match.player2_id);
    }
  };

  const handleSetP2Legs = (val: number) => {
    setP2Legs(val);
    if (val >= legsToWin && match.player2_id) {
      setWinnerId(match.player2_id);
    } else if (p1Legs >= legsToWin && match.player1_id) {
      setWinnerId(match.player1_id);
    }
  };

  // Score settlement handler
  const handleConfirmWinner = async () => {
    if (!winnerId) {
      setActionError('Please select the winning player before confirming.');
      return;
    }
    setIsSubmittingResult(true);
    setActionError(null);

    try {
      const res = await advanceMatchWinnerAction(
        tournamentId,
        match.id,
        winnerId,
        {
          player1LegsWon: p1Legs,
          player2LegsWon: p2Legs,
        }
      );

      if (res?.error) {
        setActionError(res.error);
      } else {
        onClose();
        startTransition(() => {
          router.refresh();
        });
      }
    } catch {
      setActionError('Failed to record match result.');
    } finally {
      setIsSubmittingResult(false);
    }
  };

  // Walkover handler
  const handleWalkover = async (awardedWinnerId: string) => {
    setIsSubmittingResult(true);
    setActionError(null);

    try {
      const res = await walkoverMatchAction(
        tournamentId,
        match.id,
        awardedWinnerId
      );

      if (res?.error) {
        setActionError(res.error);
      } else {
        onClose();
        startTransition(() => {
          router.refresh();
        });
      }
    } catch {
      setActionError('Failed to award walkover.');
    } finally {
      setIsSubmittingResult(false);
    }
  };

  // Reset match handler (un-settle match back to pending)
  const handleResetMatch = async () => {
    setIsResettingMatch(true);
    setActionError(null);

    try {
      const res = await resetMatchResultAction(tournamentId, match.id);
      if (res?.error) {
        setActionError(res.error);
      } else {
        onClose();
        startTransition(() => {
          router.refresh();
        });
      }
    } catch {
      setActionError('Failed to reset match result.');
    } finally {
      setIsResettingMatch(false);
    }
  };

  // Generate quick score buttons from 0 to legsToWin
  const scoreOptions = Array.from({ length: legsToWin + 1 }, (_, i) => i);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Swords className="w-5 h-5 text-primary" />
              {tModal('title')}
            </DialogTitle>
            {isCompleted && (
              <Badge variant="outline" className="text-[11px] font-semibold text-amber-400 border-amber-500/30 bg-amber-500/10">
                {tModal('completedMatchBadge')}
              </Badge>
            )}
          </div>
          <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
            {tModal('subtitle', { round: match.round, order: match.match_order })}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5 py-2">
          {actionError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {/* SECTION 1: PHYSICAL DARTBOARD REASSIGNMENT */}
          <div className="p-4 rounded-2xl bg-muted/20 border border-border/70 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Target className="w-4 h-4 text-primary" />
                {tModal('boardSection')}
              </span>

              {currentAssignedBoard ? (
                <Badge variant="outline" className="font-mono text-xs text-amber-400 border-amber-500/30 bg-amber-500/10">
                  {tBracket('boardBadge', { number: currentAssignedBoard.board_number })}
                </Badge>
              ) : (
                <Badge variant="outline" className="text-xs text-muted-foreground border-border/60">
                  {tBracket('waitingBoard')}
                </Badge>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-foreground">
                {tModal('boardSelectLabel')}:
              </label>

              <div className="flex items-center gap-2">
                <select
                  value={selectedBoardId}
                  onChange={(e) => {
                    setSelectedBoardId(e.target.value);
                    setBoardSavedSuccess(false);
                  }}
                  className="flex-1 px-3 py-2 rounded-xl border border-border bg-background text-xs font-medium focus:ring-2 focus:ring-primary focus:outline-none"
                >
                  <option value="">{tModal('noBoard')}</option>
                  {boards.map((b) => {
                    const isCurrent = b.id === match.board_id;
                    const occMatch = allMatches.find(
                      (m) => m.board_id === b.id && m.id !== match.id
                    );
                    const occP1 = occMatch?.player1_id ? playerMap.get(occMatch.player1_id) : null;
                    const occP2 = occMatch?.player2_id ? playerMap.get(occMatch.player2_id) : null;

                    let label = tModal('boardIdle', { number: b.board_number });
                    if (isCurrent) {
                      label = tModal('boardCurrent', { number: b.board_number });
                    } else if (occMatch) {
                      label = tModal('boardOccupied', {
                        number: b.board_number,
                        order: occMatch.match_order,
                        p1: occP1 ? occP1.nickname : 'P1',
                        p2: occP2 ? occP2.nickname : 'P2',
                      });
                    }

                    return (
                      <option key={b.id} value={b.id}>
                        {label}
                      </option>
                    );
                  })}
                </select>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isSavingBoard || selectedBoardId === (match.board_id || '')}
                  onClick={handleSaveBoard}
                  className="rounded-xl text-xs gap-1.5 shrink-0 font-semibold"
                >
                  {isSavingBoard ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : boardSavedSuccess ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>{isSavingBoard ? tModal('savingBoard') : tModal('saveBoardBtn')}</span>
                </Button>
              </div>

              {/* Duplicate/Conflict Warning Callout */}
              {conflictMatch && conflictBoard && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-300 leading-relaxed mt-1">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    {tModal('boardConflictWarning', {
                      number: conflictBoard.board_number,
                      order: conflictMatch.match_order,
                      p1: conflictP1 ? conflictP1.nickname : 'P1',
                      p2: conflictP2 ? conflictP2.nickname : 'P2',
                    })}
                  </span>
                </div>
              )}

              {boardSavedSuccess && (
                <span className="text-[11px] text-emerald-400 font-medium flex items-center gap-1 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {tModal('boardSavedSuccess')}
                </span>
              )}
            </div>
          </div>

          {/* SECTION 2: MATCH SCORE SETTLEMENT (DEFAULT 0 : 0) */}
          <div className="p-4 rounded-2xl bg-muted/20 border border-border/70 flex flex-col gap-4">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-primary" />
              {tModal('scoreSection')} ({t('firstToLegs', { count: legsToWin })})
            </span>

            {/* Players Comparison & Score Inputs */}
            <div className="grid grid-cols-2 gap-3.5">
              {/* Player 1 Box */}
              <div className="p-3 rounded-xl border border-border/60 bg-background/80 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground">
                    Player 1
                  </span>
                  {p1?.seed_number && (
                    <span className="text-[10px] font-mono text-muted-foreground">
                      #{p1.seed_number}
                    </span>
                  )}
                </div>

                <span className="font-bold text-sm truncate" title={p1?.nickname}>
                  {p1 ? p1.nickname : 'Player 1'}
                </span>

                <div className="flex items-center gap-2 mt-1">
                  <input
                    type="number"
                    min={0}
                    max={legsToWin}
                    value={p1Legs}
                    onChange={(e) => handleSetP1Legs(parseInt(e.target.value, 10) || 0)}
                    className="w-14 px-2 py-1.5 rounded-lg border border-border bg-background text-sm font-mono font-bold text-center"
                  />
                  <span className="text-xs text-muted-foreground">legi</span>
                </div>

                {/* Smaller Quick-Set Buttons Under Input */}
                <div className="flex flex-col gap-1 mt-1 pt-2 border-t border-border/40">
                  <span className="text-[10px] text-muted-foreground">{tModal('quickSetScore')}</span>
                  <div className="flex items-center gap-1 flex-wrap">
                    {scoreOptions.map((num) => (
                      <Button
                        key={num}
                        type="button"
                        size="sm"
                        variant={p1Legs === num ? 'default' : 'outline'}
                        onClick={() => handleSetP1Legs(num)}
                        className={`h-6 w-6 p-0 text-[11px] font-mono font-bold rounded-md ${
                          p1Legs === num ? 'bg-primary text-primary-foreground' : ''
                        }`}
                      >
                        {num}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Player 2 Box */}
              <div className="p-3 rounded-xl border border-border/60 bg-background/80 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground">
                    Player 2
                  </span>
                  {p2?.seed_number && (
                    <span className="text-[10px] font-mono text-muted-foreground">
                      #{p2.seed_number}
                    </span>
                  )}
                </div>

                <span className="font-bold text-sm truncate" title={p2?.nickname}>
                  {p2 ? p2.nickname : 'Player 2'}
                </span>

                <div className="flex items-center gap-2 mt-1">
                  <input
                    type="number"
                    min={0}
                    max={legsToWin}
                    value={p2Legs}
                    onChange={(e) => handleSetP2Legs(parseInt(e.target.value, 10) || 0)}
                    className="w-14 px-2 py-1.5 rounded-lg border border-border bg-background text-sm font-mono font-bold text-center"
                  />
                  <span className="text-xs text-muted-foreground">legi</span>
                </div>

                {/* Smaller Quick-Set Buttons Under Input */}
                <div className="flex flex-col gap-1 mt-1 pt-2 border-t border-border/40">
                  <span className="text-[10px] text-muted-foreground">{tModal('quickSetScore')}</span>
                  <div className="flex items-center gap-1 flex-wrap">
                    {scoreOptions.map((num) => (
                      <Button
                        key={num}
                        type="button"
                        size="sm"
                        variant={p2Legs === num ? 'default' : 'outline'}
                        onClick={() => handleSetP2Legs(num)}
                        className={`h-6 w-6 p-0 text-[11px] font-mono font-bold rounded-md ${
                          p2Legs === num ? 'bg-primary text-primary-foreground' : ''
                        }`}
                      >
                        {num}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Select Winner Card Selector */}
            <div className="flex flex-col gap-2 pt-1">
              <span className="text-xs font-semibold text-muted-foreground">
                {tModal('pickWinner')}:
              </span>

              <div className="grid grid-cols-2 gap-2.5">
                {match.player1_id && (
                  <button
                    type="button"
                    onClick={() => setWinnerId(match.player1_id)}
                    className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                      winnerId === match.player1_id
                        ? 'border-primary bg-primary/10 shadow-sm ring-1 ring-primary'
                        : 'border-border/60 hover:bg-muted/40'
                    }`}
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] text-muted-foreground uppercase font-bold">
                        Player 1
                      </span>
                      <span className="font-bold text-xs truncate">
                        {p1?.nickname || 'Player 1'}
                      </span>
                    </div>
                    {winnerId === match.player1_id && (
                      <Trophy className="w-4 h-4 text-primary shrink-0" />
                    )}
                  </button>
                )}

                {match.player2_id && (
                  <button
                    type="button"
                    onClick={() => setWinnerId(match.player2_id)}
                    className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                      winnerId === match.player2_id
                        ? 'border-primary bg-primary/10 shadow-sm ring-1 ring-primary'
                        : 'border-border/60 hover:bg-muted/40'
                    }`}
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] text-muted-foreground uppercase font-bold">
                        Player 2
                      </span>
                      <span className="font-bold text-xs truncate">
                        {p2?.nickname || 'Player 2'}
                      </span>
                    </div>
                    {winnerId === match.player2_id && (
                      <Trophy className="w-4 h-4 text-primary shrink-0" />
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Walkover Quick Actions */}
            <div className="pt-2 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground">
              <span>{tModal('walkover')}:</span>
              <div className="flex gap-2">
                {match.player1_id && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isSubmittingResult}
                    onClick={() => handleWalkover(match.player1_id!)}
                    className="h-7 text-[11px] rounded-lg px-2 text-destructive hover:bg-destructive/10"
                  >
                    {tModal('player1Wins', { name: p1?.nickname || 'P1' })}
                  </Button>
                )}
                {match.player2_id && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isSubmittingResult}
                    onClick={() => handleWalkover(match.player2_id!)}
                    className="h-7 text-[11px] rounded-lg px-2 text-destructive hover:bg-destructive/10"
                  >
                    {tModal('player2Wins', { name: p2?.nickname || 'P2' })}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0 mt-2 flex flex-col sm:flex-row sm:items-center justify-between">
          {isCompleted && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isSubmittingResult || isResettingMatch}
              onClick={handleResetMatch}
              className="rounded-xl text-xs text-destructive hover:bg-destructive/10 hover:text-destructive gap-1.5 self-start sm:self-auto"
            >
              {isResettingMatch ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{tModal('reopeningMatch')}</span>
                </>
              ) : (
                <>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{tModal('reopenMatch')}</span>
                </>
              )}
            </Button>
          )}

          <div className="flex items-center gap-2 ml-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmittingResult || isResettingMatch}
              onClick={onClose}
              className="rounded-xl text-xs"
            >
              {tModal('close')}
            </Button>

            <Button
              type="button"
              size="sm"
              disabled={isSubmittingResult || isResettingMatch || !winnerId}
              onClick={handleConfirmWinner}
              className="rounded-xl text-xs font-semibold gap-1.5"
            >
              {isSubmittingResult ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{tModal('savingResult')}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isCompleted ? tModal('updateResult') : tModal('confirmResult')}</span>
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useLiveBoardsAndMatches } from '@/features/tournament-live/useLiveBoardsAndMatches';
import { 
  Target, 
  CheckCircle2, 
  Clock, 
  Smartphone, 
  QrCode, 
  RotateCcw, 
  Play, 
  Zap,
  AlertCircle,
  Loader2,
  Plus,
  Pause,
  Trash2,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { ManageMatchModal } from '@/features/manage-match/ManageMatchModal';
import { BoardQRCodeModal } from '@/features/sharing/BoardQRCodeModal';
import { AssignMatchToBoardModal } from './AssignMatchToBoardModal';
import { TournamentPasswordInfoBox } from '@/features/tournament-details/TournamentPasswordInfoBox';
import { MatchQueueStrip } from './MatchQueueStrip';
import { TournamentPacingStrip } from './TournamentPacingStrip';
import { calculateTournamentRemainingTime } from '@/domain/tournament/remaining-time';
import type { TournamentPhase } from '@/domain/tournament/phases';
import {
  previewNextQueue,
  getCallingMatchStatus,
  type BoardDispatchMode,
} from '@/domain/tournament/board-allocation';
import {
  updateBoardDispatchSettingsAction,
  dispatchReadyMatchesAction,
  recallCallingMatchAction,
  callMatchToBoardAction,
  addLiveBoardAction,
  pauseLiveBoardAction,
  resumeLiveBoardAction,
  removeLiveBoardAction,
} from '@/app/dashboard/tournaments/actions';
import { startMatchAction } from '@/app/match/actions';
import { cn } from '@/lib/utils';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';

interface BoardMonitorProps {
  tournamentId: string;
  tournamentName?: string;
  tournamentPassword?: string | null;
  tournamentStatus?: string;
  gameMode?: string | null;
  phases?: TournamentPhase[];
  initialBoards: BoardRow[];
  matches: MatchRow[];
  players: PlayerRow[];
  legsToWin: number;
  initialAutoAssignBoards?: boolean;
  initialBoardDispatchMode?: BoardDispatchMode;
}

export function BoardMonitor({
  tournamentId,
  tournamentName,
  tournamentPassword,
  tournamentStatus,
  gameMode,
  phases,
  initialBoards,
  matches,
  players,
  legsToWin,
  initialAutoAssignBoards = true,
  initialBoardDispatchMode = 'dynamic',
}: BoardMonitorProps) {
  const router = useRouter();
  const t = useTranslations('Tournament');
  const tMonitor = useTranslations('Tournament.boardMonitor');
  const tBracket = useTranslations('Tournament.bracket');

  const { boards: localBoards, matches: localMatches, updateBoard, updateMatch } = useLiveBoardsAndMatches(
    tournamentId,
    initialBoards,
    matches
  );

  // Dispatch Settings State
  const [autoAssignBoards, setAutoAssignBoards] = useState(initialAutoAssignBoards);
  const [boardDispatchMode, setBoardDispatchMode] = useState<BoardDispatchMode>(initialBoardDispatchMode);
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);
  const [isDispatching, setIsDispatching] = useState(false);
  const [recallingBoardId, setRecallingBoardId] = useState<string | null>(null);
  const [callingMatchId, setCallingMatchId] = useState<string | null>(null);
  const [startingMatchId, setStartingMatchId] = useState<string | null>(null);

  // Live clock tick to refresh calling elapsed timers & resting cooldowns
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 3000);
    return () => clearInterval(timer);
  }, []);

  // Settlement and manage match dialog state
  const [selectedMatch, setSelectedMatch] = useState<MatchRow | null>(null);
  // QR Code and PIN modal state
  const [qrModalBoard, setQrModalBoard] = useState<BoardRow | null>(null);
  // Manual match assignment modal state
  const [assignModalBoard, setAssignModalBoard] = useState<BoardRow | null>(null);

  const playerMap = new Map(players.map((p) => [p.id, p]));

  const idleBoards = localBoards.filter((b) => b.status === 'idle');

  // On Deck Queue derived from domain preview
  const queue = previewNextQueue(localMatches, idleBoards, {
    dispatchMode: boardDispatchMode,
    now: currentTime,
    totalBoardsCount: localBoards.length,
  });
  const readyMatchesCount = queue.filter((q) => q.status === 'ready').length;

  // Toggle auto assign state
  const handleToggleAutoAssign = async () => {
    if (isUpdatingSettings) return;
    const nextVal = !autoAssignBoards;
    setAutoAssignBoards(nextVal);
    setIsUpdatingSettings(true);
    try {
      await updateBoardDispatchSettingsAction(tournamentId, {
        autoAssignBoards: nextVal,
        boardDispatchMode,
      });
      router.refresh();
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  // Change dispatch mode
  const handleChangeDispatchMode = async (mode: BoardDispatchMode) => {
    if (mode === boardDispatchMode || isUpdatingSettings) return;
    setBoardDispatchMode(mode);
    setIsUpdatingSettings(true);
    try {
      await updateBoardDispatchSettingsAction(tournamentId, {
        autoAssignBoards,
        boardDispatchMode: mode,
      });
      router.refresh();
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  // Trigger manual dispatch pass
  const handleDispatchReady = async () => {
    if (isDispatching) return;
    setIsDispatching(true);
    try {
      const res = await dispatchReadyMatchesAction(tournamentId, boardDispatchMode);
      if (res.allocations && res.allocations.length > 0) {
        for (const alloc of res.allocations) {
          updateBoard(alloc.boardId, (b) => ({
            ...b,
            status: 'calling',
            current_match_id: alloc.matchId,
          }));
          updateMatch(alloc.matchId, (m) => ({
            ...m,
            board_id: alloc.boardId,
            status: 'calling',
          }));
        }
      }
      router.refresh();
    } finally {
      setIsDispatching(false);
    }
  };

  // Start calling match directly on board
  const handleStartMatch = async (matchId: string, boardId: string) => {
    if (startingMatchId) return;
    setStartingMatchId(matchId);
    try {
      updateBoard(boardId, (b) => ({ ...b, status: 'active' }));
      updateMatch(matchId, (m) => ({ ...m, status: 'in_progress' }));
      await startMatchAction(matchId);
      router.refresh();
    } catch (err) {
      console.error('Failed to start match:', err);
    } finally {
      setStartingMatchId(null);
    }
  };

  // Recall calling match from board back to queue
  const handleRecallMatch = async (matchId: string, boardId: string) => {
    if (recallingBoardId) return;
    setRecallingBoardId(boardId);
    try {
      await recallCallingMatchAction(tournamentId, matchId, boardId);
      updateBoard(boardId, (b) => ({ ...b, status: 'idle', current_match_id: null }));
      updateMatch(matchId, (m) => ({ ...m, board_id: null, status: 'pending' }));
      router.refresh();
    } finally {
      setRecallingBoardId(null);
    }
  };

  // Call single match from queue
  const handleCallSingleMatch = async (matchId: string) => {
    if (idleBoards.length === 0 || callingMatchId) return;
    setCallingMatchId(matchId);
    try {
      const qItem = queue.find((q) => q.matchId === matchId);
      let targetBoard = qItem?.suggestedBoardNumber
        ? idleBoards.find((b) => b.board_number === qItem.suggestedBoardNumber)
        : null;
      if (!targetBoard) targetBoard = idleBoards[0];
      const res = await callMatchToBoardAction(tournamentId, matchId, targetBoard.id);
      if (res && !('error' in res)) {
        updateBoard(targetBoard.id, (b) => ({ ...b, status: 'calling', current_match_id: matchId }));
        updateMatch(matchId, (m) => ({ ...m, board_id: targetBoard.id, status: 'calling' }));
      }
      router.refresh();
    } finally {
      setCallingMatchId(null);
    }
  };

  // Assign specific match directly to a specific board from the modal
  const handleAssignMatchToBoard = async (matchId: string, boardId: string) => {
    try {
      const res = await callMatchToBoardAction(tournamentId, matchId, boardId);
      if (res && !('error' in res)) {
        updateBoard(boardId, (b) => ({ ...b, status: 'calling', current_match_id: matchId }));
        updateMatch(matchId, (m) => ({ ...m, board_id: boardId, status: 'calling' }));
      }
      router.refresh();
    } catch (err) {
      console.error('Failed to assign match to board:', err);
    }
  };

  // Live Board management states
  const [isAddingBoard, setIsAddingBoard] = useState(false);
  const [busyBoardId, setBusyBoardId] = useState<string | null>(null);
  const [boardToRemove, setBoardToRemove] = useState<BoardRow | null>(null);
  const [boardActionError, setBoardActionError] = useState<string | null>(null);

  // Add new board to active tournament
  const handleAddBoard = async () => {
    if (isAddingBoard) return;
    setIsAddingBoard(true);
    setBoardActionError(null);
    try {
      const res = await addLiveBoardAction(tournamentId);
      if (res?.error) {
        setBoardActionError(res.error);
      } else {
        router.refresh();
      }
    } catch {
      setBoardActionError('Failed to add board.');
    } finally {
      setIsAddingBoard(false);
    }
  };

  // Pause an idle board
  const handlePauseBoard = async (boardId: string) => {
    if (busyBoardId) return;
    setBusyBoardId(boardId);
    setBoardActionError(null);
    try {
      const res = await pauseLiveBoardAction(tournamentId, boardId);
      if (res?.error) {
        setBoardActionError(res.error);
      } else {
        updateBoard(boardId, (b) => ({ ...b, status: 'paused' }));
        router.refresh();
      }
    } catch {
      setBoardActionError('Failed to pause board.');
    } finally {
      setBusyBoardId(null);
    }
  };

  // Resume a paused board
  const handleResumeBoard = async (boardId: string) => {
    if (busyBoardId) return;
    setBusyBoardId(boardId);
    setBoardActionError(null);
    try {
      const res = await resumeLiveBoardAction(tournamentId, boardId);
      if (res?.error) {
        setBoardActionError(res.error);
      } else {
        updateBoard(boardId, (b) => ({ ...b, status: 'idle' }));
        router.refresh();
      }
    } catch {
      setBoardActionError('Failed to resume board.');
    } finally {
      setBusyBoardId(null);
    }
  };

  // Confirm and delete board
  const handleConfirmRemoveBoard = async () => {
    if (!boardToRemove || busyBoardId) return;
    setBusyBoardId(boardToRemove.id);
    setBoardActionError(null);
    try {
      const res = await removeLiveBoardAction(tournamentId, boardToRemove.id);
      if (res?.error) {
        setBoardActionError(res.error);
      } else {
        setBoardToRemove(null);
        router.refresh();
      }
    } catch {
      setBoardActionError('Failed to remove board.');
    } finally {
      setBusyBoardId(null);
    }
  };

  // Live Tournament Remaining Time & Pacing calculation
  const remainingTimeEstimate = calculateTournamentRemainingTime({
    tournamentStatus: tournamentStatus || 'in_progress',
    gameMode: gameMode || '501',
    legsToWin,
    totalBoardsCount: localBoards.length,
    playerCount: players.length,
    phases: phases || [],
    matches: localMatches,
    now: currentTime,
  });

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* Live Tournament Pacing & Remaining Time Strip */}
      <TournamentPacingStrip estimate={remainingTimeEstimate} />

      {/* Dedicated Tournament Password Info Box */}
      <TournamentPasswordInfoBox
        tournamentId={tournamentId}
        initialPassword={tournamentPassword ?? ''}
      />

      {/* Dedicated Dispatch Options & Controls Row */}
      <div className="rounded-2xl border border-border/40 bg-card/20 p-4 sm:p-5 flex flex-col gap-3.5 backdrop-blur-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          {/* Left: Mode Selection Tab List */}
          <div
            className="flex items-center gap-1.5 bg-transparent border-0 p-0 shrink-0"
            role="tablist"
            aria-label={tMonitor('dispatchMode')}
          >
            <button
              type="button"
              role="tab"
              aria-selected={boardDispatchMode === 'dynamic'}
              onClick={() => handleChangeDispatchMode('dynamic')}
              disabled={isUpdatingSettings}
              className={cn(
                'flex items-center justify-center gap-2 h-9 px-3.5 text-xs font-semibold rounded-xl transition-all duration-150 cursor-pointer',
                boardDispatchMode === 'dynamic'
                  ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                  : 'border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
              )}
            >
              <Zap className="size-3.5 text-amber-500" />
              <span>{tMonitor('dispatchModeDynamic')}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={boardDispatchMode === 'group_pinned'}
              onClick={() => handleChangeDispatchMode('group_pinned')}
              disabled={isUpdatingSettings}
              className={cn(
                'flex items-center justify-center gap-2 h-9 px-3.5 text-xs font-semibold rounded-xl transition-all duration-150 cursor-pointer',
                boardDispatchMode === 'group_pinned'
                  ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                  : 'border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
              )}
            >
              <Target className="size-3.5 text-primary" />
              <span>{tMonitor('dispatchModeGroupPinned')}</span>
            </button>
          </div>

          {/* Right: Auto-Assign Toggle & Call Ready Button */}
          <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap justify-start sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUpdatingSettings}
              onClick={handleToggleAutoAssign}
              className={cn(
                'h-9 px-3.5 rounded-xl border font-semibold text-xs gap-2 transition-all cursor-pointer',
                autoAssignBoards
                  ? 'border-emerald-500/40 bg-emerald-500/[0.08] text-foreground hover:bg-emerald-500/[0.14]'
                  : 'border-amber-500/40 bg-amber-500/[0.08] text-muted-foreground hover:text-foreground hover:bg-amber-500/[0.12]'
              )}
              title={tMonitor('toggleAutoAssign')}
            >
              <span
                className={cn(
                  'w-2 h-2 rounded-full',
                  autoAssignBoards ? 'bg-emerald-400' : 'bg-amber-400'
                )}
              />
              <span>
                {autoAssignBoards ? tMonitor('autoAssignActive') : tMonitor('autoAssignPaused')}
              </span>
            </Button>

            {idleBoards.length > 0 && readyMatchesCount > 0 && (
              <Button
                type="button"
                size="sm"
                disabled={isDispatching}
                onClick={handleDispatchReady}
                className="h-9 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs shadow-xs gap-2 enabled:active:scale-[0.96] shrink-0"
              >
                <Play className="size-3.5 fill-current" />
                <span>
                  {isDispatching
                    ? tMonitor('dispatching')
                    : tMonitor('dispatchReadyBtn', { count: Math.min(idleBoards.length, readyMatchesCount) })}
                </span>
              </Button>
            )}
          </div>
        </div>

        {/* Dedicated Warning Banner when Auto-Assign is Paused */}
        {!autoAssignBoards && (
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-amber-500/[0.08] border border-amber-500/25 text-amber-500 dark:text-amber-400 text-xs font-medium">
            <AlertCircle className="size-4 shrink-0" />
            <span className="leading-snug">{tMonitor('autoAssignPausedNotice')}</span>
          </div>
        )}

        {/* Option Explanations */}
        <div className="pt-2.5 border-t border-border/30 text-xs text-muted-foreground leading-relaxed">
          <span className="font-semibold text-foreground mr-1.5">
            {boardDispatchMode === 'dynamic'
              ? tMonitor('dispatchModeDynamic')
              : tMonitor('dispatchModeGroupPinned')}:
          </span>
          <span>
            {boardDispatchMode === 'dynamic'
              ? tMonitor('dispatchModeDynamicDesc')
              : tMonitor('dispatchModeGroupPinnedDesc')}
          </span>
        </div>
      </div>

      {/* On Deck Queue Strip */}
      <MatchQueueStrip
        queue={queue}
        playerMap={playerMap}
        idleBoardsCount={idleBoards.length}
        onCallMatch={handleCallSingleMatch}
        callingMatchId={callingMatchId}
      />

      {/* Boards Section Header & Explanatory Label */}
      <div className="flex flex-col gap-2 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="size-4 text-muted-foreground" />
            <h3 className="text-xs font-bold tracking-tight uppercase text-muted-foreground">
              {tMonitor('boardsSectionTitle')}
            </h3>
          </div>
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isAddingBoard}
              onClick={handleAddBoard}
              className="h-8 px-3 rounded-xl border-border/40 hover:bg-card hover:border-border text-foreground font-semibold text-xs gap-1.5 cursor-pointer shadow-2xs"
            >
              {isAddingBoard ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Plus className="size-3.5 text-primary" />
              )}
              <span>{isAddingBoard ? tMonitor('addingBoard') : tMonitor('addBoardBtn')}</span>
            </Button>
            <Badge
              variant="outline"
              className="font-mono text-[11px] font-semibold px-2 py-0.5 text-muted-foreground border-border/40 shrink-0"
            >
              {tMonitor('boardsSectionCount', {
                active: localBoards.filter((b) => b.status === 'active' || b.status === 'calling').length,
                total: localBoards.length,
              })}
            </Badge>
          </div>
        </div>

        {boardActionError && (
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-medium">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="size-4 shrink-0" />
              <span className="truncate">{boardActionError}</span>
            </div>
            <button
              type="button"
              onClick={() => setBoardActionError(null)}
              className="text-xs font-bold hover:underline shrink-0 cursor-pointer"
            >
              {t('close')}
            </button>
          </div>
        )}

        <p className="text-xs text-muted-foreground leading-relaxed">
          {tMonitor('boardsSectionDesc')}
        </p>
      </div>

      {/* Grid of Board Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
        {localBoards.map((board) => {
          const currentMatch = localMatches.find(
            (m) => m.id === board.current_match_id || m.board_id === board.id
          );
          const p1 = currentMatch?.player1_id ? playerMap.get(currentMatch.player1_id) : null;
          const p2 = currentMatch?.player2_id ? playerMap.get(currentMatch.player2_id) : null;
          const isCalling = (board.status === 'calling' || currentMatch?.status === 'calling') && Boolean(currentMatch);
          const isInProgress = (board.status === 'active' || currentMatch?.status === 'in_progress') && Boolean(currentMatch);
          const isActive = isCalling || isInProgress;
          const isPaused = board.status === 'paused';

          const callingStatus = currentMatch ? getCallingMatchStatus(currentMatch, 180, currentTime) : null;

          return (
            <div
              key={board.id}
              onClick={() => {
                if (!isActive && !isPaused) {
                  setAssignModalBoard(board);
                }
              }}
              className={cn(
                'rounded-2xl border transition-all duration-200 overflow-hidden flex flex-col justify-between backdrop-blur-[2px] shadow-xs',
                isCalling
                  ? callingStatus?.isOverdue
                    ? 'border-red-500/60 bg-red-500/[0.08] shadow-red-500/5'
                    : 'border-amber-500/60 bg-amber-500/[0.08] shadow-amber-500/5'
                  : isActive
                  ? 'border-emerald-500/40 bg-emerald-500/[0.04] shadow-emerald-500/5'
                  : isPaused
                  ? 'border-border/30 bg-muted/10 opacity-75'
                  : 'border-border/40 bg-card/10 hover:border-border/70 hover:bg-card/20 transition-all cursor-pointer group'
              )}
            >
              <div className="flex flex-col">
                {/* Board Top Header */}
                <div className="px-4 py-3 sm:px-5 border-b border-border/40 bg-muted/5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={cn(
                        'size-7 rounded-lg flex items-center justify-center font-mono font-bold text-xs shrink-0 border',
                        isCalling
                          ? callingStatus?.isOverdue
                            ? 'bg-red-500/20 text-red-400 border-red-500/40'
                            : 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                          : isActive
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                          : isPaused
                          ? 'bg-muted/30 text-muted-foreground border-border/40'
                          : 'bg-card/60 text-foreground border-border/50 shadow-2xs'
                      )}
                    >
                      #{board.board_number}
                    </div>
                    <span className="font-bold text-xs sm:text-sm tracking-tight text-foreground truncate">
                      {tMonitor('board', { number: board.board_number })}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!isActive && !isPaused && (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busyBoardId === board.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePauseBoard(board.id);
                          }}
                          className="size-7 p-0 rounded-lg text-muted-foreground hover:text-amber-400 hover:bg-amber-500/10 shrink-0 cursor-pointer"
                          title={tMonitor('pauseBoardBtn')}
                          aria-label={tMonitor('pauseBoardBtn')}
                        >
                          {busyBoardId === board.id ? <Loader2 className="size-3.5 animate-spin" /> : <Pause className="size-3.5" />}
                        </Button>

                        {localBoards.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={busyBoardId === board.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setBoardToRemove(board);
                            }}
                            className="size-7 p-0 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0 cursor-pointer"
                            title={tMonitor('removeBoardBtn')}
                            aria-label={tMonitor('removeBoardBtn')}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </>
                    )}

                    {isPaused && localBoards.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busyBoardId === board.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setBoardToRemove(board);
                        }}
                        className="size-7 p-0 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0 cursor-pointer"
                        title={tMonitor('removeBoardBtn')}
                        aria-label={tMonitor('removeBoardBtn')}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setQrModalBoard(board);
                      }}
                      className="size-7 p-0 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/40 shrink-0 cursor-pointer"
                      title={tMonitor('qrButtonTitle')}
                      aria-label={tMonitor('qrButtonTitle')}
                    >
                      <QrCode className="size-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Second Row: Status & Match / Idle Information */}
                {isActive && currentMatch ? (
                  <div className="flex flex-col">
                    {/* Match Info & Status Badge Bar */}
                    <div className="px-4 py-2 sm:px-5 border-b border-border/40 bg-card/20 flex items-center justify-between gap-2 text-[11px] font-semibold text-muted-foreground">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <Clock className="size-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate">
                          {currentMatch.group_number !== null
                            ? `${tBracket('groupNumber', { number: currentMatch.group_number })} • ${tBracket('match', { order: currentMatch.match_order })}`
                            : tMonitor('roundMatch', {
                                round: currentMatch.round,
                                order: currentMatch.match_order,
                              })}
                        </span>
                      </div>

                      <div className="shrink-0">
                        {isCalling ? (
                          callingStatus?.isOverdue ? (
                            <span className="text-[10px] uppercase font-black tracking-wider px-2 py-0.5 rounded-full border bg-red-500/20 text-red-300 border-red-500/40 flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                              {tMonitor('callingOverdue', { time: callingStatus.formattedElapsed })}
                            </span>
                          ) : (
                            <span className="text-[10px] uppercase font-black tracking-wider px-2 py-0.5 rounded-full border bg-amber-500/20 text-amber-300 border-amber-500/40 flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                              {tMonitor('callingElapsed', { time: callingStatus?.formattedElapsed || '0:00' })}
                            </span>
                          )
                        ) : (
                          <span className="text-[9px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded-full border bg-emerald-500/20 text-emerald-400 border-emerald-500/30 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            {t('boardStatus.active')}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Divided Players Rows */}
                    <div className="divide-y divide-border/40">
                      <div className="px-4 py-2.5 sm:px-5 flex items-center justify-between text-xs sm:text-sm hover:bg-card/20 transition-colors">
                        {p1 ? (
                          <Link
                            href={`/player/${p1.user_id || p1.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="font-semibold text-foreground truncate min-w-0 flex-1 mr-2 hover:underline hover:text-primary transition-colors"
                          >
                            {p1.nickname}
                          </Link>
                        ) : (
                          <span className="font-semibold text-foreground truncate min-w-0 flex-1 mr-2">
                            P1
                          </span>
                        )}
                        <span className={`font-mono font-black text-sm sm:text-base shrink-0 ${isCalling ? 'text-amber-400' : 'text-primary'}`}>
                          {currentMatch.player1_legs_won}
                        </span>
                      </div>

                      <div className="px-4 py-2.5 sm:px-5 flex items-center justify-between text-xs sm:text-sm hover:bg-card/20 transition-colors">
                        {p2 ? (
                          <Link
                            href={`/player/${p2.user_id || p2.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="font-semibold text-foreground truncate min-w-0 flex-1 mr-2 hover:underline hover:text-primary transition-colors"
                          >
                            {p2.nickname}
                          </Link>
                        ) : (
                          <span className="font-semibold text-foreground truncate min-w-0 flex-1 mr-2">
                            P2
                          </span>
                        )}
                        <span className={`font-mono font-black text-sm sm:text-base shrink-0 ${isCalling ? 'text-amber-400' : 'text-primary'}`}>
                          {currentMatch.player2_legs_won}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : isPaused ? (
                  <div className="flex flex-col flex-1">
                    {/* Paused Status Bar */}
                    <div className="px-4 py-2 sm:px-5 border-b border-border/40 bg-card/20 flex items-center justify-between gap-2 text-[11px] font-semibold text-muted-foreground">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Pause className="size-3.5 text-amber-500 shrink-0" />
                        <span className="truncate">{tMonitor('pausedDesc')}</span>
                      </div>
                      <div className="shrink-0">
                        <span className="text-[9px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded-full border bg-amber-500/20 text-amber-400 border-amber-500/30 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                          {tMonitor('statusPaused')}
                        </span>
                      </div>
                    </div>

                    <div className="p-6 text-center flex flex-col items-center justify-center gap-2.5 my-auto">
                      <div className="size-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500/80">
                        <Pause className="size-5" />
                      </div>
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-xs font-semibold text-foreground">
                          {tMonitor('boardPausedTitle')}
                        </span>
                        <span className="text-[10px] text-muted-foreground/70 leading-relaxed max-w-[200px]">
                          {tMonitor('boardPausedDesc')}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col flex-1">
                    {/* Idle Status Bar (Second Row) */}
                    <div className="px-4 py-2 sm:px-5 border-b border-border/40 bg-card/20 flex items-center justify-between gap-2 text-[11px] font-semibold text-muted-foreground">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Target className="size-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate">{tMonitor('idleDesc')}</span>
                      </div>
                      <div className="shrink-0">
                        <span className="text-[9px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded-full border bg-muted/40 text-muted-foreground border-border/40">
                          {tMonitor('idle')}
                        </span>
                      </div>
                    </div>

                    <div className="p-6 text-center flex flex-col items-center justify-center gap-2.5 my-auto">
                      <div className="size-10 rounded-xl bg-muted/20 border border-border/40 flex items-center justify-center text-muted-foreground/60 group-hover:text-primary group-hover:border-primary/40 group-hover:bg-primary/5 transition-colors">
                        <Target className="size-5" />
                      </div>
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                          {tMonitor('assignMatchBtn')}
                        </span>
                        <span className="text-[10px] text-muted-foreground/70 leading-relaxed max-w-[200px]">
                          {tMonitor('clickToAssign')}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons Footer */}
              {isActive && currentMatch ? (
                <div className="p-3.5 sm:p-4 border-t border-border/40 bg-muted/5 flex flex-col gap-2">
                  {isCalling ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        disabled={startingMatchId === currentMatch.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartMatch(currentMatch.id, board.id);
                        }}
                        className="w-full text-xs sm:text-sm font-bold rounded-xl h-10 gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs enabled:active:scale-[0.96] cursor-pointer"
                      >
                        {startingMatchId === currentMatch.id ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Play className="size-4 fill-current" />
                        )}
                        <span>{tMonitor('startMatchBtn')}</span>
                      </Button>

                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="text-xs font-semibold rounded-xl h-9 gap-1.5 border-border/40 hover:bg-muted/40 text-muted-foreground hover:text-foreground enabled:active:scale-[0.96]"
                        >
                          <Link href={`/match/${currentMatch.id}`} target="_blank" onClick={(e) => e.stopPropagation()}>
                            <Smartphone className="size-3.5" />
                            <span>{tMonitor('openScorer')}</span>
                          </Link>
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={recallingBoardId === board.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRecallMatch(currentMatch.id, board.id);
                          }}
                          className="text-xs font-semibold rounded-xl h-9 gap-1.5 border-amber-500/30 hover:bg-amber-500/10 text-amber-400 hover:text-amber-300 enabled:active:scale-[0.96] cursor-pointer"
                        >
                          <RotateCcw className="size-3.5" />
                          <span>{recallingBoardId === board.id ? tMonitor('recallingMatch') : tMonitor('recallMatch')}</span>
                        </Button>
                      </div>
                    </>
                  ) : (
                    <>
                      <Button
                        asChild
                        size="sm"
                        className="w-full text-xs sm:text-sm font-bold rounded-xl h-10 gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs enabled:active:scale-[0.96]"
                      >
                        <Link href={`/board/${board.id}`} target="_blank" onClick={(e) => e.stopPropagation()}>
                          <Smartphone className="size-4" />
                          <span>{tMonitor('openScorer')}</span>
                        </Link>
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedMatch(currentMatch);
                        }}
                        className="w-full text-xs sm:text-sm font-semibold rounded-xl h-9.5 gap-2 border-border/40 hover:bg-muted/40 text-muted-foreground hover:text-foreground enabled:active:scale-[0.96] cursor-pointer"
                      >
                        <CheckCircle2 className="size-4" />
                        <span>{tMonitor('settleMatch')}</span>
                      </Button>
                    </>
                  )}
                </div>
              ) : isPaused ? (
                <div className="p-3.5 sm:p-4 border-t border-border/40 bg-muted/5 flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyBoardId === board.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleResumeBoard(board.id);
                    }}
                    className="w-full text-xs font-semibold rounded-xl h-9.5 gap-2 border-emerald-500/30 hover:bg-emerald-500/10 text-emerald-400 hover:text-emerald-300 transition-all cursor-pointer"
                  >
                    {busyBoardId === board.id ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Play className="size-3.5 fill-current" />
                    )}
                    <span>{busyBoardId === board.id ? tMonitor('resumingBoard') : tMonitor('resumeBoardBtn')}</span>
                  </Button>
                </div>
              ) : (
                <div className="p-3.5 sm:p-4 border-t border-border/40 bg-muted/5 flex flex-col">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAssignModalBoard(board);
                    }}
                    className="w-full text-xs font-semibold rounded-xl h-9.5 gap-2 border-border/50 hover:border-primary/40 hover:bg-primary/5 hover:text-primary transition-all cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    <span>{tMonitor('assignMatchBtn')}</span>
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Manage Match Modal */}
      <ManageMatchModal
        tournamentId={tournamentId}
        match={selectedMatch}
        isOpen={Boolean(selectedMatch)}
        onClose={() => setSelectedMatch(null)}
        legsToWin={selectedMatch?.legs_to_win ?? legsToWin}
        players={players}
        boards={localBoards}
        allMatches={localMatches}
      />

      {/* Dedicated Board QR Code & Station Modal */}
      <BoardQRCodeModal
        board={qrModalBoard}
        isOpen={Boolean(qrModalBoard)}
        onClose={() => setQrModalBoard(null)}
        tournamentName={tournamentName}
        tournamentPassword={tournamentPassword}
      />

      {/* Manual Match Assignment to Board Modal */}
      <AssignMatchToBoardModal
        board={assignModalBoard}
        isOpen={Boolean(assignModalBoard)}
        onClose={() => setAssignModalBoard(null)}
        queue={queue}
        playerMap={playerMap}
        onAssignMatch={handleAssignMatchToBoard}
      />

      {/* Confirmation Dialog for Removing a Board */}
      <Dialog open={Boolean(boardToRemove)} onOpenChange={(open) => !open && setBoardToRemove(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {boardToRemove && tMonitor('confirmRemoveBoardTitle', { number: boardToRemove.board_number })}
            </DialogTitle>
          </DialogHeader>
          <DialogBody className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {boardToRemove &&
              tMonitor('confirmRemoveBoardDesc', {
                number: boardToRemove.board_number,
                count: Math.max(1, localBoards.length - 1),
              })}
          </DialogBody>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setBoardToRemove(null)}
              disabled={Boolean(busyBoardId)}
              className="rounded-xl font-semibold text-xs cursor-pointer"
            >
              {t('close')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleConfirmRemoveBoard}
              disabled={Boolean(busyBoardId)}
              className="rounded-xl font-bold text-xs gap-1.5 shadow-xs cursor-pointer"
            >
              {busyBoardId ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
              <span>{busyBoardId ? tMonitor('removingBoard') : tMonitor('confirmRemoveBoardAction')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

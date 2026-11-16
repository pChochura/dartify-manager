'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useLiveBoardsAndMatches } from '@/features/tournament-live/useLiveBoardsAndMatches';
import {
  Target,
  AlertCircle,
  Loader2,
  Plus,
  Trash2,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { ManageMatchModal } from '@/features/manage-match/ManageMatchModal';
import { BoardQRCodeModal } from '@/features/sharing/BoardQRCodeModal';
import { PairStationDialog } from '@/features/board-station/PairStationDialog';
import { AssignMatchToBoardModal } from './AssignMatchToBoardModal';
import { BoardRowItem } from './BoardRow';
import { LiveRail } from './LiveRail';
import { buildAttentionItems } from '@/domain/tournament/live-attention';
import type { TournamentPhase } from '@/domain/tournament/phases';
import {
  previewNextQueue,
  getCallingMatchStatus,
  isBoardNumberAssignedToGroup,
  resolveDispatchMode,
  type BoardDispatchMode,
} from '@/domain/tournament/board-allocation';
import { getStartingScore } from '@/domain/tournament/bracket-utils';
import {
  updateBoardGroupAssignmentsAction,
  recallCallingMatchAction,
  callMatchToBoardAction,
  replaceBoardMatchAction,
  addLiveBoardAction,
  removeLiveBoardAction,
} from '@/app/dashboard/tournaments/actions';
import { startMatchAction } from '@/app/match/actions';
import { cn } from '@/lib/utils';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';

export interface BoardMonitorProps {
  tournamentId: string;
  tournamentName: string;
  tournamentPassword?: string | null;
  tournamentStatus?: string;
  gameMode?: string;
  phases?: TournamentPhase[];
  initialBoards: BoardRow[];
  matches: MatchRow[];
  players: PlayerRow[];
  legsToWin?: number;
  initialAutoAssignBoards?: boolean;
  initialBoardDispatchMode?: string;
  initialGroupAssignments?: Record<number, number>;
  boards?: BoardRow[];
  matchesList?: MatchRow[];
  onAddBoardExternal?: () => void;
  onUpdateBoardExternal?: (boardId: string, updater: (b: BoardRow) => BoardRow) => void;
  onUpdateMatchExternal?: (matchId: string, updater: (m: MatchRow) => MatchRow) => void;
}

export function BoardMonitor({
  tournamentId,
  tournamentName,
  tournamentPassword,
  gameMode,
  initialBoards,
  matches,
  players,
  legsToWin,
  initialAutoAssignBoards = true,
  initialBoardDispatchMode = 'group_pinned',
  initialGroupAssignments,
  boards: controlledBoards,
  matchesList: controlledMatches,
  onAddBoardExternal,
  onUpdateBoardExternal,
  onUpdateMatchExternal,
}: BoardMonitorProps) {
  const t = useTranslations('Tournament');
  const tMonitor = useTranslations('Tournament.boardMonitor');

  const isHost = !controlledBoards && !controlledMatches;
  const liveState = useLiveBoardsAndMatches(tournamentId, initialBoards, matches, isHost);
  const localBoards = controlledBoards ?? liveState.boards;
  const localMatches = controlledMatches ?? liveState.matches;
  const updateBoard = onUpdateBoardExternal ?? liveState.updateBoard;
  const updateMatch = onUpdateMatchExternal ?? liveState.updateMatch;
  const addBoard = liveState.addBoard;
  const removeBoard = liveState.removeBoard;

  // Groups and Custom Station Assignments
  const distinctGroups = useMemo<number[]>(() => {
    const s = new Set<number>();
    for (const m of localMatches) {
      if (m.group_number !== null && m.group_number !== undefined) {
        s.add(m.group_number);
      }
    }
    return Array.from(s).sort((a, b) => a - b);
  }, [localMatches]);

  const [customGroupAssignments, setCustomGroupAssignments] = useState<Record<number, number>>(
    initialGroupAssignments || {}
  );

  const handleAssignStationToGroup = async (boardNumber: number, groupNumber: number) => {
    const next = { ...customGroupAssignments, [boardNumber]: groupNumber };
    setCustomGroupAssignments(next);
    try {
      await updateBoardGroupAssignmentsAction(tournamentId, next);
    } catch {
      // Revert if failed
      setCustomGroupAssignments(customGroupAssignments);
    }
  };

  const [boardDispatchMode] = useState<BoardDispatchMode>(resolveDispatchMode(initialBoardDispatchMode));
  const [boardSort, setBoardSort] = useState<'order' | 'attention'>('order');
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
  // Remote Station Pairing modal state
  const [pairStationBoard, setPairStationBoard] = useState<BoardRow | null>(null);
  // Manual match assignment / replacement modal state
  const [assignModalState, setAssignModalState] = useState<{
    board: BoardRow;
    replacingMatch?: MatchRow | null;
  } | null>(null);

  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  const idleBoards = useMemo(
    () => localBoards.filter((b) => b.status === 'idle' || b.status === 'available'),
    [localBoards]
  );

  // On Deck Queue derived from domain preview
  const queue = previewNextQueue(localMatches, idleBoards, {
    dispatchMode: boardDispatchMode,
    now: currentTime,
    totalBoardsCount: localBoards.length,
    allBoardNumbers: localBoards.map((b) => b.board_number),
    customGroupAssignments,
  });

  const sortedBoards = useMemo(() => {
    // Urgency rank: overdue call, calling, idle, in play. Stable on board number.
    const boardUrgency = (board: BoardRow) => {
      const match = localMatches.find((m) => m.id === board.current_match_id || m.board_id === board.id);
      const calling = (board.status === 'calling' || match?.status === 'calling') && Boolean(match);
      const inPlay = (board.status === 'active' || match?.status === 'in_progress') && Boolean(match);
      if (calling) return getCallingMatchStatus(match!, 180, currentTime)?.isOverdue ? 0 : 1;
      if (inPlay) return 3;
      return 2;
    };

    return boardSort === 'attention'
      ? [...localBoards].sort((a, b) => boardUrgency(a) - boardUrgency(b) || a.board_number - b.board_number)
      : localBoards;
  }, [localBoards, localMatches, boardSort, currentTime]);

  const attentionItems = useMemo(() => {
    return buildAttentionItems({
      boards: localBoards,
      matches: localMatches,
      queue,
      autoAssignBoards: initialAutoAssignBoards,
      now: currentTime,
    });
  }, [localBoards, localMatches, queue, initialAutoAssignBoards, currentTime]);

  // Dispatch a single match from the on-deck queue onto an idle board
  const handleCallSingleMatch = async (matchId: string) => {
    if (idleBoards.length === 0 || callingMatchId) return;
    const qItem = queue.find((q) => q.matchId === matchId);
    let targetBoard = qItem?.suggestedBoardNumber
      ? idleBoards.find((b) => b.board_number === qItem.suggestedBoardNumber)
      : undefined;
    if (!targetBoard) targetBoard = idleBoards[0];
    if (!targetBoard) return;

    setCallingMatchId(matchId);
    try {
      const res = await callMatchToBoardAction(tournamentId, matchId, targetBoard.id);
      if (!res.error) {
        updateBoard(targetBoard.id, (b) => ({ ...b, status: 'calling', current_match_id: matchId }));
        updateMatch(matchId, (m) => ({ ...m, status: 'calling', board_id: targetBoard.id }));
      }
    } finally {
      setCallingMatchId(null);
    }
  };

  // Start match immediately
  const handleStartMatch = async (matchId: string, boardId: string) => {
    setStartingMatchId(matchId);
    try {
      const res = await startMatchAction(matchId);
      if (res?.success) {
        updateBoard(boardId, (b) => ({ ...b, status: 'active', current_match_id: matchId }));
        updateMatch(matchId, (m) => ({ ...m, status: 'in_progress', board_id: boardId }));
      }
    } finally {
      setStartingMatchId(null);
    }
  };

  // Recall calling match back to queue
  const handleRecallMatch = async (matchId: string, boardId: string) => {
    setRecallingBoardId(boardId);
    try {
      const res = await recallCallingMatchAction(tournamentId, matchId, boardId);
      if (!res.error) {
        updateBoard(boardId, (b) => ({ ...b, status: 'idle', current_match_id: null }));
        updateMatch(matchId, (m) => ({ ...m, status: 'pending', board_id: null }));
      }
    } finally {
      setRecallingBoardId(null);
    }
  };

  // Board management
  const [isAddingBoard, setIsAddingBoard] = useState(false);
  const [busyBoardId, setBusyBoardId] = useState<string | null>(null);
  const [boardToRemove, setBoardToRemove] = useState<BoardRow | null>(null);
  const [boardActionError, setBoardActionError] = useState<string | null>(null);

  const handleAddBoard = async () => {
    if (onAddBoardExternal) {
      onAddBoardExternal();
      return;
    }
    if (isAddingBoard) return;
    setIsAddingBoard(true);
    setBoardActionError(null);
    try {
      const res = await addLiveBoardAction(tournamentId);
      if (res?.error) {
        setBoardActionError(res.error);
      } else if (res?.board) {
        addBoard(res.board);
      }
    } catch {
      setBoardActionError('Failed to add board.');
    } finally {
      setIsAddingBoard(false);
    }
  };

  const handleConfirmRemoveBoard = async () => {
    if (!boardToRemove || busyBoardId) return;
    const toRemoveId = boardToRemove.id;
    setBusyBoardId(toRemoveId);
    setBoardActionError(null);
    try {
      const res = await removeLiveBoardAction(tournamentId, toRemoveId);
      if (res?.error) {
        setBoardActionError(res.error);
      } else {
        removeBoard(toRemoveId);
        setBoardToRemove(null);
      }
    } catch {
      setBoardActionError('Failed to remove board.');
    } finally {
      setBusyBoardId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4 w-full min-w-0">
      {/* Two-zone body: Boards List and Right Attention/Queue Rail */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* Right Rail (Sticky on Desktop) */}
        <LiveRail
          queue={queue}
          attention={attentionItems}
          playerMap={playerMap}
          idleBoardsCount={idleBoards.length}
          onCallMatch={handleCallSingleMatch}
          callingMatchId={callingMatchId}
          className="lg:sticky lg:top-16 lg:order-2"
        />

        {/* Left Column: Boards Toolbar and Full-Width Rows */}
        <div className="flex min-w-0 flex-col gap-3 lg:order-1">
          {/* Boards Toolbar Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-1 w-full min-w-0">
            <div className="flex items-center justify-between sm:justify-start gap-2 w-full sm:w-auto">
              <div className="flex items-center gap-2">
                <Target className="size-4 text-muted-foreground" />
                <h3 className="text-xs font-bold tracking-tight uppercase text-muted-foreground">
                  {tMonitor('boardsSectionTitle')}
                </h3>
              </div>

              {/* Active Boards Count (Mobile: shown top-right of section header) */}
              <span className="text-xs font-mono text-muted-foreground sm:hidden px-1">
                {tMonitor('boardsSectionCount', {
                  active: localBoards.filter((b) => b.status === 'active' || b.status === 'calling').length,
                  total: localBoards.length,
                })}
              </span>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto flex-wrap min-w-0">
              {/* Sort Pills */}
              <div className="flex items-center gap-1.5" role="group" aria-label={tMonitor('boardsSortLabel')}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-pressed={boardSort === 'order'}
                  onClick={() => setBoardSort('order')}
                  className={cn(
                    'h-8 px-2.5 sm:px-3 text-xs font-semibold rounded-xl transition-all duration-150 cursor-pointer whitespace-nowrap',
                    boardSort === 'order'
                      ? 'bg-card text-foreground shadow-xs border-border/60'
                      : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                  )}
                >
                  {tMonitor('boardsSortOrder')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-pressed={boardSort === 'attention'}
                  onClick={() => setBoardSort('attention')}
                  className={cn(
                    'h-8 px-2.5 sm:px-3 text-xs font-semibold rounded-xl transition-all duration-150 cursor-pointer whitespace-nowrap',
                    boardSort === 'attention'
                      ? 'bg-card text-foreground shadow-xs border-border/60'
                      : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                  )}
                >
                  {tMonitor('boardsSortAttention')}
                </Button>
              </div>

              {/* Add Board Button */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isAddingBoard}
                onClick={handleAddBoard}
                className="h-8 px-2.5 sm:px-3 rounded-xl border-border/40 hover:bg-card hover:border-border text-foreground font-semibold text-xs gap-1.5 cursor-pointer shadow-2xs"
              >
                {isAddingBoard ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Plus className="size-3.5 text-primary" />
                )}
                <span>{isAddingBoard ? tMonitor('addingBoard') : tMonitor('addBoardBtn')}</span>
              </Button>

              {/* Active Boards Count (Desktop) */}
              <span className="hidden sm:inline text-xs font-mono text-muted-foreground shrink-0 px-1">
                {tMonitor('boardsSectionCount', {
                  active: localBoards.filter((b) => b.status === 'active' || b.status === 'calling').length,
                  total: localBoards.length,
                })}
              </span>
            </div>
          </div>

          {boardActionError && (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-medium">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="size-4 shrink-0" />
                <span className="truncate">{boardActionError}</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setBoardActionError(null)}
                className="h-7 px-2 text-xs font-bold text-destructive hover:bg-destructive/15 shrink-0"
              >
                {t('close')}
              </Button>
            </div>
          )}

          {/* Unified Divided List of Board Rows */}
          <div className="w-full rounded-2xl border border-border/40 bg-card/15 divide-y divide-border/40 overflow-hidden shadow-xs">
            {sortedBoards.map((board) => {
              const currentMatch = localMatches.find(
                (m) => m.id === board.current_match_id || m.board_id === board.id
              ) ?? null;
              const p1 = currentMatch?.player1_id ? playerMap.get(currentMatch.player1_id) ?? null : null;
              const p2 = currentMatch?.player2_id ? playerMap.get(currentMatch.player2_id) ?? null : null;
              const callingStatus = currentMatch ? getCallingMatchStatus(currentMatch, 180, currentTime) : null;

              const assignedGroupNumber =
                customGroupAssignments[board.board_number] ??
                distinctGroups.find((g) =>
                  isBoardNumberAssignedToGroup(board.board_number, g, distinctGroups.length, {
                    allBoardNumbers: localBoards.map((b) => b.board_number),
                    totalBoardsCount: localBoards.length,
                  })
                ) ??
                (distinctGroups.length > 0 ? distinctGroups[0] : null);

              return (
                <BoardRowItem
                  key={board.id}
                  board={board}
                  currentMatch={currentMatch}
                  player1={p1}
                  player2={p2}
                  callingStatus={callingStatus}
                  assignedGroupNumber={assignedGroupNumber}
                  distinctGroups={distinctGroups}
                  totalBoards={localBoards.length}
                  onStartMatch={(mId, bId) => handleStartMatch(mId, bId)}
                  onSettleMatch={(m) => setSelectedMatch(m)}
                  onAssignMatch={(b) => setAssignModalState({ board: b })}
                  onReplaceMatch={(b, m) => setAssignModalState({ board: b, replacingMatch: m })}
                  onRecallMatch={(mId, bId) => handleRecallMatch(mId, bId)}
                  onPairStation={(b) => setPairStationBoard(b)}
                  onShowQr={(b) => setQrModalBoard(b)}
                  onAssignGroup={handleAssignStationToGroup}
                  onRemoveBoard={(b) => setBoardToRemove(b)}
                  isStartingMatch={startingMatchId === currentMatch?.id}
                  isRecallingMatch={recallingBoardId === board.id}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Manage Match Modal */}
      <ManageMatchModal
        tournamentId={tournamentId}
        match={selectedMatch}
        isOpen={Boolean(selectedMatch)}
        onClose={() => setSelectedMatch(null)}
        legsToWin={legsToWin ?? 2}
        players={players}
        boards={localBoards}
        allMatches={localMatches}
        onMatchUpdated={(updated) => {
          updateMatch(updated.id, () => updated);
          if (updated.status === 'completed' && updated.board_id) {
            updateBoard(updated.board_id, (b) => ({ ...b, status: 'idle', current_match_id: null }));
          }
        }}
      />

      {/* Board QR Code Modal */}
      {qrModalBoard && (
        <BoardQRCodeModal
          board={qrModalBoard}
          tournamentName={tournamentName}
          tournamentPassword={tournamentPassword}
          isOpen={Boolean(qrModalBoard)}
          onClose={() => setQrModalBoard(null)}
        />
      )}

      {/* Remote Station Pairing Dialog */}
      {pairStationBoard && (
        <PairStationDialog
          isOpen={Boolean(pairStationBoard)}
          onClose={() => setPairStationBoard(null)}
          tournamentId={tournamentId}
          boardNumber={pairStationBoard.board_number}
          boards={localBoards}
        />
      )}

      {/* Manual Match Assignment / Replacement Modal */}
      {assignModalState && (
        <AssignMatchToBoardModal
          board={assignModalState.board}
          isOpen={Boolean(assignModalState)}
          onClose={() => setAssignModalState(null)}
          queue={queue}
          playerMap={playerMap}
          isReplacing={Boolean(assignModalState.replacingMatch)}
          onAssignMatch={async (matchId: string, boardId: string) => {
            const replacingMatch = assignModalState.replacingMatch;
            if (replacingMatch) {
              const res = await replaceBoardMatchAction(
                tournamentId,
                boardId,
                replacingMatch.id,
                matchId
              );
              if (res?.error) {
                setBoardActionError(res.error);
              } else {
                const startingScore = getStartingScore(replacingMatch.game_mode || gameMode || '501');
                updateBoard(boardId, (b) => ({ ...b, status: 'calling', current_match_id: matchId }));
                updateMatch(replacingMatch.id, (m) => ({
                  ...m,
                  status: 'pending',
                  board_id: null,
                  player1_legs_won: 0,
                  player2_legs_won: 0,
                  player1_score: startingScore,
                  player2_score: startingScore,
                  current_leg: 1,
                  current_turn_player_id: m.player1_id || null,
                  winner_id: null,
                  started_at: null,
                  ended_at: null,
                }));
                updateMatch(matchId, (m) => ({ ...m, status: 'calling', board_id: boardId }));
              }
            } else {
              const res = await callMatchToBoardAction(tournamentId, matchId, boardId);
              if (res?.error) {
                setBoardActionError(res.error);
              } else {
                updateBoard(boardId, (b) => ({ ...b, status: 'calling', current_match_id: matchId }));
                updateMatch(matchId, (m) => ({ ...m, status: 'calling', board_id: boardId }));
              }
            }
          }}
        />
      )}

      {/* Confirm Remove Board Dialog */}
      <Dialog open={Boolean(boardToRemove)} onOpenChange={(open) => !open && setBoardToRemove(null)}>
        <DialogContent size="sm">
          <DialogHeader
            icon={<Trash2 className="size-5 text-destructive shrink-0" />}
            title={boardToRemove ? tMonitor('confirmRemoveBoardTitle', { number: boardToRemove.board_number }) : ''}
            onClose={() => setBoardToRemove(null)}
          />
          <DialogBody className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {boardToRemove &&
              tMonitor('confirmRemoveBoardDesc', {
                number: boardToRemove.board_number,
                count: Math.max(1, localBoards.length - 1),
              })}
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setBoardToRemove(null)}
              disabled={Boolean(busyBoardId)}
            >
              {t('close')}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleConfirmRemoveBoard}
              disabled={Boolean(busyBoardId)}
              className="gap-1.5"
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

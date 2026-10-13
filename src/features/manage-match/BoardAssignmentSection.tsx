'use client';

import { Target, Loader2, Check, Save, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { findBoardConflict, shortenNickname } from '@/domain/tournament/manage-match';
import type { Translator } from './model';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';

interface Props {
  tModal: Translator;
  tBracket: Translator;
  match: MatchRow;
  boards: BoardRow[];
  allMatches: MatchRow[];
  playerMap: Map<string, PlayerRow>;
  selectedBoardId: string;
  isSaving: boolean;
  saved: boolean;
  onSelectBoard: (boardId: string) => void;
  onSave: () => void;
}

/** Lets the organizer move the match to another physical board, warning about conflicts. */
export function BoardAssignmentSection({
  tModal,
  tBracket,
  match,
  boards,
  allMatches,
  playerMap,
  selectedBoardId,
  isSaving: isSavingBoard,
  saved: boardSavedSuccess,
  onSelectBoard,
  onSave: handleSaveBoard,
}: Props) {
  const boardMap = new Map(boards.map((b) => [b.id, b]));
  const currentAssignedBoard = match.board_id ? boardMap.get(match.board_id) : null;
  const conflictMatch = findBoardConflict(allMatches, match.id, selectedBoardId);
  const conflictP1 = conflictMatch?.player1_id ? playerMap.get(conflictMatch.player1_id) : null;
  const conflictP2 = conflictMatch?.player2_id ? playerMap.get(conflictMatch.player2_id) : null;
  const conflictBoard = selectedBoardId ? boardMap.get(selectedBoardId) : null;

  return (
      <div className="p-3 sm:p-3.5 rounded-2xl bg-card/25 border border-border/70 backdrop-blur-[2px] flex flex-col gap-2.5 min-w-0">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 shrink-0">
            <Target className="w-3.5 h-3.5 text-primary" />
            {tModal('boardSection')}
          </span>

          {currentAssignedBoard ? (
            <Badge variant="outline" className="font-mono text-[11px] text-amber-400 border-amber-500/30 bg-amber-500/10 px-2 py-0.5 shrink-0">
              {tBracket('boardBadge', { number: currentAssignedBoard.board_number })}
            </Badge>
          ) : (
            <Badge variant="outline" className="text-[11px] text-muted-foreground border-border/60 px-2 py-0.5 shrink-0">
              {tBracket('waitingBoard')}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2 min-w-0 w-full">
          <select
            value={selectedBoardId}
            onChange={(e) => {
              onSelectBoard(e.target.value);
            }}
            className="min-w-0 flex-1 px-3 py-1.5 h-10 rounded-xl border border-border/70 bg-background text-base sm:text-sm font-medium focus:ring-2 focus:ring-primary focus:outline-none truncate"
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
                const p1Short = shortenNickname(occP1?.nickname, 'P1');
                const p2Short = shortenNickname(occP2?.nickname, 'P2');
                label = tModal('boardOccupied', {
                  number: b.board_number,
                  order: occMatch.match_order,
                  p1: p1Short,
                  p2: p2Short,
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
            className="rounded-xl text-xs sm:text-sm gap-1.5 shrink-0 font-semibold h-10 px-3.5 enabled:active:scale-[0.96]"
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
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2 text-xs text-amber-300 leading-relaxed">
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
          <span className="text-[11px] text-emerald-400 font-medium flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {tModal('boardSavedSuccess')}
          </span>
        )}
      </div>
  );
}

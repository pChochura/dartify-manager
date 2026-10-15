'use client';

import { useTranslations } from 'next-intl';
import { AlertCircle } from '@/components/icons';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { isMatchSettled } from '@/domain/tournament/manage-match';
import { BoardAssignmentSection } from './BoardAssignmentSection';
import { KeypadBanner, ManageMatchHeader } from './ManageMatchHeader';
import { ManageMatchFooter } from './ManageMatchFooter';
import { ScoreSettlementSection } from './ScoreSettlementSection';
import type { Translator } from './model';
import { useManageMatch } from './useManageMatch';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';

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
  const t = useTranslations('Tournament') as unknown as Translator;
  const tBracket = useTranslations('Tournament.bracket') as unknown as Translator;
  const tModal = useTranslations('Tournament.manageMatchModal') as unknown as Translator;
  const state = useManageMatch({ tournamentId, match, legsToWin, onClose });

  if (!match) return null;

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const isCompleted = isMatchSettled(match);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-2xl w-full max-h-[88dvh] rounded-2xl sm:rounded-3xl border border-border/50 bg-card/40 backdrop-blur-xl shadow-2xl flex flex-col p-0 overflow-hidden box-border"
      >
        <ManageMatchHeader
          tModal={tModal}
          match={match}
          isCompleted={isCompleted}
          onClose={onClose}
        />

        <div className="overflow-y-auto overscroll-contain flex-1 flex flex-col divide-y divide-border/40 min-w-0 stylized-scrollbar">
          {state.actionError && (
            <div className="px-5 py-2.5 bg-destructive/10 text-xs text-destructive flex items-center gap-2 min-w-0">
              <AlertCircle className="size-4 shrink-0" />
              <span className="min-w-0 break-words">{state.actionError}</span>
            </div>
          )}

          <KeypadBanner
            tModal={tModal}
            matchId={match.id}
            tournamentId={match.tournament_id}
          />

          <BoardAssignmentSection
            tModal={tModal}
            tBracket={tBracket}
            match={match}
            boards={boards}
            allMatches={allMatches}
            playerMap={playerMap}
            selectedBoardId={state.selectedBoardId}
            isSaving={state.isSavingBoard}
            saved={state.boardSavedSuccess}
            onSelectBoard={state.selectBoard}
            onSave={state.saveBoard}
          />

          <ScoreSettlementSection
            t={t}
            tModal={tModal}
            match={match}
            legsToWin={legsToWin}
            playerMap={playerMap}
            settlement={state.settlement}
            isSubmitting={state.isSubmittingResult}
            onSetMode={state.setMode}
            onSetLegs={state.setLegs}
            onSetQuickWinner={state.setQuickWinner}
            onSetWinner={state.setWinner}
          />
        </div>

        <ManageMatchFooter
          tModal={tModal}
          mode={state.settlement.mode}
          isCompleted={isCompleted}
          isSubmitting={state.isSubmittingResult}
          isResetting={state.isResettingMatch}
          canConfirm={Boolean(state.settlement.winnerId)}
          onReset={state.resetMatch}
          onClose={onClose}
          onConfirm={state.confirmResult}
        />
      </DialogContent>
    </Dialog>
  );
}

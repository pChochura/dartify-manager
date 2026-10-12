'use client';

import { useTranslations } from 'next-intl';
import { AlertCircle } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import type { Database } from '@/types/database';
import { isMatchSettled } from '@/domain/tournament/manage-match';
import { BoardAssignmentSection } from './BoardAssignmentSection';
import { KeypadBanner, ManageMatchHeader } from './ManageMatchHeader';
import { ManageMatchFooter } from './ManageMatchFooter';
import { ScoreSettlementSection } from './ScoreSettlementSection';
import type { Translator } from './model';
import { useManageMatch } from './useManageMatch';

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
  const t = useTranslations('Tournament') as unknown as Translator;
  const tBracket = useTranslations('Tournament.bracket') as unknown as Translator;
  const tModal = useTranslations('Tournament.manageMatchModal') as unknown as Translator;
  const state = useManageMatch({ tournamentId, match, legsToWin, onClose });

  if (!match) return null;

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const isCompleted = isMatchSettled(match);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl w-full max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden box-border rounded-3xl border border-border/80 shadow-2xl bg-card">
        <ManageMatchHeader tModal={tModal} match={match} isCompleted={isCompleted} />

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 flex flex-col gap-3 min-w-0 stylized-scrollbar">
          {state.actionError && (
            <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="min-w-0 break-words">{state.actionError}</span>
            </div>
          )}

          <KeypadBanner tModal={tModal} matchId={match.id} />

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
            onSetLegs={state.setLegs}
            onSetWinner={state.setWinner}
            onWalkover={state.awardWalkover}
          />
        </div>

        <ManageMatchFooter
          tModal={tModal}
          isCompleted={isCompleted}
          isSubmitting={state.isSubmittingResult}
          isResetting={state.isResettingMatch}
          canConfirm={Boolean(state.settlement.winnerId)}
          onReset={state.resetMatch}
          onClose={onClose}
          onConfirm={state.confirmWinner}
        />
      </DialogContent>
    </Dialog>
  );
}

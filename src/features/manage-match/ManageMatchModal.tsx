'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { AlertCircle, RotateCcw, Loader2 } from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { isMatchSettled } from '@/domain/tournament/manage-match';
import { substitutePlayerAction } from '@/app/dashboard/tournaments/actions';
import { SubstitutePlayerDialog } from '@/features/roster-manager/SubstitutePlayerDialog';
import { BoardAssignmentSection } from './BoardAssignmentSection';
import { MatchFormatSection } from './MatchFormatSection';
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
  allMatches,
  onMatchUpdated,
}: ManageMatchModalProps) {
  const t = useTranslations('Tournament') as unknown as Translator;
  const tBracket = useTranslations('Tournament.bracket') as unknown as Translator;
  const tModal = useTranslations('Tournament.manageMatchModal') as unknown as Translator;
  const state = useManageMatch({ tournamentId, match, legsToWin, onClose, onMatchUpdated });
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [substitutingPlayer, setSubstitutingPlayer] = useState<PlayerRow | null>(null);

  if (!match) return null;

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const isCompleted = isMatchSettled(match);

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="w-full max-w-[calc(100vw-2rem)] sm:max-w-2xl overflow-hidden">
          <ManageMatchHeader
            tModal={tModal}
            match={match}
            isCompleted={isCompleted}
            onClose={onClose}
          />

          <DialogBody className="p-0 gap-0 divide-y divide-border/40 min-w-0 max-w-full overflow-x-hidden">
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

          <MatchFormatSection
            tModal={tModal}
            match={match}
            legsToWin={state.currentLegsToWin}
            onSetLegsToWin={state.setCurrentLegsToWin}
            applyToAllPending={state.applyToAllPending}
            onSetApplyToAllPending={state.setApplyToAllPending}
            isSaving={state.isSavingLegs}
            saved={state.legsSavedSuccess}
            onSave={state.saveLegs}
          />

          <ScoreSettlementSection
            t={t}
            tModal={tModal}
            match={match}
            legsToWin={state.currentLegsToWin}
            playerMap={playerMap}
            settlement={state.settlement}
            isSubmitting={state.isSubmittingResult}
            isCompleted={isCompleted}
            isResetting={state.isResettingMatch}
            onReset={() => setShowResetConfirm(true)}
            isReopening={state.isReopeningMatch}
            onReopen={state.reopenMatch}
            onSetMode={state.setMode}
            onSetLegs={state.setLegs}
            onSetQuickWinner={state.setQuickWinner}
            onSetWinner={state.setWinner}
            onSubstitutePlayer={(p) => setSubstitutingPlayer(p)}
          />
        </DialogBody>

        <ManageMatchFooter
          tModal={tModal}
          mode={state.settlement.mode}
          isCompleted={isCompleted}
          isSubmitting={state.isSubmittingResult}
          isResetting={state.isResettingMatch}
          canConfirm={Boolean(state.settlement.winnerId)}
          onClose={onClose}
          onConfirm={state.confirmResult}
        />
      </DialogContent>
    </Dialog>

    {/* Reset Match Confirmation Dialog */}
    <Dialog open={showResetConfirm} onOpenChange={setShowResetConfirm}>
      <DialogContent className="max-w-md">
        <DialogHeader onClose={() => setShowResetConfirm(false)}>
          <DialogTitle className="flex items-center gap-2.5 text-destructive">
            <RotateCcw className="size-5 text-destructive shrink-0" />
            <span>{tModal('resetMatchModalTitle')}</span>
          </DialogTitle>
        </DialogHeader>

        <DialogBody className="gap-3">
          <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
            {tModal('resetMatchModalDesc')}
          </p>
        </DialogBody>

        <DialogFooter className="flex items-center justify-end gap-2.5 sm:gap-3 px-5 py-3.5 border-t border-border/40 bg-muted/10 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={state.isResettingMatch}
            onClick={() => setShowResetConfirm(false)}
            className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60 transition-colors"
          >
            {tModal('close')}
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

    {/* Dedicated Standalone Substitute Player Dialog */}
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
            current_turn_player_id: match.current_turn_player_id === oldPlayerId ? res.newPlayer.id : match.current_turn_player_id,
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

'use client';

import { CheckCircle2, Loader2 } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import type { SettlementMode } from '@/domain/tournament/manage-match';
import type { Translator } from './model';

interface Props {
  tModal: Translator;
  mode?: SettlementMode;
  isCompleted: boolean;
  isSubmitting: boolean;
  isResetting: boolean;
  canConfirm: boolean;
  onReset?: () => void;
  onClose: () => void;
  onConfirm: () => void;
}

export function ManageMatchFooter({
  tModal,
  mode = 'score',
  isCompleted,
  isSubmitting: isSubmittingResult,
  isResetting: isResettingMatch,
  canConfirm,
  onClose,
  onConfirm: handleConfirmWinner,
}: Props) {
  return (
    <DialogFooter>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isSubmittingResult || isResettingMatch}
        onClick={onClose}
        className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
      >
        {tModal('close')}
      </Button>

      <Button
        type="button"
        size="sm"
        disabled={isSubmittingResult || isResettingMatch || !canConfirm}
        onClick={handleConfirmWinner}
        className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-2 shadow-xs enabled:active:scale-[0.96]"
      >
        {isSubmittingResult ? (
          <>
            <Loader2 className="size-4 animate-spin shrink-0" />
            <span>{tModal('savingResult')}</span>
          </>
        ) : (
          <>
            <CheckCircle2 className="size-4 shrink-0" />
            <span>
              {mode === 'walkover'
                ? tModal('confirmWalkover')
                : isCompleted
                ? tModal('updateResult')
                : tModal('confirmResult')}
            </span>
          </>
        )}
      </Button>
    </DialogFooter>
  );
}

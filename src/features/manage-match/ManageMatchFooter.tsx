'use client';

import { CheckCircle2, Loader2, RotateCcw } from '@/components/icons';
import { Button } from '@/components/ui/button';
import type { SettlementMode } from '@/domain/tournament/manage-match';
import type { Translator } from './model';

interface Props {
  tModal: Translator;
  mode?: SettlementMode;
  isCompleted: boolean;
  isSubmitting: boolean;
  isResetting: boolean;
  canConfirm: boolean;
  onReset: () => void;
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
  onReset: handleResetMatch,
  onClose,
  onConfirm: handleConfirmWinner,
}: Props) {
  return (
    <div className="p-4 sm:px-6 sm:py-4 shrink-0 border-t border-border/40 bg-muted/5 flex flex-col-reverse md:flex-row items-stretch md:items-center justify-between gap-3 min-w-0 flex-wrap">
      {isCompleted ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isSubmittingResult || isResettingMatch}
          onClick={handleResetMatch}
          className="h-10 px-3.5 rounded-xl text-xs sm:text-sm text-destructive hover:bg-destructive/10 hover:text-destructive gap-1.5 font-semibold w-full md:w-auto justify-center enabled:active:scale-[0.96] shrink-0"
        >
          {isResettingMatch ? (
            <>
              <Loader2 className="size-3.5 animate-spin shrink-0" />
              <span>{tModal('reopeningMatch')}</span>
            </>
          ) : (
            <>
              <RotateCcw className="size-3.5 shrink-0" />
              <span>{tModal('reopenMatch')}</span>
            </>
          )}
        </Button>
      ) : (
        <div className="hidden md:block" />
      )}

      <div className="flex items-center gap-2.5 justify-end w-full md:w-auto shrink-0">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isSubmittingResult || isResettingMatch}
          onClick={onClose}
          className="h-10 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-semibold border-border/40 hover:bg-card/30 flex-1 md:flex-none justify-center enabled:active:scale-[0.96]"
        >
          {tModal('close')}
        </Button>

        <Button
          type="button"
          size="sm"
          disabled={isSubmittingResult || isResettingMatch || !canConfirm}
          onClick={handleConfirmWinner}
          className="h-10 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-2 shadow-xs flex-1 md:flex-none justify-center enabled:active:scale-[0.96]"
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
      </div>
    </div>
  );
}

'use client';

import { Loader2, LogOut, UserX } from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { Translator } from './model';

interface Props {
  t: Translator;
  tCommon: Translator;
  showLeaveDialog: boolean;
  isLeaving: boolean;
  removedNotice: string | null;
  onLeaveDialogChange: (open: boolean) => void;
  onConfirmLeave: () => void;
  onDismissRemovedNotice: () => void;
}

export function LobbyDialogs({
  t,
  tCommon,
  showLeaveDialog,
  isLeaving,
  removedNotice,
  onLeaveDialogChange,
  onConfirmLeave,
  onDismissRemovedNotice,
}: Props) {
  return (
    <>
      {/* Confirmation Dialog: Leave / Withdraw from Lobby */}
      <Dialog open={showLeaveDialog} onOpenChange={onLeaveDialogChange}>
        <DialogContent className="max-w-md w-full min-w-0 overflow-x-hidden">
          <DialogHeader className="min-w-0">
            <DialogTitle className="flex items-center gap-2 text-base font-bold min-w-0">
              <LogOut className="w-5 h-5 text-destructive shrink-0" />
              <span className="truncate">{t('leaveLobby')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed mt-2 text-muted-foreground break-words">
              {t('leaveConfirm')}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-2 mt-4 min-w-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLeaving}
              onClick={() => onLeaveDialogChange(false)}
              className="h-9 rounded-xl text-xs"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isLeaving}
              onClick={onConfirmLeave}
              className="h-9 rounded-xl text-xs font-semibold gap-1.5"
            >
              {isLeaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{t('leaving')}</span>
                </>
              ) : (
                <>
                  <LogOut className="w-3.5 h-3.5 rtl:-scale-x-100" />
                  <span>{t('leaveLobby')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Informed When Removed by Organizer */}
      <Dialog open={Boolean(removedNotice)} onOpenChange={(open) => !open && onDismissRemovedNotice()}>
        <DialogContent className="max-w-md w-full min-w-0 overflow-x-hidden">
          <DialogHeader className="min-w-0">
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-destructive min-w-0">
              <UserX className="w-5 h-5 shrink-0" />
              <span className="truncate">{t('removedByOrganizerTitle')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed mt-2 text-muted-foreground break-words">
              {t('removedByOrganizerDesc', { name: removedNotice || '' })}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="mt-4 min-w-0">
            <Button
              type="button"
              onClick={() => onDismissRemovedNotice()}
              className="h-9 rounded-xl text-xs w-full sm:w-auto px-5 font-bold bg-primary hover:bg-primary/90 text-white shadow-sm"
            >
              {t('dismissAndRejoin')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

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
      {/* Confirmation Dialog: Leave / Withdraw from Lobby */}
      <Dialog open={showLeaveDialog} onOpenChange={onLeaveDialogChange}>
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => onLeaveDialogChange(false)}>
            <div className="flex items-center gap-2.5 min-w-0">
              <LogOut className="size-5 text-destructive shrink-0" />
              <DialogTitle>{t('leaveLobby')}</DialogTitle>
            </div>
            <DialogDescription>
              {t('leaveConfirm')}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLeaving}
              onClick={() => onLeaveDialogChange(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isLeaving}
              onClick={onConfirmLeave}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs"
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
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => onDismissRemovedNotice()}>
            <div className="flex items-center gap-2.5 min-w-0">
              <UserX className="size-5 text-destructive shrink-0" />
              <DialogTitle className="text-destructive">
                {t('removedByOrganizerTitle')}
              </DialogTitle>
            </div>
            <DialogDescription>
              {t('removedByOrganizerDesc', { name: removedNotice || '' })}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button
              type="button"
              size="sm"
              onClick={() => onDismissRemovedNotice()}
              className="h-9 rounded-xl text-xs px-5 font-bold shadow-xs"
            >
              {t('dismissAndRejoin')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

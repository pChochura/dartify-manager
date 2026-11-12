'use client';

import { Loader2, LogOut, UserX } from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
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
        <DialogContent size="sm">
          <DialogHeader
            icon={<LogOut className="size-5 text-destructive shrink-0" />}
            title={t('leaveLobby')}
            onClose={() => onLeaveDialogChange(false)}
          />

          <DialogBody className="gap-3">
            <DialogDescription className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('leaveConfirm')}
            </DialogDescription>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLeaving}
              onClick={() => onLeaveDialogChange(false)}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isLeaving}
              onClick={onConfirmLeave}
              className="gap-1.5"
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
        <DialogContent size="sm">
          <DialogHeader
            icon={<UserX className="size-5 text-destructive shrink-0" />}
            title={t('removedByOrganizerTitle')}
            onClose={() => onDismissRemovedNotice()}
          />

          <DialogBody className="gap-3">
            <DialogDescription className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('removedByOrganizerDesc', { name: removedNotice || '' })}
            </DialogDescription>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              size="sm"
              onClick={() => onDismissRemovedNotice()}
            >
              {t('dismissAndRejoin')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

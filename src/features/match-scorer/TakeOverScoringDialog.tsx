'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ArrowLeftRight, Loader2 } from '@/components/icons';

interface TakeOverScoringDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  isTakingOver: boolean;
  activeStationName: string | null;
}

export function TakeOverScoringDialog({
  isOpen,
  onClose,
  onConfirm,
  isTakingOver,
  activeStationName,
}: TakeOverScoringDialogProps) {
  const t = useTranslations('MatchScorer');
  const tCommon = useTranslations('Common');

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isTakingOver && onClose()}>
      <DialogContent className="sm:max-w-md rounded-2xl bg-card border-border/60">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <ArrowLeftRight className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-foreground">
                {t('takeOverTitle')}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {t('takeOverDescription', {
                  stationName: activeStationName || t('anotherDevice'),
                })}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <DialogBody>
          <div className="p-3.5 rounded-xl bg-muted/20 border border-border/40 text-xs text-muted-foreground flex flex-col gap-1.5">
            <p className="font-semibold text-foreground">
              {t('takeOverNoticeHeader')}
            </p>
            <p>
              {t('takeOverNoticeDesc')}
            </p>
          </div>
        </DialogBody>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isTakingOver}
            className="h-9 px-4 rounded-xl border-border/60 text-xs font-semibold"
          >
            {tCommon('cancel')}
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={onConfirm}
            disabled={isTakingOver}
            className="h-9 px-4 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold gap-1.5"
          >
            {isTakingOver ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>{t('takingOver')}</span>
              </>
            ) : (
              <span>{t('takeOverConfirm')}</span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

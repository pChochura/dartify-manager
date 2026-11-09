'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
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
      <DialogContent size="sm">
        <DialogHeader
          icon={<ArrowLeftRight />}
          title={t('takeOverTitle')}
          onClose={onClose}
        />

        <DialogBody className="space-y-3">
          <p className="text-sm text-foreground leading-relaxed">
            {t('takeOverDescription', {
              stationName: activeStationName || t('anotherDevice'),
            })}
          </p>

          <p className="text-xs text-muted-foreground leading-relaxed">
            <span className="font-semibold text-foreground mr-1">
              {t('takeOverNoticeHeader')}:
            </span>
            {t('takeOverNoticeDesc')}
          </p>
        </DialogBody>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isTakingOver}
          >
            {tCommon('cancel')}
          </Button>
          <Button
            type="button"
            variant="default"
            onClick={onConfirm}
            disabled={isTakingOver}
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

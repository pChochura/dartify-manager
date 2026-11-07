'use client';

import React, { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Target } from '@/components/icons';
import { getDartsAtDoubleOptions } from '@/domain/tournament/checkouts';
import { cn } from '@/lib/utils';

export interface DartsAtDoublePromptDialogProps {
  open: boolean;
  scoreBefore: number;
  playerNickname?: string;
  onSelect: (dartsAtDouble: number) => void;
  onDismiss: () => void;
}

export function DartsAtDoublePromptDialog({
  open,
  scoreBefore,
  playerNickname,
  onSelect,
  onDismiss,
}: DartsAtDoublePromptDialogProps) {
  const t = useTranslations('MatchScorer');
  const tCommon = useTranslations('Common');
  const options = getDartsAtDoubleOptions(scoreBefore, false);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '3') {
        const val = Number(e.key);
        if (options.includes(val)) {
          e.preventDefault();
          e.stopPropagation();
          onSelect(val);
          return;
        }
      }
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        onDismiss();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, options, onSelect, onDismiss]);

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onDismiss()}>
      <DialogContent size="sm">
        <DialogHeader
          icon={<Target />}
          title={t('dartsAtDoublePrompt')}
          description={
            playerNickname
              ? `${playerNickname} • ${t('scoreRemaining', { score: scoreBefore })}`
              : t('scoreRemaining', { score: scoreBefore })
          }
          onClose={onDismiss}
        />

        <DialogBody className="space-y-4 py-2">
          <div
            className={cn(
              'grid gap-2.5 w-full',
              options.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
            )}
          >
            {options.map((numDarts) => (
              <Button
                key={numDarts}
                type="button"
                variant="outline"
                onClick={() => onSelect(numDarts)}
                aria-label={t('dartsCount', { count: numDarts })}
                className={cn(
                  'aspect-square h-auto p-0 flex flex-col items-center justify-center rounded-2xl font-mono font-black transition-all shadow-xs cursor-pointer',
                  'border-border/60 bg-muted/20 text-foreground hover:bg-muted/35 hover:border-primary hover:text-primary active:scale-[0.96]'
                )}
              >
                <span className="text-2xl sm:text-3xl leading-none">{numDarts}</span>
                <span className="text-[10px] uppercase font-sans font-bold text-muted-foreground tracking-wider mt-1">
                  {t('dartsCount', { count: numDarts })}
                </span>
              </Button>
            ))}
          </div>
        </DialogBody>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDismiss}
          >
            {tCommon('cancel')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

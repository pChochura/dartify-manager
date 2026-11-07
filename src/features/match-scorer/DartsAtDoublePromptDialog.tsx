'use client';

import React, { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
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
      <DialogContent
        disableBackDismiss
        className="max-w-xs sm:max-w-sm density-distance p-5 sm:p-6 text-center shadow-2xl flex flex-col items-center"
      >
        <DialogHeader className="p-0 border-b-0 space-y-1 text-center items-center">
          <DialogTitle className="text-base sm:text-lg font-black tracking-tight text-foreground text-center">
            {t('dartsAtDoublePrompt')}
          </DialogTitle>
          <p className="text-xs font-semibold text-muted-foreground text-center">
            {playerNickname ? `${playerNickname} • ` : ''}
            <span className="font-mono font-bold text-foreground">
              {t('scoreRemaining', { score: scoreBefore })}
            </span>
          </p>
        </DialogHeader>

        <div
          className={cn(
            'grid gap-2.5 my-4 w-full',
            options.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
          )}
        >
          {options.map((numDarts) => (
            <Button
              key={numDarts}
              type="button"
              variant="outline"
              size="lg"
              onClick={() => onSelect(numDarts)}
              className="h-14 sm:h-16 rounded-xl font-mono font-black text-xl flex flex-col items-center justify-center gap-0 border-border/60 bg-muted/20 text-foreground hover:bg-card hover:border-primary hover:text-primary transition-all cursor-pointer shadow-xs active:scale-95"
            >
              <span>{numDarts}</span>
              <span className="text-[9px] font-sans font-bold uppercase tracking-wider text-muted-foreground">
                {t('dartsCount', { count: numDarts })}
              </span>
            </Button>
          ))}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDismiss}
          className="h-8 px-3 rounded-lg text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          {t('skip')}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

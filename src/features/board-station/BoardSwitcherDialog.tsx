'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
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
import { switchBoardStationAction } from '@/app/scorer/actions';
import { getStationDeviceToken, getStationDeviceName } from '@/lib/browser/station-storage';
import { Target, Loader2 } from '@/components/icons';
import type { BoardRow } from '@/types/rows';

interface BoardSwitcherDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentBoardNumber: number;
  tournamentId: string;
  tournamentBoards?: BoardRow[];
  totalBoardsCount?: number;
  authToken?: string;
}

export function BoardSwitcherDialog({
  open,
  onOpenChange,
  currentBoardNumber,
  tournamentId,
  tournamentBoards,
  totalBoardsCount = 8,
  authToken,
}: BoardSwitcherDialogProps) {
  const t = useTranslations('Tournament.boardPanel');
  const tCommon = useTranslations('Common');
  const router = useRouter();
  const [selectedBoard, setSelectedBoard] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const boardNumbers = React.useMemo(() => {
    if (tournamentBoards && tournamentBoards.length > 0) {
      return tournamentBoards
        .map((b) => b.board_number)
        .slice()
        .sort((a, b) => a - b);
    }
    const count = Math.max(1, totalBoardsCount);
    return Array.from({ length: count }, (_, i) => i + 1);
  }, [tournamentBoards, totalBoardsCount]);

  const handleSwitch = (boardNum: number) => {
    if (boardNum === currentBoardNumber || isPending) return;

    setSelectedBoard(boardNum);
    setError(null);

    startTransition(async () => {
      const deviceToken = getStationDeviceToken();
      const res = await switchBoardStationAction({
        tournamentId,
        targetBoardNumber: boardNum,
        deviceToken,
        deviceName: getStationDeviceName(),
        authToken,
      });

      if (!res.success || !res.targetBoardId) {
        setError(res.error || 'Failed to switch board.');
        setSelectedBoard(null);
        return;
      }

      onOpenChange(false);

      if (typeof window !== 'undefined') {
        if (window.location.pathname.startsWith('/scorer')) {
          const url = new URL(window.location.href);
          url.searchParams.set('board', String(boardNum));
          window.location.assign(url.toString());
          return;
        }

        const authQuery = authToken ? `?key=${encodeURIComponent(authToken)}` : '';
        window.location.assign(`/board/${res.targetBoardId}${authQuery}`);
      } else {
        router.push(`/board/${res.targetBoardId}`);
        router.refresh();
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Target className="size-5 text-primary shrink-0" />
            <DialogTitle>{t('selectBoardTitle')}</DialogTitle>
          </div>
          <DialogDescription>{t('selectBoardDesc')}</DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-4 py-2">
          {error && (
            <div className="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-lg p-2.5">
              {error}
            </div>
          )}

          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
            {boardNumbers.map((num) => {
              const isCurrent = num === currentBoardNumber;
              const isSelected = num === selectedBoard;

              return (
                <button
                  key={num}
                  type="button"
                  disabled={isPending || isCurrent}
                  onClick={() => handleSwitch(num)}
                  aria-label={`Board ${num}`}
                  className={cn(
                    'aspect-square flex items-center justify-center rounded-2xl font-mono font-black text-xl sm:text-2xl transition-all shadow-xs',
                    isCurrent
                      ? 'bg-primary text-primary-foreground border-2 border-primary ring-2 ring-primary/40 ring-offset-2 ring-offset-background cursor-default'
                      : isSelected && isPending
                      ? 'bg-primary/70 text-primary-foreground border border-primary'
                      : 'bg-muted/20 text-muted-foreground border border-border/60 hover:bg-muted/40 hover:text-foreground hover:border-border/80 active:scale-[0.96] cursor-pointer'
                  )}
                >
                  {isSelected && isPending ? (
                    <Loader2 className="size-6 animate-spin text-primary-foreground" />
                  ) : (
                    <span>{num}</span>
                  )}
                </button>
              );
            })}
          </div>
        </DialogBody>

        <DialogFooter>
          <Button
            variant="outline"
            className="w-full sm:w-auto rounded-xl"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            {tCommon('cancel')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

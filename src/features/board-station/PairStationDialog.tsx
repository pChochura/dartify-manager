'use client';

import React, { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AlertCircle,
  Check,
  Loader2,
  Radio,
  Smartphone,
} from '@/components/icons';
import { cleanStationPairingCode, isStationPairingCodeValid } from '@/domain/board/station';
import { pairStationAction } from '@/app/scorer/actions';
import type { BoardRow } from '@/types/rows';

interface PairStationDialogProps {
  tournamentId: string;
  tournamentName?: string;
  boardNumber?: number;
  boards?: BoardRow[];
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (boardNumber: number) => void;
}

const EMPTY_BOARDS: BoardRow[] = [];

export function PairStationDialog({
  tournamentId,
  boardNumber: initialBoardNumber,
  boards = EMPTY_BOARDS,
  isOpen,
  onClose,
  onSuccess,
}: PairStationDialogProps) {
  const t = useTranslations('Tournament.boardMonitor');
  const [selectedBoard, setSelectedBoard] = useState<number>(
    initialBoardNumber ?? boards[0]?.board_number ?? 1
  );
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  const prevOpenRef = React.useRef(false);
  const prevBoardNumberRef = React.useRef(initialBoardNumber);

  // Reset when dialog transitions from closed to open
  React.useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = isOpen;

    // Transition from closed to open: reset form state
    if (!wasOpen && isOpen) {
      if (initialBoardNumber) {
        setSelectedBoard(initialBoardNumber);
      } else if (boards.length > 0) {
        setSelectedBoard((prev) => (boards.some((b) => b.board_number === prev) ? prev : boards[0].board_number));
      }
      setCode('');
      setError(null);
      setSuccess(false);
      prevBoardNumberRef.current = initialBoardNumber;
      return;
    }

    // While already open, only update selected board if initialBoardNumber prop changed
    if (isOpen && initialBoardNumber && initialBoardNumber !== prevBoardNumberRef.current) {
      setSelectedBoard(initialBoardNumber);
      prevBoardNumberRef.current = initialBoardNumber;
    }
  }, [isOpen, initialBoardNumber, boards]);

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const cleaned = cleanStationPairingCode(e.target.value);
    setCode(cleaned.slice(0, 4));
  };

  const handlePair = (e: React.FormEvent) => {
    e.preventDefault();
    const canonical = cleanStationPairingCode(code);
    if (!isStationPairingCodeValid(canonical)) {
      setError(t('pairStationCodePlaceholder'));
      return;
    }

    setError(null);
    startTransition(async () => {
      try {
        const res = await pairStationAction({
          pairingCode: canonical,
          tournamentId,
          boardNumber: selectedBoard,
        });

        if (res.success) {
          setSuccess(true);
          onSuccess?.(selectedBoard);
          setTimeout(() => {
            onClose();
          }, 1500);
        } else {
          setError(res.error || t('pairStationFailed'));
        }
      } catch (err) {
        console.error('Failed to pair station:', err);
        setError(t('pairStationConnectionError'));
      }
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="sm">
        <DialogHeader
          icon={<Radio />}
          title={t('pairStationModalTitle', { number: selectedBoard })}
          description={t('pairStationModalDesc')}
          onClose={onClose}
        />

        {success ? (
          <DialogBody className="py-12 flex flex-col items-center justify-center text-center gap-3">
            <Check className="size-8 text-primary" />
            <span className="text-sm font-bold text-foreground">
              {t('pairStationSuccess', { number: selectedBoard })}
            </span>
          </DialogBody>
        ) : (
          <form onSubmit={handlePair} className="flex flex-col flex-1 min-h-0">
            <DialogBody className="gap-4">
              {/* Board Selector Pills (if multiple boards available) */}
              {boards.length > 1 && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {t('pairStationSelectBoard')}
                  </span>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                    {boards.map((b) => {
                      const isSelected = selectedBoard === b.board_number;
                      return (
                        <Button
                          key={b.id}
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedBoard(b.board_number)}
                          className={
                            isSelected
                              ? 'bg-card text-foreground font-semibold border-border/60 font-mono text-xs'
                              : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60 font-mono text-xs font-normal'
                          }
                        >
                          #{b.board_number}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Code Input */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="station-code-input" className="text-xs font-semibold text-foreground">
                  {t('pairStationCodePlaceholder')}
                </label>
                <div className="relative">
                  <Smartphone className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="station-code-input"
                    autoFocus
                    type="text"
                    maxLength={6}
                    value={code}
                    onChange={handleCodeChange}
                    placeholder="••••"
                    className="pl-10 h-11 rounded-xl text-center font-mono text-base sm:text-lg font-bold tracking-widest uppercase bg-card/40 border-border/60 focus-visible:border-border"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 flex items-center gap-2 text-xs text-destructive">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </DialogBody>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isPending}
              >
                <span>{t('pairStationCancelBtn')}</span>
              </Button>
              <Button
                type="submit"
                variant="default"
                disabled={!isStationPairingCodeValid(code) || isPending}
              >
                {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Radio className="size-3.5" />}
                <span>{t('pairStationSubmitBtn')}</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

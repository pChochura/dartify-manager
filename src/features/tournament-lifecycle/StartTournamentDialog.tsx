'use client';

import React, { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import {
  Play,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  UserCheck,
  Clock,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';

export interface StartTournamentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  confirmedCount: number;
  unconfirmedCount: number;
  canStart: boolean;
  isStarting: boolean;
  isConfirmingAll: boolean;
  onConfirmAll: () => Promise<void>;
  onConfirmAndStart: () => Promise<void>;
  actionError: string | null;
  startsAt?: string | null;
  bracketSize: number;
  byes: number;
  r1Matches: number;
  estimatedTimeString: string;
}

export function StartTournamentDialog({
  open,
  onOpenChange,
  confirmedCount,
  unconfirmedCount,
  canStart,
  isStarting,
  isConfirmingAll,
  onConfirmAll,
  onConfirmAndStart,
  actionError,
  startsAt,
  bracketSize,
  byes,
  r1Matches,
  estimatedTimeString,
}: StartTournamentDialogProps) {
  const t = useTranslations('Tournament');
  const tCommon = useTranslations('Common');

  const startTimingWarning = useMemo(() => {
    if (!startsAt) return null;
    const scheduled = new Date(startsAt);
    if (isNaN(scheduled.getTime())) return null;
    const now = new Date();
    const diffMinutes = Math.round((scheduled.getTime() - now.getTime()) / 60000);
    const timeStr = scheduled.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (diffMinutes >= 2) {
      return {
        type: 'early' as const,
        title: t('startDialog.earlyStartTitle'),
        desc: t('startDialog.earlyStartDesc', { time: timeStr, diff: diffMinutes }),
      };
    }
    if (diffMinutes <= -10) {
      return {
        type: 'late' as const,
        title: t('startDialog.lateStartTitle'),
        desc: t('startDialog.lateStartDesc', { time: timeStr, diff: Math.abs(diffMinutes) }),
      };
    }
    return null;
  }, [startsAt, t]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader
          icon={<Play className="size-5 text-muted-foreground fill-current shrink-0 translate-x-0.5" />}
          title={t('startDialog.title')}
          onClose={() => onOpenChange(false)}
        />

        <DialogBody className="gap-4">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t('startDialog.desc')}
          </p>

          {/* Metric overview - Unified Divided Strip */}
          <div className="shrink-0 flex items-stretch divide-x divide-border/40 rounded-surface border border-border/40 bg-card/15 text-center min-w-0 w-full overflow-x-auto stylized-scrollbar">
            <div className="flex-1 py-2.5 px-3 min-w-[110px] flex flex-col items-center justify-center gap-0.5">
              <span className="font-mono font-extrabold text-base sm:text-lg text-foreground leading-tight">
                {confirmedCount}
              </span>
              <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground flex items-center gap-1 tracking-wider leading-none">
                <UserCheck className="size-3 text-primary" />
                {t('checkIn.confirmedPlayers') || 'Potwierdzeni'}
              </span>
            </div>
            <div className="flex-1 py-2.5 px-3 min-w-[110px] flex flex-col items-center justify-center gap-0.5">
              <span className="font-mono font-extrabold text-base sm:text-lg text-foreground leading-tight">
                {bracketSize}
              </span>
              <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-wider leading-none">
                {t('bracketSimulation.metrics.gridSize')}
              </span>
            </div>
            <div className="flex-1 py-2.5 px-3 min-w-[110px] flex flex-col items-center justify-center gap-0.5">
              <span className="font-mono font-extrabold text-base sm:text-lg leading-tight text-foreground">
                {byes}
              </span>
              <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-wider leading-none">
                {t('bracketSimulation.metrics.byes')}
              </span>
            </div>
            <div className="flex-1 py-2.5 px-3 min-w-[110px] flex flex-col items-center justify-center gap-0.5">
              <span className="font-mono font-extrabold text-base sm:text-lg text-foreground leading-tight">
                {r1Matches}
              </span>
              <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-wider leading-none">
                {t('bracketSimulation.metrics.r1Matches')}
              </span>
            </div>
            <div className="flex-1 py-2.5 px-3 min-w-[110px] flex flex-col items-center justify-center gap-0.5">
              <span className="font-mono font-extrabold text-base sm:text-lg text-primary leading-tight">
                {estimatedTimeString}
              </span>
              <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground flex items-center gap-1 tracking-wider leading-none">
                <Clock className="size-3 text-primary" />
                {t('bracketSimulation.metrics.time')}
              </span>
            </div>
          </div>

          {/* Start Timing Warning Banner (Early or Late Start) */}
          {startTimingWarning && (
            <div className="p-3 rounded-control border border-amber-500/30 bg-amber-500/10 text-xs flex items-start gap-2.5">
              <AlertTriangle className="size-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold text-amber-300">{startTimingWarning.title}</span>
                <span className="text-[11px] text-muted-foreground leading-relaxed">
                  {startTimingWarning.desc}
                </span>
              </div>
            </div>
          )}

          {/* Unconfirmed warning banner and 1-click confirm */}
          {unconfirmedCount > 0 && (
            <div className="p-3 rounded-control border border-amber-500/30 bg-amber-500/10 text-xs flex flex-col gap-2.5">
              <div className="flex items-start gap-2">
                <AlertTriangle className="size-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="flex flex-col gap-0.5">
                  <span className="font-semibold text-amber-300">
                    {t('startDialog.unconfirmedWarningTitle') || 'Niepotwierdzeni gracze w poczekalni'}
                  </span>
                  <span className="text-[11px] text-muted-foreground leading-relaxed">
                    {t('startDialog.unconfirmedWarningDesc', { count: unconfirmedCount, confirmed: confirmedCount }) ||
                      `${unconfirmedCount} graczy oczekuje na potwierdzenie obecności. Tylko potwierdzeni zawodnicy (${confirmedCount}) zostaną uwzględnieni w losowaniu.`}
                  </span>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isStarting || isConfirmingAll}
                onClick={onConfirmAll}
                className="w-full text-xs font-semibold h-8 border-amber-500/40 text-amber-300 hover:bg-amber-500/20 gap-1.5 cursor-pointer rounded-control"
              >
                {isConfirmingAll ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-3.5 text-emerald-400" />
                )}
                <span>
                  {t('startDialog.confirmAllBtn', { count: unconfirmedCount }) ||
                    `Potwierdź obecność wszystkich (${unconfirmedCount})`}
                </span>
              </Button>
            </div>
          )}

          {!canStart && (
            <div className="p-3 rounded-control border border-destructive/30 bg-destructive/10 text-xs text-destructive flex items-center gap-2">
              <AlertTriangle className="size-4 shrink-0" />
              <span>
                {t('startDialog.minConfirmedNotice')}
              </span>
            </div>
          )}

          {actionError && (
            <div className="p-2.5 rounded-control bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
              <AlertTriangle className="size-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}
        </DialogBody>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isStarting || isConfirmingAll}
            onClick={() => onOpenChange(false)}
          >
            {tCommon('cancel')}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isStarting || isConfirmingAll || !canStart}
            onClick={onConfirmAndStart}
            celebrateOnClick
            className="gap-2"
          >
            {isStarting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>{t('startDialog.starting')}</span>
              </>
            ) : (
              <>
                <Play className="size-4 fill-current shrink-0" />
                <span>{t('startDialog.confirmAndStart')}</span>
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { AppFrame, AppHeader } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Loader2, RotateCcw, Smartphone, X } from '@/components/icons';
import { checkStationAssignmentAction, unbindStationVenueAction } from '@/app/scorer/actions';
import { forgetStationVenue } from '@/lib/browser/station-storage';
import { cn } from '@/lib/utils';

interface VenueStationWaitingScreenProps {
  boardNumber: number;
  venueName?: string | null;
  organizerId?: string | null;
}

export function VenueStationWaitingScreen({
  boardNumber,
  venueName,
  organizerId,
}: VenueStationWaitingScreenProps) {
  const router = useRouter();
  const t = useTranslations('ScorerHub');
  const [isPending, startTransition] = useTransition();
  const [isChecking, setIsChecking] = useState(false);

  const checkAssignment = useCallback(async () => {
    try {
      const res = await checkStationAssignmentAction({ boardNumber, organizerId });
      if (res.ready) {
        router.replace(`/scorer?board=${boardNumber}`);
      }
    } catch {
      // ignore
    }
  }, [boardNumber, organizerId, router]);

  // Periodically check for new tournament / match assignment on this board silently without page reload
  useEffect(() => {
    const interval = setInterval(() => {
      void checkAssignment();
    }, 8000);
    return () => clearInterval(interval);
  }, [checkAssignment]);

  const handleManualRefresh = async () => {
    setIsChecking(true);
    await checkAssignment();
    setIsChecking(false);
  };

  const handleDisconnectVenue = () => {
    startTransition(async () => {
      forgetStationVenue();
      await unbindStationVenueAction();
      router.replace(`/scorer?board=${boardNumber}`);
    });
  };

  return (
    <AppFrame>
      <AppHeader
        context={t('stationBoardTitle', { number: boardNumber })}
        showPlayerNav={false}
      />

      <main className="flex flex-1 items-center justify-center p-6 text-center antialiased">
        <div className="w-full max-w-lg rounded-2xl border border-border/60 bg-card/40 dark:bg-card/15 backdrop-blur-[2px] p-8 sm:p-10 flex flex-col items-center gap-5">
          {/* Station Number Badge */}
          <div className="size-20 sm:size-24 rounded-2xl bg-muted/20 border border-border/40 flex flex-col items-center justify-center text-foreground">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground leading-none">
              {t('board')}
            </span>
            <span className="text-3xl sm:text-4xl font-extrabold font-mono leading-none mt-1">
              #{boardNumber}
            </span>
          </div>

          <div className="flex flex-col gap-2 max-w-sm">
            <div className="inline-flex items-center justify-center gap-2">
              <span className="size-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-semibold text-emerald-500 uppercase tracking-wider font-mono">
                {t('stationOnline')}
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {venueName ? `${venueName} • ${t('stationBoardTitle', { number: boardNumber })}` : t('stationBoardTitle', { number: boardNumber })}
            </h1>

            <p className="text-sm text-muted-foreground leading-relaxed">
              {venueName
                ? t('stationOnlineDesc', { venue: venueName })
                : t('stationWaitingDesc', { number: boardNumber })}
            </p>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <Button
              variant="outline"
              size="sm"
              disabled={isChecking}
              onClick={handleManualRefresh}
              className="h-9 px-4 rounded-xl text-xs font-semibold border-border/60 hover:bg-muted/30 gap-1.5"
            >
              <RotateCcw className={cn("size-3.5", isChecking && "animate-spin")} />
              <span>{t('refreshStatus')}</span>
            </Button>

            <Button
              asChild
              variant="ghost"
              size="sm"
              className="h-9 px-4 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/30 gap-1.5"
            >
              <Link href="/scorer">
                <Smartphone className="size-3.5" />
                <span>{t('changeBoard')}</span>
              </Link>
            </Button>

            {organizerId && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isPending}
                onClick={handleDisconnectVenue}
                className="h-9 px-3.5 rounded-xl text-xs font-semibold text-muted-foreground hover:text-destructive hover:bg-destructive/10 gap-1.5"
              >
                {isPending ? <Loader2 className="size-3 animate-spin" /> : <X className="size-3.5" />}
                <span>{t('disconnectVenue')}</span>
              </Button>
            )}
          </div>
        </div>
      </main>
    </AppFrame>
  );
}

'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowLeft, RotateCcw, Tv } from '@/components/icons';
import { Button } from '@/components/ui/button';

export default function TVScoreboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('TV');

  useEffect(() => {
    console.error('[TVScoreboardError] Caught page-level exception:', error);
    // Unattended TV displays (e.g. DashCast on Chromecast) automatically recover after 4 seconds
    const timer = setTimeout(() => {
      try {
        reset();
      } catch {
        window.location.reload();
      }
    }, 4000);
    return () => clearTimeout(timer);
  }, [error, reset]);

  return (
    <div className="fixed inset-0 min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6 text-center select-none font-sans">
      <div className="size-16 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center mb-4 text-primary shadow-xs">
        <Tv className="size-8" />
      </div>
      <h1 className="text-xl sm:text-2xl font-black mb-2 tracking-tight text-foreground">
        {t('errorTitle')}
      </h1>
      <p className="text-muted-foreground text-xs sm:text-sm max-w-sm mb-6 leading-relaxed">
        {t('errorDesc')}
      </p>
      <div className="flex items-center gap-3">
        <Button
          onClick={() => {
            try {
              reset();
            } catch {
              window.location.reload();
            }
          }}
          className="rounded-xl font-bold gap-2 h-9"
        >
          <RotateCcw className="size-4" />
          <span>{t('errorRetry')}</span>
        </Button>
        <Button asChild variant="outline" className="rounded-xl border-border/60 hover:bg-muted/30 h-9">
          <Link href="/tv" className="flex items-center gap-2">
            <ArrowLeft className="size-4" />
            <span>{t('backToTournaments')}</span>
          </Link>
        </Button>
      </div>
    </div>
  );
}

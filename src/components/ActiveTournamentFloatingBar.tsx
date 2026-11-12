'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ArrowRight, X } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { useActiveTournamentSession } from '@/hooks/useActiveTournamentSession';

export function ActiveTournamentFloatingBar() {
  const t = useTranslations('ActiveTournamentBar');
  const pathname = usePathname();
  const { activeSession, isLoaded } = useActiveTournamentSession();
  const [dismissedId, setDismissedId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return sessionStorage.getItem('dartify_dismissed_active_bar_tournament');
    } catch {
      return null;
    }
  });

  const handleDismiss = (id: string) => {
    setDismissedId(id);
    try {
      sessionStorage.setItem('dartify_dismissed_active_bar_tournament', id);
    } catch {
      // ignore
    }
  };

  if (!isLoaded || !activeSession) return null;
  if (dismissedId === activeSession.tournamentId) return null;

  // Don't render on TV, scorer, live match, or board station views to avoid keypad and oche interface interference
  if (
    pathname.startsWith('/tv') ||
    pathname.startsWith('/scorer') ||
    pathname.startsWith('/match') ||
    pathname.startsWith('/board') ||
    pathname.startsWith('/s/')
  ) {
    return null;
  }

  // Don't render if the player is already viewing their lobby / mission control
  const joinPathSlug = `/join/${activeSession.tournamentSlug}`;
  const joinPathId = `/join/${activeSession.tournamentId}`;
  if (pathname === joinPathSlug || pathname === joinPathId) {
    return null;
  }

  const isOngoing = activeSession.status === 'in_progress';
  const statusLabel = isOngoing ? t('inProgress') : t('lobbyOpen');
  const targetUrl = `/join/${activeSession.tournamentSlug || activeSession.tournamentId}`;

  return (
    <aside
      aria-label={t('inProgress')}
      className="fixed bottom-4 sm:bottom-6 z-40 inset-x-0 mx-auto max-w-md px-4 pb-safe pointer-events-none transition-all duration-300"
    >
      <div className="pointer-events-auto flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-2xl border border-border/80 bg-card/95 backdrop-blur-md shadow-xl text-foreground">
        {/* Left: Status indicator & Tournament name */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="relative flex size-2.5 shrink-0" aria-hidden="true">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full size-2.5 bg-emerald-500" />
          </span>

          <div className="flex flex-col min-w-0">
            <span className="text-xs sm:text-sm font-bold text-foreground truncate">
              {activeSession.tournamentName}
            </span>
            <span className="text-[11px] text-muted-foreground font-medium truncate">
              {statusLabel}
            </span>
          </div>
        </div>

        {/* Right: Resume CTA & subtle dismiss */}
        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            asChild
            size="sm"
            className="h-9 px-3.5 rounded-xl font-bold text-xs bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 shadow-sm"
          >
            <Link href={targetUrl}>
              <span>{t('resumeBtn')}</span>
              <ArrowRight className="size-3.5 rtl:-scale-x-100" />
            </Link>
          </Button>

          <IconButton
            label={t('dismiss')}
            size="sm"
            onClick={() => handleDismiss(activeSession.tournamentId)}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </IconButton>
        </div>
      </div>
    </aside>
  );
}

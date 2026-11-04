'use client';

import React, { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { AlertCircle, Loader2, Play } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { verifyTournamentAccessAction } from '@/app/match/actions';
import { bindStationDeviceAction } from '@/app/scorer/actions';
import { rememberStationBoard, rememberStationBinding } from '@/lib/browser/station-storage';
import { rememberTournamentDevice } from '@/lib/browser/tournament-auth-storage';
import { IdleHeader } from '@/features/board-station/IdleHeader';
import type { TournamentRow } from '@/types/rows';

interface TournamentPasswordScreenProps {
  tournament: TournamentRow;
  boardNumber?: number | null;
  onAuthorized: () => void;
  onOpenBoardSwitcher?: () => void;
}

export function TournamentPasswordScreen({
  tournament,
  boardNumber,
  onAuthorized,
  onOpenBoardSwitcher,
}: TournamentPasswordScreenProps) {
  const t = useTranslations('Tournament.boardPanel');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPassword = password.trim();
    if (!cleanPassword || isPending) return;

    setError(null);
    startTransition(async () => {
      try {
        const res = await verifyTournamentAccessAction(tournament.id, cleanPassword);
        if (res.success && res.authToken) {
          rememberTournamentDevice(tournament.id, res.authToken);
          if (boardNumber != null) {
            rememberStationBoard(boardNumber);
            rememberStationBinding({
              boardNumber,
              tournamentId: tournament.id,
              venueId: tournament.organizer_id,
              isSticky: true,
            });
            await bindStationDeviceAction({
              boardNumber,
              tournamentId: tournament.id,
              authToken: res.authToken,
              venueId: tournament.organizer_id,
              isSticky: true,
            });
          }
          onAuthorized();
        } else {
          setError(res.error || t('invalidTournamentPassword'));
        }
      } catch {
        setError(t('invalidTournamentPassword'));
      }
    });
  };

  return (
    <div className="fixed inset-0 h-[100dvh] max-h-[100dvh] w-full bg-background text-foreground flex flex-col justify-between selection:bg-primary/20 select-none overflow-hidden overscroll-none font-sans z-10">
      {/* 1. Top Bar: Exactly the same as pre-match view */}
      <IdleHeader
        boardNumber={boardNumber}
        tournamentName={tournament.name}
        onOpenBoardSwitcher={onOpenBoardSwitcher}
        t={t}
      />

      {/* 2. Main Center Body: Clean, unboxed pre-match style */}
      <main className="flex-1 flex flex-col justify-center items-center px-4 sm:px-6 py-6 max-w-5xl mx-auto w-full">
        <form onSubmit={handleSubmit} className="w-full flex flex-col items-center">
          {/* Stage Context: Clean flat text matching RUNDA 1 in pre-match view */}
          <div className="mb-3 sm:mb-4">
            <span className="font-mono text-xs sm:text-sm uppercase tracking-widest text-muted-foreground font-semibold">
              {t('tournamentPasswordRequired')}
            </span>
          </div>

          {/* High-Contrast Password Field (using lighter fill bg-card) */}
          <div className="w-full max-w-sm sm:max-w-md">
            <Input
              type="text"
              autoFocus
              value={password}
              onChange={(e) => {
                setPassword(e.target.value.toUpperCase());
                if (error) setError(null);
              }}
              placeholder={t('tournamentPasswordPlaceholder')}
              className="w-full h-14 sm:h-16 px-4 rounded-xl sm:rounded-2xl bg-card border-2 border-border/80 text-foreground font-mono text-xl sm:text-2xl md:text-3xl font-black text-center tracking-widest uppercase placeholder:font-mono placeholder:font-black placeholder:tracking-widest placeholder:uppercase placeholder:text-muted-foreground/30 placeholder:text-center placeholder:text-xl sm:placeholder:text-2xl md:placeholder:text-3xl shadow-xs focus-visible:border-primary-solid"
              disabled={isPending}
            />
          </div>

          {error && (
            <div className="mt-3 w-full max-w-sm sm:max-w-md p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 text-center">
              <AlertCircle className="size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Action Button: Matches pre-match view action button */}
          <div className="mt-5 sm:mt-6 w-full max-w-sm sm:max-w-md flex flex-col items-center justify-center gap-2">
            <Button
              type="submit"
              disabled={!password.trim() || isPending}
              className="w-full h-12 sm:h-13 rounded-xl sm:rounded-2xl font-black text-sm uppercase tracking-wider gap-2 shadow-none transition-all bg-primary-solid hover:bg-primary-solid/90 text-primary-foreground cursor-pointer enabled:active:scale-95 disabled:opacity-40"
            >
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('verifying')}</span>
                </>
              ) : (
                <>
                  <Play className="size-4 fill-current" />
                  <span>{t('authorizeDevice')}</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}

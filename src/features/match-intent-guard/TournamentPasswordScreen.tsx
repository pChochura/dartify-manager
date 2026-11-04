'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { DartifyLogo } from '@/components/DartifyLogo';
import { AlertCircle, KeyRound, Loader2, Lock } from '@/components/icons';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { verifyTournamentAccessAction } from '@/app/match/actions';
import { bindStationDeviceAction } from '@/app/scorer/actions';
import { rememberStationBoard, rememberStationBinding } from '@/lib/browser/station-storage';
import { rememberTournamentDevice } from '@/lib/browser/tournament-auth-storage';
import type { TournamentRow } from '@/types/rows';

interface TournamentPasswordScreenProps {
  tournament: TournamentRow;
  boardNumber?: number | null;
  onAuthorized: () => void;
}

export function TournamentPasswordScreen({
  tournament,
  boardNumber,
  onAuthorized,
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
    <div className="fixed inset-0 h-[100dvh] max-h-[100dvh] w-full bg-background text-foreground flex flex-col justify-between selection:bg-primary/20 select-none font-sans z-10 overflow-y-auto sm:overflow-hidden pb-safe overscroll-none">
      {/* Top Header */}
      <header className="w-full border-b border-border/40 bg-background/80 backdrop-blur-md pt-safe shrink-0">
        <div className="w-full max-w-xl mx-auto h-12 sm:h-16 flex items-center justify-between px-4 sm:px-6">
          <Link href="/scorer" className="flex items-center gap-2.5 hover:opacity-85 transition-opacity">
            <DartifyLogo size={28} />
            <span className="font-extrabold tracking-tight text-base sm:text-lg text-foreground">
              Dartify
            </span>
          </Link>

          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      {/* Main Center Area */}
      <main className="w-full flex-1 min-h-0 flex flex-col items-center justify-center px-4 py-3 sm:py-8 my-auto shrink-0">
        <div className="w-full max-w-md mx-auto flex flex-col items-center gap-3 sm:gap-6">
          {/* Visual Header */}
          <div className="flex flex-col items-center gap-2 sm:gap-3 text-center">
            <div className="size-12 sm:size-20 rounded-xl sm:rounded-2xl bg-muted/40 border border-border/60 flex items-center justify-center text-primary shadow-xs">
              <Lock className="size-6 sm:size-10" />
            </div>

            <Badge
              variant="outline"
              className="font-mono text-xs sm:text-sm font-bold px-3 py-0.5 sm:px-3.5 sm:py-1 bg-primary/10 border-primary/30 text-primary gap-1.5 rounded-full"
            >
              <span>
                {boardNumber != null ? t('boardTitle', { number: boardNumber }) : tournament.name}
              </span>
            </Badge>

            <div className="flex flex-col gap-1 sm:gap-2">
              <h1 className="text-xl sm:text-4xl font-black tracking-tight text-foreground text-center">
                {t('tournamentPasswordRequired')}
              </h1>
              <p className="text-xs sm:text-base text-muted-foreground text-center max-w-xs sm:max-w-md leading-relaxed">
                {t('tournamentPasswordSubtitle')}
              </p>
            </div>
          </div>

          {/* Large Simple Password Form */}
          <form onSubmit={handleSubmit} className="w-full flex flex-col gap-3 sm:gap-5">
            <div className="relative w-full">
              <Input
                type="text"
                autoFocus
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value.toUpperCase());
                  if (error) setError(null);
                }}
                placeholder={t('tournamentPasswordPlaceholder')}
                className="h-12 sm:h-16 px-4 rounded-xl sm:rounded-2xl bg-muted/20 border-2 border-border/60 focus:border-primary-solid font-mono text-lg sm:text-2xl text-center tracking-widest uppercase placeholder:normal-case placeholder:text-muted-foreground/50 placeholder:text-xs sm:placeholder:text-base placeholder:tracking-normal"
                disabled={isPending}
              />
            </div>

            {error && (
              <div className="p-3 sm:p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 text-center">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              disabled={!password.trim() || isPending}
              className="h-11 sm:h-14 rounded-xl sm:rounded-2xl text-sm sm:text-lg font-bold bg-primary-solid hover:bg-primary-solid/90 text-primary-foreground gap-2 enabled:active:scale-[0.98] shadow-sm"
            >
              {isPending ? (
                <>
                  <Loader2 className="size-4 sm:size-5 animate-spin" />
                  <span>{t('verifying')}</span>
                </>
              ) : (
                <>
                  <KeyRound className="size-4 sm:size-5" />
                  <span>{t('authorizeDevice')}</span>
                </>
              )}
            </Button>
          </form>
        </div>
      </main>

      {/* Footer info */}
      <footer className="w-full max-w-md mx-auto text-center px-4 py-4 shrink-0">
        <p className="text-xs text-muted-foreground font-mono">
          {tournament.name} • {t('refereeStation')}
        </p>
      </footer>
    </div>
  );
}

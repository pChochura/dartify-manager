'use client';

import React, { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { DartifyLogo } from '@/components/DartifyLogo';
import { AlertCircle, KeyRound, Loader2, Lock } from '@/components/icons';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { verifyTournamentAccessAction } from '@/app/match/actions';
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
    if (!password.trim() || isPending) return;

    setError(null);
    startTransition(async () => {
      try {
        const res = await verifyTournamentAccessAction(tournament.id, password.trim());
        if (res.success) {
          rememberTournamentDevice(tournament.id, res.authToken);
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
    <div className="min-h-[100dvh] bg-transparent text-foreground flex flex-col justify-between selection:bg-primary/20 select-none font-sans relative z-10 overflow-y-auto pb-safe">
      {/* Top Header */}
      <header className="w-full border-b border-border/40 bg-background/80 backdrop-blur-md pt-safe shrink-0">
        <div className="w-full max-w-[480px] mx-auto h-14 sm:h-16 flex items-center justify-between px-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <DartifyLogo size={28} />
            <span className="font-extrabold tracking-tight text-base sm:text-lg text-foreground">
              Dartify
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      {/* Center Glass Card */}
      <main className="w-full flex-1 flex flex-col items-center justify-center p-3.5 sm:p-6 my-auto shrink-0">
        <div className="w-full max-w-[480px] mx-auto rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] p-4 sm:p-7 flex flex-col items-center gap-5 sm:gap-6 shadow-sm">
          <div className="flex flex-col items-center gap-2 text-center">
            <Badge
              variant="outline"
              className="font-mono text-xs font-bold px-3 py-1 bg-primary/10 border-primary/30 text-primary gap-1.5"
            >
              <Lock className="size-3.5" />
              <span>
                {boardNumber != null ? t('boardTitle', { number: boardNumber }) : tournament.name}
              </span>
            </Badge>

            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-1 text-foreground">
              {t('tournamentPasswordRequired')}
            </h1>
            <p className="text-xs text-muted-foreground leading-relaxed max-w-sm">
              {t('tournamentPasswordSubtitle')}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="w-full flex flex-col gap-4">
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                type="text"
                autoFocus
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value.toUpperCase());
                  if (error) setError(null);
                }}
                placeholder={t('tournamentPasswordPlaceholder')}
                className="h-11 pl-10 rounded-xl bg-card/40 border-border/60 font-mono text-sm tracking-wider uppercase"
                disabled={isPending}
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              disabled={!password.trim() || isPending}
              className="h-11 rounded-xl font-bold bg-primary hover:bg-primary/90 text-primary-foreground gap-2 shadow-xs enabled:active:scale-[0.97]"
            >
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('verifying')}</span>
                </>
              ) : (
                <span>{t('authorizeDevice')}</span>
              )}
            </Button>
          </form>
        </div>
      </main>

      {/* Footer info */}
      <footer className="w-full max-w-[480px] mx-auto text-center px-4 py-3">
        <p className="text-[11px] text-muted-foreground font-mono">
          {tournament.name} • {t('refereeStation')}
        </p>
      </footer>
    </div>
  );
}

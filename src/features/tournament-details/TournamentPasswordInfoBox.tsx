'use client';

import React, { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import {
  KeyRound,
  Copy,
  Check,
  Eye,
  EyeOff,
  RotateCcw,
  Loader2,
  AlertTriangle,
  X,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { updateTournamentPasswordAction } from '@/app/dashboard/tournaments/actions';
import {
  createTournamentAuthToken,
  generateTournamentPassword,
  isValidTournamentPassword,
} from '@/domain/tournament/password';
import { rememberTournamentDevice } from '@/lib/browser/tournament-auth-storage';
import { cn } from '@/lib/utils';

interface TournamentPasswordInfoBoxProps {
  tournamentId: string;
  initialPassword?: string | null;
  className?: string;
}

export function TournamentPasswordInfoBox({
  tournamentId,
  initialPassword = '',
  className,
}: TournamentPasswordInfoBoxProps) {
  const t = useTranslations('Tournament.passwordBox');
  const tCommon = useTranslations('Common');

  const [password, setPassword] = useState<string>(initialPassword || '');
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [dialogInput, setDialogInput] = useState('');
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleCopy = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleOpenDialog = () => {
    setDialogInput(password || generateTournamentPassword());
    setDialogError(null);
    setIsDialogOpen(true);
  };

  const handleGenerateRandom = () => {
    setDialogInput(generateTournamentPassword());
    setDialogError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const candidate = dialogInput.trim().toUpperCase();

    if (!isValidTournamentPassword(candidate)) {
      setDialogError(t('invalidLengthError', { fallback: 'Password must be at least 2 characters.' }));
      return;
    }

    setDialogError(null);
    startTransition(async () => {
      try {
        const res = await updateTournamentPasswordAction(tournamentId, candidate);
        if (res.success && res.newPassword) {
          setPassword(res.newPassword);
          const expectedToken = createTournamentAuthToken(tournamentId, res.newPassword);
          rememberTournamentDevice(tournamentId, expectedToken);
          setIsDialogOpen(false);
          setSuccessBanner(t('updateSuccess'));
          setTimeout(() => setSuccessBanner(null), 4000);
        } else {
          setDialogError(res.error || t('updateError'));
        }
      } catch {
        setDialogError(t('updateError'));
      }
    });
  };

  return (
    <>
      <div
        className={cn(
          'rounded-2xl border border-border/40 bg-card/20 backdrop-blur-[2px] p-4 sm:p-5 shadow-xs flex flex-col gap-3.5',
          className
        )}
      >
        {/* Header Strip */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
              <KeyRound className="size-4 text-amber-500" />
            </div>
            <div className="flex flex-col min-w-0">
              <h3 className="font-bold text-sm sm:text-base text-foreground tracking-tight truncate">
                {t('title')}
              </h3>
              <p className="text-xs text-muted-foreground truncate leading-relaxed">
                {t('subtitle')}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleOpenDialog}
            className="h-8 px-2.5 text-xs font-semibold rounded-xl border-border/50 text-foreground hover:bg-card/40 gap-1.5 shrink-0 cursor-pointer"
          >
            <KeyRound className="size-3 text-muted-foreground" />
            <span>{t('changeBtn')}</span>
          </Button>
        </div>

        {/* Password Display Box */}
        <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border border-border/40 bg-card/30">
          <div className="flex items-center gap-2 min-w-0 font-mono">
            <span className="font-black text-base sm:text-lg tracking-wider text-foreground select-all truncate">
              {password ? (revealed ? password : '••••••••') : '----'}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {password && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
                onClick={() => setRevealed(!revealed)}
                aria-label={revealed ? 'Hide' : 'Reveal'}
              >
                {revealed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!password}
              onClick={handleCopy}
              className="h-8 px-2.5 text-xs font-semibold rounded-lg text-muted-foreground hover:text-foreground gap-1.5 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="size-3.5 text-emerald-400" />
                  <span className="text-emerald-400 font-sans">{t('passwordCopied')}</span>
                </>
              ) : (
                <>
                  <Copy className="size-3.5" />
                  <span className="font-sans">{t('copyPassword')}</span>
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Temporary Success Toast / Notice */}
        {successBanner && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium motion-safe:animate-in motion-safe:fade-in-50">
            <Check className="size-3.5 shrink-0" />
            <span>{successBanner}</span>
          </div>
        )}
      </div>

      {/* Change Password Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => !open && !isPending && setIsDialogOpen(false)}>
        <DialogContent
          showCloseButton={false}
          className="max-w-md w-full rounded-2xl sm:rounded-3xl border border-border/50 bg-card/60 backdrop-blur-xl shadow-2xl p-0 overflow-hidden flex flex-col min-h-0"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-border/40 bg-muted/5 flex items-center justify-between shrink-0">
            <DialogHeader className="flex flex-col text-left space-y-1">
              <DialogTitle className="font-extrabold text-base sm:text-lg text-foreground tracking-tight flex items-center gap-2">
                <KeyRound className="size-4 text-amber-500" />
                <span>{t('changeDialogTitle')}</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
                {t('changeDialogDesc')}
              </DialogDescription>
            </DialogHeader>

            <Button
              variant="ghost"
              size="sm"
              disabled={isPending}
              onClick={() => setIsDialogOpen(false)}
              aria-label={tCommon('close')}
              className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground shrink-0"
            >
              <X className="size-4" />
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
            {/* Warning Callout Box */}
            <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/[0.08] flex items-start gap-2.5 text-xs text-amber-400">
              <AlertTriangle className="size-4 shrink-0 mt-0.5" />
              <span className="leading-snug">
                {t('revokeWarning')}
              </span>
            </div>

            {/* Input & Random Generator */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tournament-new-password" className="text-xs font-semibold text-foreground">
                {t('newPasswordLabel')}
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Input
                    id="tournament-new-password"
                    type="text"
                    autoFocus
                    disabled={isPending}
                    value={dialogInput}
                    onChange={(e) => {
                      setDialogInput(e.target.value.toUpperCase());
                      if (dialogError) setDialogError(null);
                    }}
                    placeholder="DART-XXXX"
                    className="font-mono font-bold tracking-wider uppercase h-10 rounded-xl text-sm"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={handleGenerateRandom}
                  className="h-10 px-3 rounded-xl border-border/50 text-xs font-semibold gap-1.5 shrink-0"
                  title={t('generateRandom')}
                >
                  <RotateCcw className="size-3.5 text-muted-foreground" />
                  <span className="hidden sm:inline">{t('generateRandom')}</span>
                </Button>
              </div>
            </div>

            {dialogError && (
              <p className="text-xs font-semibold text-destructive">{dialogError}</p>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border/40">
              <Button
                type="button"
                variant="ghost"
                disabled={isPending}
                onClick={() => setIsDialogOpen(false)}
                className="h-9 px-4 rounded-xl text-xs font-semibold"
              >
                {t('cancelBtn')}
              </Button>

              <Button
                type="submit"
                disabled={isPending || !dialogInput.trim()}
                className="h-9 px-4 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs gap-1.5"
              >
                {isPending ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>{tCommon('saving')}</span>
                  </>
                ) : (
                  <span>{t('saveBtn')}</span>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

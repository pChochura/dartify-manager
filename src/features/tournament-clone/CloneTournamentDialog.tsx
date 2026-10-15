'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Copy, Loader2, X } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { cloneTournamentAction } from '@/app/dashboard/tournaments/actions';

interface CloneTournamentDialogProps {
  tournamentId: string;
  tournamentName: string;
  trigger?: React.ReactNode;
}

export function CloneTournamentDialog({
  tournamentId,
  tournamentName,
  trigger,
}: CloneTournamentDialogProps) {
  const router = useRouter();
  const t = useTranslations('Tournament');
  const tCommon = useTranslations('Common');

  const [open, setOpen] = useState(false);
  const copySuffix = t('cloneDialog.copySuffix');
  const [name, setName] = useState(`${tournamentName} ${copySuffix}`);
  const [isCloning, setIsCloning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpen = (nextOpen: boolean) => {
    if (nextOpen) {
      setName(`${tournamentName} ${copySuffix}`);
      setError(null);
    }
    setOpen(nextOpen);
  };

  const handleClone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsCloning(true);
    setError(null);

    try {
      const res = await cloneTournamentAction(tournamentId, name.trim());
      if (res?.error) {
        setError(res.error);
        setIsCloning(false);
      } else if (res?.tournamentId) {
        setOpen(false);
        router.push(`/dashboard/tournaments/${res.tournamentId}`);
      } else {
        setError('Failed to clone tournament. Please try again.');
        setIsCloning(false);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to clone tournament. Please try again.');
      setIsCloning(false);
    }
  };

  return (
    <>
      {trigger ? (
        <span
          onClick={(e) => {
            e.stopPropagation();
            handleOpen(true);
          }}
          className="inline-flex cursor-pointer"
        >
          {trigger}
        </span>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => handleOpen(true)}
          className="rounded-xl gap-1.5 text-xs font-semibold border-border/70 hover:bg-muted/40"
          title={t('cloneBtn')}
        >
          <Copy className="size-3.5 text-muted-foreground" />
          <span>{t('cloneBtn')}</span>
        </Button>
      )}

      <Dialog open={open} onOpenChange={handleOpen}>
        <DialogContent
          showCloseButton={false}
          className="max-w-md w-full rounded-2xl sm:rounded-3xl border border-border/50 bg-card/40 backdrop-blur-xl shadow-2xl p-0 overflow-hidden flex flex-col min-h-0"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-border/40 bg-muted/5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 min-w-0 pr-2">
              <Copy className="size-5 text-muted-foreground shrink-0" />
              <DialogTitle className="font-extrabold text-base sm:text-lg text-foreground tracking-tight truncate">
                {t('cloneDialog.title')}
              </DialogTitle>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
              aria-label={tCommon('cancel')}
              className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground shrink-0"
            >
              <X className="size-5" />
            </Button>
          </div>

          <form onSubmit={handleClone} className="flex flex-col min-h-0">
            <div className="p-5 flex flex-col gap-4 overflow-y-auto">
              <DialogDescription className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
                {t('cloneDialog.desc')}
              </DialogDescription>

            {error && (
              <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                {error}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`clone-name-${tournamentId}`} className="text-xs font-semibold text-foreground">
                {t('cloneDialog.nameLabel')} <span className="text-destructive">*</span>
              </Label>
              <Input
                id={`clone-name-${tournamentId}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={60}
                disabled={isCloning}
                className="h-10 sm:h-11 rounded-xl bg-background/60 text-sm"
                autoFocus
              />
            </div>
          </div>

          <div className="p-4 sm:px-5 sm:py-3.5 border-t border-border/40 bg-muted/5 flex items-center justify-end gap-2.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isCloning}
              onClick={() => setOpen(false)}
              className="h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold"
            >
              {tCommon('cancel')}
            </Button>

            <Button
              type="submit"
              size="sm"
              disabled={isCloning || !name.trim()}
              className="h-10 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {isCloning ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>{t('cloneDialog.submitting')}</span>
                </>
              ) : (
                <>
                  <Copy className="size-3.5" />
                  <span>{t('cloneDialog.submit')}</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  </>
  );
}

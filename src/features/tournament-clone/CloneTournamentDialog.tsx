'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Copy, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) {
        return; // Redirecting to cloned tournament page
      }
      setError('Failed to clone tournament. Please try again.');
      setIsCloning(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl gap-1.5 text-xs font-semibold border-border/70 hover:bg-muted/40"
            title={t('cloneBtn')}
          >
            <Copy className="size-3.5 text-muted-foreground" />
            <span>{t('cloneBtn')}</span>
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-w-md w-full min-w-0 overflow-x-hidden">
        <DialogHeader className="min-w-0">
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground min-w-0">
            <Sparkles className="w-5 h-5 text-primary shrink-0" />
            <span className="truncate">{t('cloneDialog.title')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed mt-1 text-muted-foreground">
            {t('cloneDialog.desc')}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleClone} className="flex flex-col gap-4 py-2">
          {error && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-2">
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
              className="h-11 rounded-xl bg-background/60 text-base sm:text-sm"
              autoFocus
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0 mt-3 pt-2 border-t border-border/40 flex-col sm:flex-row">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isCloning}
              onClick={() => setOpen(false)}
              className="rounded-xl text-xs"
            >
              {tCommon('cancel')}
            </Button>

            <Button
              type="submit"
              size="sm"
              disabled={isCloning || !name.trim()}
              className="rounded-xl text-xs gap-1.5 font-bold shadow-xs"
            >
              {isCloning ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{t('cloneDialog.submitting')}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{t('cloneDialog.submit')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

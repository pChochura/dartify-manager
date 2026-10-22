'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Copy, Loader2 } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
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
          className="max-w-md"
          onPointerDownOutside={(e) => {
            e.preventDefault();
            setOpen(false);
          }}
          onInteractOutside={(e) => {
            e.preventDefault();
            setOpen(false);
          }}
        >
          <DialogHeader onClose={() => setOpen(false)}>
            <DialogTitle className="flex items-center gap-2.5">
              <Copy className="size-5 text-muted-foreground shrink-0" />
              <span>{t('cloneDialog.title')}</span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleClone} className="flex flex-col flex-1 min-h-0">
            <DialogBody className="gap-4">
              <DialogDescription>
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
                  className="h-10 rounded-xl bg-background/60 text-sm"
                  autoFocus
                />
              </div>
            </DialogBody>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isCloning}
                onClick={() => setOpen(false)}
                className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
              >
                {tCommon('cancel')}
              </Button>

              <Button
                type="submit"
                size="sm"
                disabled={isCloning || !name.trim()}
                className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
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
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
  </>
  );
}

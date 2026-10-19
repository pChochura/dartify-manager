'use client';

import { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeftRight, Loader2, AlertCircle, User } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';

export interface SubstitutePlayerTarget {
  id: string;
  nickname: string;
  seed_number?: number | null;
}

export interface SubstitutePlayerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  player: SubstitutePlayerTarget | null;
  onSubstitute: (oldPlayerId: string, newNickname: string) => Promise<boolean>;
  isSubstituting?: boolean;
  error?: string | null;
}

export function SubstitutePlayerDialog({
  open,
  onOpenChange,
  player,
  onSubstitute,
  isSubstituting = false,
  error: externalError = null,
}: SubstitutePlayerDialogProps) {
  const t = useTranslations('Tournament');
  const [newNickname, setNewNickname] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setNewNickname('');
      setLocalError(null);
    }
  }, [open, player?.id]);

  if (!player) return null;

  const trimmed = newNickname.trim();
  const effectiveError = localError || externalError;
  const isTooShort = trimmed.length > 0 && trimmed.length < 2;
  const isSameName = trimmed.toLowerCase() === player.nickname.toLowerCase();
  const isSubmittingDisabled = isSubstituting || trimmed.length < 2 || trimmed.length > 32 || isSameName;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSubmittingDisabled) return;

    setLocalError(null);
    const success = await onSubstitute(player.id, trimmed);
    if (success) {
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-[calc(100vw-2rem)] sm:max-w-md overflow-hidden">
        <DialogHeader onClose={() => onOpenChange(false)}>
          <DialogTitle className="flex items-center gap-2.5 text-foreground">
            <ArrowLeftRight className="size-5 text-primary shrink-0" />
            <span>{t('roster.substituteTitle')}</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col min-w-0">
          <DialogBody className="gap-4">
            {/* Current participant card */}
            <div className="p-3.5 rounded-2xl border border-border/60 bg-muted/20 flex items-center justify-between gap-3 min-w-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold shrink-0">
                  <User className="size-4.5" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t('roster.currentParticipant')}
                  </span>
                  <span className="font-bold text-sm text-foreground truncate">
                    {player.nickname}
                  </span>
                </div>
              </div>
              {player.seed_number && (
                <Badge variant="outline" className="font-mono text-xs font-semibold px-2 py-0.5 rounded-lg border-border/60 shrink-0">
                  #{player.seed_number}
                </Badge>
              )}
            </div>

            {/* Explanation */}
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t('roster.substituteModalDesc', { name: player.nickname })}
            </p>

            {/* Input field */}
            <div className="flex flex-col gap-1.5 min-w-0">
              <label htmlFor="substitute-nickname-input" className="text-xs font-bold text-foreground">
                {t('roster.substituteNicknameLabel')}
              </label>
              <Input
                id="substitute-nickname-input"
                value={newNickname}
                onChange={(e) => {
                  setNewNickname(e.target.value);
                  setLocalError(null);
                }}
                placeholder={t('roster.newNicknamePlaceholder')}
                className="h-10 rounded-xl text-sm bg-background/60"
                autoFocus
                maxLength={32}
                disabled={isSubstituting}
              />
              <div className="flex items-center justify-between text-[11px] text-muted-foreground px-1">
                <span>{t('roster.substituteEligibilityNote')}</span>
                <span className="font-mono">{trimmed.length}/32</span>
              </div>
            </div>

            {isSameName && (
              <p className="text-[11px] text-destructive">
                New player nickname must differ from current player.
              </p>
            )}

            {isTooShort && (
              <p className="text-[11px] text-destructive">
                Nickname must be at least 2 characters.
              </p>
            )}

            {/* Error banner */}
            {effectiveError && (
              <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span className="break-words min-w-0 flex-1">{effectiveError}</span>
              </div>
            )}
          </DialogBody>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubstituting}
              onClick={() => onOpenChange(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {t('playersManagement.cancel') || 'Cancel'}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmittingDisabled}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-2 shadow-xs enabled:active:scale-[0.96]"
            >
              {isSubstituting ? (
                <>
                  <Loader2 className="size-4 animate-spin shrink-0" />
                  <span>{t('roster.substituting')}</span>
                </>
              ) : (
                <>
                  <ArrowLeftRight className="size-4 shrink-0" />
                  <span>{t('roster.confirmSubstituteBtn')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

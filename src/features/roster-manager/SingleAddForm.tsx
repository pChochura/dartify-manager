'use client';

import type { FormEvent } from 'react';
import { AlertCircle, Loader2, Plus } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Translator } from './model';

interface Props {
  t: Translator;
  nickname: string;
  onNicknameChange: (value: string) => void;
  isFull: boolean;
  maxPlayers: number;
  isAdding: boolean;
  error: string | null;
  onSubmit: () => void;
  bulkAddButton?: React.ReactNode;
}

/** Quick single-player add bar. */
export function SingleAddForm({
  t,
  nickname,
  onNicknameChange,
  isFull,
  maxPlayers,
  isAdding,
  error,
  onSubmit,
  bulkAddButton,
}: Props) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Input
            value={nickname}
            onChange={(e) => onNicknameChange(e.target.value)}
            placeholder={
              isFull
                ? t('playersManagement.capacityReached', { max: maxPlayers })
                : t('playersManagement.addPlayerPlaceholder')
            }
            disabled={isFull || isAdding}
            maxLength={30}
            className="rounded-xl text-xs sm:text-sm h-9 bg-background/50 border-border/50"
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="submit"
            size="sm"
            disabled={isFull || isAdding || nickname.trim().length < 2}
            className="rounded-xl text-xs font-bold h-9 px-3.5 sm:px-4 shrink-0 gap-1.5 shadow-xs enabled:active:scale-[0.96]"
          >
            {isAdding ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span className="hidden sm:inline">{t('playersManagement.adding')}</span>
              </>
            ) : (
              <>
                <Plus className="size-3.5" />
                <span>{t('playersManagement.addPlayer')}</span>
              </>
            )}
          </Button>

          {bulkAddButton}
        </div>
      </div>

      {error && (
        <div className="text-xs text-destructive flex items-center gap-1.5 pl-1">
          <AlertCircle className="size-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </form>
  );
}

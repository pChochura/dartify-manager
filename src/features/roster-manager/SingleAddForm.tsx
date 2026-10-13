'use client';

import type { FormEvent } from 'react';
import { AlertCircle, Loader2, Plus } from 'lucide-react';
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
}

/** Quick single-player add bar. */
export function SingleAddForm({ t, nickname, onNicknameChange, isFull, maxPlayers, isAdding, error, onSubmit }: Props) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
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
            className="rounded-xl text-base sm:text-sm h-10 sm:h-11 bg-background/60"
          />
        </div>

        <Button
          type="submit"
          size="sm"
          disabled={isFull || isAdding || nickname.trim().length < 2}
          className="rounded-xl text-xs sm:text-sm h-10 sm:h-11 px-4 sm:px-5 shrink-0 gap-2 shadow-xs font-semibold enabled:active:scale-[0.96]"
        >
          {isAdding ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{t('playersManagement.adding')}</span>
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" />
              <span>{t('playersManagement.addPlayer')}</span>
            </>
          )}
        </Button>
      </div>

      {error && (
        <div className="text-xs text-destructive flex items-center gap-1.5 pl-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </form>
  );
}

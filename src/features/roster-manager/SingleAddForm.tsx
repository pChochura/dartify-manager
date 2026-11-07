'use client';

import { useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Plus, User, Users } from '@/components/icons';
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
  isDoubles?: boolean;
  onSubmitPair?: (player1: string, player2: string, teamName?: string) => void;
  onSubmitSolo?: (player: string) => void;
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
  isDoubles = false,
  onSubmitPair,
  onSubmitSolo,
  bulkAddButton,
}: Props) {
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [teamName, setTeamName] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isDoubles && onSubmitPair) {
      if (p1.trim().length >= 2 && p2.trim().length >= 2) {
        onSubmitPair(p1.trim(), p2.trim(), teamName.trim() || undefined);
        setP1('');
        setP2('');
        setTeamName('');
      } else if (p1.trim().length >= 2 && !p2.trim() && onSubmitSolo) {
        onSubmitSolo(p1.trim());
        setP1('');
        setP2('');
        setTeamName('');
      }
    } else {
      onSubmit();
    }
  };

  if (isDoubles && onSubmitPair) {
    const isPairMode = p2.trim().length > 0;
    const canSubmit =
      !isFull &&
      !isAdding &&
      (isPairMode
        ? p1.trim().length >= 2 && p2.trim().length >= 2
        : p1.trim().length >= 2);

    return (
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <Input
            value={p1}
            onChange={(e) => setP1(e.target.value)}
            placeholder={t('player1NameLabel') || 'Gracz 1 (prowadzący)'}
            disabled={isFull || isAdding}
            maxLength={30}
            className="rounded-xl text-xs sm:text-sm h-9 bg-background/50 border-border/50 flex-1 min-w-0"
          />
          <Input
            value={p2}
            onChange={(e) => setP2(e.target.value)}
            placeholder={t('player2NameLabel') || 'Gracz 2 (drugi)'}
            disabled={isFull || isAdding}
            maxLength={30}
            className="rounded-xl text-xs sm:text-sm h-9 bg-background/50 border-border/50 flex-1 min-w-0"
          />
          <Input
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            placeholder={t('teamNameLabel') || 'Nazwa drużyny (opcjonalnie)'}
            disabled={isFull || isAdding}
            maxLength={30}
            className="rounded-xl text-xs sm:text-sm h-9 bg-background/50 border-border/50 sm:max-w-[200px]"
          />

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="submit"
              size="sm"
              disabled={!canSubmit}
              className="rounded-xl text-xs font-bold h-9 px-3.5 sm:px-4 shrink-0 gap-1.5 shadow-xs enabled:active:scale-[0.96] flex-1 sm:flex-initial"
            >
              {isAdding ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span className="hidden sm:inline">{t('playersManagement.adding')}</span>
                </>
              ) : isPairMode ? (
                <>
                  <Users className="size-3.5" />
                  <span>{t('addPair') || 'Dodaj parę'}</span>
                </>
              ) : (
                <>
                  <User className="size-3.5" />
                  <span>{t('addSolo') || 'Dodaj solo'}</span>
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

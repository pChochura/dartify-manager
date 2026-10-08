'use client';

import type { Dispatch, SetStateAction } from 'react';
import { Flame, Layers, Target, Users } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface TournamentConfigurationFieldsProps {
  gameMode: string;
  setGameMode: Dispatch<SetStateAction<string>>;
  bracketType: string;
  setBracketType: Dispatch<SetStateAction<string>>;
  boardsCount: number;
  setBoardsCount: Dispatch<SetStateAction<number>>;
  maxPlayers: number;
  setMaxPlayers: Dispatch<SetStateAction<number>>;
  legsToWin: number;
  setLegsToWin: Dispatch<SetStateAction<number>>;
  idPrefix: string;
  t: (key: string) => string;
}

export function TournamentConfigurationFields({
  gameMode,
  setGameMode,
  bracketType,
  setBracketType,
  boardsCount,
  setBoardsCount,
  maxPlayers,
  setMaxPlayers,
  legsToWin,
  setLegsToWin,
  idPrefix,
  t,
}: TournamentConfigurationFieldsProps) {
  const fieldClassName = "flex flex-col gap-2";
  const labelClassName = "flex items-center gap-1.5 text-sm font-semibold";
  const selectClassName = "flex min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
      <div className={fieldClassName}>
        <Label htmlFor={`${idPrefix}-game-mode`} className={labelClassName}>
          <Target className="size-4 text-primary" />
          {t('gameModeLabel')}
        </Label>
        <select
          id={`${idPrefix}-game-mode`}
          value={gameMode}
          onChange={(event) => setGameMode(event.target.value)}
          className={selectClassName}
        >
          <option value="501">{t('modes.501')}</option>
          <option value="301">{t('modes.301')}</option>
          <option value="701">{t('modes.701')}</option>
          <option value="cricket">{t('modes.cricket')}</option>
        </select>
        <span className="text-xs leading-relaxed text-muted-foreground">{t('gameModeDesc')}</span>
      </div>

      <div className={fieldClassName}>
        <Label htmlFor={`${idPrefix}-bracket-type`} className={labelClassName}>
          <Layers className="size-4 text-primary" />
          {t('bracketTypeLabel')}
        </Label>
        <select
          id={`${idPrefix}-bracket-type`}
          value={bracketType}
          onChange={(event) => setBracketType(event.target.value)}
          className={selectClassName}
        >
          <option value="single_elimination">{t('brackets.single_elimination')}</option>
          <option value="double_elimination">{t('brackets.double_elimination')}</option>
          <option value="round_robin">{t('brackets.round_robin')}</option>
          <option value="groups">{t('brackets.groups')}</option>
        </select>
        <span className="text-xs leading-relaxed text-muted-foreground">{t('bracketTypeDesc')}</span>
      </div>

      <div className={fieldClassName}>
        <Label htmlFor={`${idPrefix}-boards-count`} className={labelClassName}>
          <Flame className="size-4 text-muted-foreground" />
          {t('boardsCountLabel')}
        </Label>
        <Input
          id={`${idPrefix}-boards-count`}
          type="number"
          min="1"
          max="16"
          value={boardsCount}
          onChange={(event) => setBoardsCount(parseInt(event.target.value, 10) || 1)}
        />
        <span className="text-xs leading-relaxed text-muted-foreground">{t('boardsCountDesc')}</span>
      </div>

      <div className={fieldClassName}>
        <Label htmlFor={`${idPrefix}-max-players`} className={labelClassName}>
          <Users className="size-4 text-muted-foreground" />
          {t('maxPlayersLabel')}
        </Label>
        <Input
          id={`${idPrefix}-max-players`}
          type="number"
          min="2"
          max="128"
          value={maxPlayers}
          onChange={(event) => setMaxPlayers(parseInt(event.target.value, 10) || 2)}
        />
        <span className="text-xs leading-relaxed text-muted-foreground">{t('maxPlayersDesc')}</span>
      </div>

      <div className={fieldClassName}>
        <Label htmlFor={`${idPrefix}-legs-to-win`} className={labelClassName}>
          {t('legsToWinLabel')}
        </Label>
        <Input
          id={`${idPrefix}-legs-to-win`}
          type="number"
          min="1"
          max="10"
          value={legsToWin}
          onChange={(event) => setLegsToWin(parseInt(event.target.value, 10) || 1)}
        />
        <span className="text-xs leading-relaxed text-muted-foreground">{t('legsToWinDesc')}</span>
      </div>
    </div>
  );
}

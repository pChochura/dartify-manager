'use client';

import type { Dispatch, SetStateAction } from 'react';
import { Flame, Globe, KeyRound, Layers, Lock, Scale, Target, Users } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RegistrationFieldsEditor } from '@/components/RegistrationFieldsEditor';
import type { RegistrationFieldDefinition } from '@/domain/tournament/registration-fields';

const STANDARD_MODES = ['501', '301', '701', '1001', 'cricket'];
const CUSTOM_PRESETS = [201, 601, 801, 1501];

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
  isPrivate: boolean;
  setIsPrivate: Dispatch<SetStateAction<boolean>>;
  password: string;
  setPassword: Dispatch<SetStateAction<string>>;
  hasGroupReferees?: boolean;
  setHasGroupReferees?: Dispatch<SetStateAction<boolean>>;
  registrationFields?: RegistrationFieldDefinition[];
  setRegistrationFields?: Dispatch<SetStateAction<RegistrationFieldDefinition[]>>;
  locale?: string;
  idPrefix: string;
  t: (key: string, values?: Record<string, string | number>) => string;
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
  isPrivate,
  setIsPrivate,
  password,
  setPassword,
  hasGroupReferees = true,
  setHasGroupReferees,
  registrationFields,
  setRegistrationFields,
  locale,
  idPrefix,
  t,
}: TournamentConfigurationFieldsProps) {
  const fieldClassName = "flex flex-col gap-2";
  const labelClassName = "flex items-center gap-1.5 text-sm font-semibold";
  const selectClassName = "flex h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground outline-none focus:outline-none focus-visible:outline-none focus:border-primary focus-visible:border-primary focus:ring-1 focus:ring-primary/40 focus-visible:ring-1 focus-visible:ring-primary/40 focus:ring-offset-0 focus-visible:ring-offset-0";

  const isCustomMode = !STANDARD_MODES.includes(gameMode);

  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
      <div className={fieldClassName}>
        <Label htmlFor={`${idPrefix}-game-mode`} className={labelClassName}>
          <Target className="size-4 text-primary" />
          {t('gameModeLabel')}
        </Label>
        <select
          id={`${idPrefix}-game-mode`}
          name={isCustomMode ? undefined : 'game_mode'}
          value={isCustomMode ? 'custom' : gameMode}
          onChange={(event) => {
            const val = event.target.value;
            if (val === 'custom') {
              setGameMode('601');
            } else {
              setGameMode(val);
            }
          }}
          className={selectClassName}
        >
          <option value="501">{t('modes.501')}</option>
          <option value="301">{t('modes.301')}</option>
          <option value="701">{t('modes.701')}</option>
          <option value="1001">{t('modes.1001')}</option>
          <option value="cricket">{t('modes.cricket')}</option>
          <option value="custom">{t('modes.custom')}</option>
        </select>

        {isCustomMode && (
          <div className="mt-2 flex flex-col gap-2 rounded-xl border border-border/70 bg-muted/20 p-3">
            <Label htmlFor={`${idPrefix}-custom-game-mode`} className="text-xs font-semibold">
              {t('customScoreLabel')}
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id={`${idPrefix}-custom-game-mode`}
                name="game_mode"
                type="number"
                min="101"
                max="9999"
                value={gameMode}
                onChange={(e) => setGameMode(e.target.value)}
                placeholder={t('customScorePlaceholder')}
                className="font-mono"
              />
              <span className="text-xs font-semibold text-muted-foreground uppercase">{t('pts')}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-muted-foreground">{t('quickSelect')}</span>
              {CUSTOM_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setGameMode(String(preset))}
                  className={`rounded-md px-2 py-0.5 text-xs font-mono transition-colors ${
                    gameMode === String(preset)
                      ? 'bg-primary text-primary-foreground font-bold'
                      : 'bg-muted hover:bg-muted/80 text-foreground'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        )}

        <span className="text-xs leading-relaxed text-muted-foreground">{t('gameModeDesc')}</span>
      </div>

      <div className={fieldClassName}>
        <Label htmlFor={`${idPrefix}-bracket-type`} className={labelClassName}>
          <Layers className="size-4 text-primary" />
          {t('bracketTypeLabel')}
        </Label>
        <select
          id={`${idPrefix}-bracket-type`}
          name="bracket_type"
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
          name="boards_count"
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
          name="max_players"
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
          name="legs_to_win"
          type="number"
          min="1"
          max="10"
          value={legsToWin}
          onChange={(event) => setLegsToWin(parseInt(event.target.value, 10) || 1)}
        />
        <span className="text-xs leading-relaxed text-muted-foreground">{t('legsToWinDesc')}</span>
      </div>

      <div className={fieldClassName}>
        <Label htmlFor={`${idPrefix}-visibility`} className={labelClassName}>
          {isPrivate ? <Lock className="size-4 text-amber-400" /> : <Globe className="size-4 text-emerald-400" />}
          {t('visibilityLabel')}
        </Label>
        <select
          id={`${idPrefix}-visibility`}
          name="is_private"
          value={isPrivate ? 'true' : 'false'}
          onChange={(event) => setIsPrivate(event.target.value === 'true')}
          className={selectClassName}
        >
          <option value="false">{t('visibilityPublic')}</option>
          <option value="true">{t('visibilityPrivate')}</option>
        </select>
        <span className="text-xs leading-relaxed text-muted-foreground">
          {isPrivate ? t('visibilityPrivateDesc') : t('visibilityPublicDesc')}
        </span>
      </div>

      <div className={fieldClassName}>
        <Label htmlFor={`${idPrefix}-password`} className={labelClassName}>
          <KeyRound className="size-4 text-muted-foreground" />
          {t('passwordLabel')}
        </Label>
        <Input
          id={`${idPrefix}-password`}
          name="password"
          type="text"
          maxLength={64}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder={t('passwordPlaceholder')}
          className="font-mono"
        />
        <span className="text-xs leading-relaxed text-muted-foreground">{t('passwordHelp')}</span>
      </div>

      {setHasGroupReferees && (
        <div className={fieldClassName}>
          <Label htmlFor={`${idPrefix}-group-referees`} className={labelClassName}>
            <Scale className="size-4 text-primary" />
            {t('groupRefereesLabel')}
          </Label>
          <select
            id={`${idPrefix}-group-referees`}
            name="has_group_referees"
            value={hasGroupReferees ? 'true' : 'false'}
            onChange={(event) => setHasGroupReferees(event.target.value === 'true')}
            className={selectClassName}
          >
            <option value="true">{t('groupRefereesEnabled')}</option>
            <option value="false">{t('groupRefereesDisabled')}</option>
          </select>
          <span className="text-xs leading-relaxed text-muted-foreground">{t('groupRefereesDesc')}</span>
        </div>
      )}

      {registrationFields && setRegistrationFields && (
        <RegistrationFieldsEditor
          fields={registrationFields}
          onChange={setRegistrationFields}
          t={t}
          locale={locale}
        />
      )}
    </div>
  );
}

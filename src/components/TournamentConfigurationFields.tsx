'use client';

import { useState, type Dispatch, type SetStateAction } from 'react';
import { 
  Ban,
  Banknote,
  Calendar,
  Clock,
  Flame, 
  Globe, 
  KeyRound, 
  Layers, 
  Lock, 
  Minus, 
  Plus, 
  RotateCcw, 
  ShieldAlert,
  Target, 
  Trophy, 
  UserCheck,
  Users,
  Zap
} from '@/components/icons';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RegistrationFieldsEditor } from '@/components/RegistrationFieldsEditor';
import { VenueBoardSelector, type AllocatedBoardInfo } from '@/components/VenueBoardSelector';
import { TournamentPhasesEditor } from '@/components/TournamentPhasesEditor';
import type { RegistrationFieldDefinition } from '@/domain/tournament/registration-fields';
import type { TournamentPhase } from '@/domain/tournament/phases';
import { generateTournamentPassword } from '@/domain/tournament/password';
import { toDateTimeLocalString, fromDateTimeLocalString } from '@/domain/tournament/schedule';
import { cn } from '@/lib/utils';

const STANDARD_MODES = ['501', '301', '701', '1001', 'cricket'];
const CUSTOM_PRESETS = [201, 601, 801, 1501];
const LEGS_PRESETS = [1, 2, 3, 4, 5];
const PLAYER_PRESETS = [8, 12, 16, 24, 32, 64];
const DEADLINE_OFFSETS = [0, 15, 30, 60];

const BRACKET_OPTIONS = [
  { value: 'single_elimination', icon: Trophy },
  { value: 'double_elimination', icon: RotateCcw },
  { value: 'groups', icon: Users },
  { value: 'round_robin', icon: Layers },
];

function getDefaultScheduledStartsAt(): string {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 2);
  return toDateTimeLocalString(d);
}

export interface TournamentConfigurationFieldsProps {
  gameMode?: string;
  setGameMode?: Dispatch<SetStateAction<string>>;
  bracketType?: string;
  setBracketType?: Dispatch<SetStateAction<string>>;
  boardsCount?: number;
  setBoardsCount?: Dispatch<SetStateAction<number>>;
  venueBoardsCount?: number;
  allocatedBoards?: AllocatedBoardInfo[];
  selectedBoardNumbers?: number[];
  setSelectedBoardNumbers?: Dispatch<SetStateAction<number[]>>;
  maxPlayers?: number;
  setMaxPlayers?: Dispatch<SetStateAction<number>>;
  legsToWin?: number;
  setLegsToWin?: Dispatch<SetStateAction<number>>;
  isPrivate?: boolean;
  setIsPrivate?: Dispatch<SetStateAction<boolean>>;
  password?: string;
  setPassword?: Dispatch<SetStateAction<string>>;
  requirePasswordForRegistration?: boolean;
  setRequirePasswordForRegistration?: Dispatch<SetStateAction<boolean>>;
  requiresFee?: boolean;
  setRequiresFee?: Dispatch<SetStateAction<boolean>>;
  entryFeeAmount?: string;
  setEntryFeeAmount?: Dispatch<SetStateAction<string>>;
  hasGroupReferees?: boolean;
  setHasGroupReferees?: Dispatch<SetStateAction<boolean>>;
  registrationFields?: RegistrationFieldDefinition[];
  setRegistrationFields?: Dispatch<SetStateAction<RegistrationFieldDefinition[]>>;
  isScheduled?: boolean;
  setIsScheduled?: Dispatch<SetStateAction<boolean>>;
  startsAt?: string;
  setStartsAt?: Dispatch<SetStateAction<string>>;
  checkInDeadline?: string;
  setCheckInDeadline?: Dispatch<SetStateAction<string>>;
  allowLateRegistration?: boolean;
  setAllowLateRegistration?: Dispatch<SetStateAction<boolean>>;
  phases?: TournamentPhase[];
  setPhases?: Dispatch<SetStateAction<TournamentPhase[]>>;
  maxTurnsPerLeg?: number | null;
  setMaxTurnsPerLeg?: Dispatch<SetStateAction<number | null>>;
  whoStartsResolver?: boolean;
  setWhoStartsResolver?: Dispatch<SetStateAction<boolean>>;
  teamFormat?: 'singles' | 'doubles';
  setTeamFormat?: Dispatch<SetStateAction<'singles' | 'doubles'>>;
  doublesRegistrationMode?: 'pairs_only' | 'open_individuals';
  setDoublesRegistrationMode?: Dispatch<SetStateAction<'pairs_only' | 'open_individuals'>>;
  doublesRotationMode?: 'leg_reset' | 'continuous';
  setDoublesRotationMode?: Dispatch<SetStateAction<'leg_reset' | 'continuous'>>;
  locale?: string;
  idPrefix: string;
  mode?: 'all' | 'core' | 'format' | 'schedule' | 'capacity' | 'advanced';
  disabledFields?: {
    gameMode?: boolean;
    bracketType?: boolean;
    boards?: boolean;
    maxPlayers?: boolean;
    legsToWin?: boolean;
    schedule?: boolean;
    teamFormat?: boolean;
  };
  t: (key: string, values?: Record<string, string | number>) => string;
}

export function TournamentConfigurationFields({
  gameMode = '501',
  setGameMode,
  bracketType = 'single_elimination',
  setBracketType,
  boardsCount = 2,
  setBoardsCount,
  venueBoardsCount,
  allocatedBoards,
  selectedBoardNumbers,
  setSelectedBoardNumbers,
  maxPlayers = 16,
  setMaxPlayers,
  legsToWin = 2,
  setLegsToWin,
  isPrivate = false,
  setIsPrivate,
  password = '',
  setPassword,
  requirePasswordForRegistration = false,
  setRequirePasswordForRegistration,
  requiresFee = true,
  setRequiresFee,
  entryFeeAmount = '',
  setEntryFeeAmount,
  hasGroupReferees = true,
  setHasGroupReferees,
  registrationFields,
  setRegistrationFields,
  isScheduled = false,
  setIsScheduled,
  startsAt = '',
  setStartsAt,
  checkInDeadline = '',
  setCheckInDeadline,
  allowLateRegistration = false,
  setAllowLateRegistration,
  phases,
  setPhases,
  maxTurnsPerLeg = null,
  setMaxTurnsPerLeg,
  whoStartsResolver = false,
  setWhoStartsResolver,
  teamFormat = 'singles',
  setTeamFormat,
  doublesRegistrationMode = 'pairs_only',
  setDoublesRegistrationMode,
  doublesRotationMode = 'leg_reset',
  setDoublesRotationMode,
  locale,
  idPrefix,
  mode = 'all',
  disabledFields = {},
  t,
}: TournamentConfigurationFieldsProps) {
  const labelClassName = "flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground";
  const inputClassName = "h-10 rounded-xl bg-card border-border/70 hover:border-border text-foreground shadow-xs text-base sm:text-sm font-mono focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors";

  const isCustomMode = !STANDARD_MODES.includes(gameMode);

  const showFormat = mode === 'all' || mode === 'core' || mode === 'format';
  const showSchedule = mode === 'all' || mode === 'schedule';
  const showCapacity = mode === 'all' || mode === 'core' || mode === 'capacity';
  const showAdvanced = mode === 'all' || mode === 'advanced';

  const computeOffset = (start?: string, deadline?: string): number | null => {
    if (!start || !deadline) return null;
    const s = new Date(start).getTime();
    const d = new Date(deadline).getTime();
    if (isNaN(s) || isNaN(d)) return null;
    const diffMins = Math.round((s - d) / 60000);
    return DEADLINE_OFFSETS.includes(diffMins) ? diffMins : null;
  };

  const [selectedOffset, setSelectedOffset] = useState<number | null>(() =>
    computeOffset(startsAt, checkInDeadline) ?? 15
  );

  const handleApplyDeadlineOffset = (offsetMinutes: number) => {
    setSelectedOffset(offsetMinutes);
    if (!startsAt) return;
    const d = new Date(startsAt);
    if (isNaN(d.getTime())) return;
    const deadlineDate = new Date(d.getTime() - offsetMinutes * 60 * 1000);
    setCheckInDeadline?.(toDateTimeLocalString(deadlineDate));
  };

  const handleStartsAtChange = (newStart: string) => {
    setStartsAt?.(newStart);
    if (selectedOffset !== null && newStart) {
      const d = new Date(newStart);
      if (!isNaN(d.getTime())) {
        const deadlineDate = new Date(d.getTime() - selectedOffset * 60 * 1000);
        setCheckInDeadline?.(toDateTimeLocalString(deadlineDate));
      }
    } else if (checkInDeadline && newStart && checkInDeadline > newStart) {
      setCheckInDeadline?.(newStart);
    }
  };

  const handleDeadlineChange = (newDeadline: string) => {
    setCheckInDeadline?.(newDeadline);
    const matchingOffset = computeOffset(startsAt, newDeadline);
    setSelectedOffset(matchingOffset);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Format Configuration Section */}
      {showFormat && (
        <div className="flex flex-col gap-5">
          {/* Match Format Switcher (Singles vs Doubles) */}
          <div className="flex flex-col gap-2">
            <input type="hidden" name="team_format" value={teamFormat} />
            <input type="hidden" name="doubles_registration_mode" value={doublesRegistrationMode} />
            <Label className={labelClassName}>
              <Users className="size-3.5 text-muted-foreground" />
              <span>{t('matchFormatLabel')}</span>
            </Label>

            <div className="grid grid-cols-2 gap-2 w-full">
              <button
                type="button"
                disabled={disabledFields.teamFormat}
                onClick={() => setTeamFormat?.('singles')}
                className={cn(
                  "flex items-center justify-center text-center gap-2 min-h-10 py-2 px-3 rounded-xl border text-xs sm:text-sm font-medium leading-tight transition-all cursor-pointer w-full",
                  teamFormat === 'singles'
                    ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                    : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60",
                  disabledFields.teamFormat && "opacity-60 cursor-not-allowed"
                )}
              >
                <span>{t('formatSingles')}</span>
              </button>
              <button
                type="button"
                disabled={disabledFields.teamFormat}
                onClick={() => setTeamFormat?.('doubles')}
                className={cn(
                  "flex items-center justify-center text-center gap-2 min-h-10 py-2 px-3 rounded-xl border text-xs sm:text-sm font-medium leading-tight transition-all cursor-pointer w-full",
                  teamFormat === 'doubles'
                    ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                    : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60",
                  disabledFields.teamFormat && "opacity-60 cursor-not-allowed"
                )}
              >
                <span>{t('formatDoubles')}</span>
              </button>
            </div>

            {teamFormat === 'doubles' && (
              <span className="text-[11px] leading-relaxed text-muted-foreground">
                {t('formatDoublesHint')}
              </span>
            )}
          </div>

          {/* Doubles Registration Mode (only when doubles selected) */}
          {teamFormat === 'doubles' && (
            <div className="flex flex-col gap-2">
              <Label className={labelClassName}>
                <UserCheck className="size-3.5 text-muted-foreground" />
                <span>{t('doublesRegModeLabel')}</span>
              </Label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                <button
                  type="button"
                  disabled={disabledFields.teamFormat}
                  onClick={() => setDoublesRegistrationMode?.('pairs_only')}
                  className={cn(
                    "flex flex-col items-start justify-center p-3 rounded-xl border text-left transition-all cursor-pointer w-full",
                    doublesRegistrationMode === 'pairs_only'
                      ? "bg-card text-foreground font-semibold shadow-xs border-border/70"
                      : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60",
                    disabledFields.teamFormat && "opacity-60 cursor-not-allowed"
                  )}
                >
                  <span className="text-xs font-semibold text-foreground">{t('doublesRegModePairs')}</span>
                  <span className="text-[11px] text-muted-foreground mt-1 leading-snug">{t('doublesRegModePairsDesc')}</span>
                </button>
                <button
                  type="button"
                  disabled={disabledFields.teamFormat}
                  onClick={() => setDoublesRegistrationMode?.('open_individuals')}
                  className={cn(
                    "flex flex-col items-start justify-center p-3 rounded-xl border text-left transition-all cursor-pointer w-full",
                    doublesRegistrationMode === 'open_individuals'
                      ? "bg-card text-foreground font-semibold shadow-xs border-border/70"
                      : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60",
                    disabledFields.teamFormat && "opacity-60 cursor-not-allowed"
                  )}
                >
                  <span className="text-xs font-semibold text-foreground">{t('doublesRegModeIndividuals')}</span>
                  <span className="text-[11px] text-muted-foreground mt-1 leading-snug">{t('doublesRegModeIndividualsDesc')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Max Players (Player Capacity) */}
          <div className="flex flex-col gap-2.5">
            <input type="hidden" name="max_players" value={maxPlayers} />
            <Label htmlFor={`${idPrefix}-max-players`} className={labelClassName}>
              <Users className="size-3.5 text-muted-foreground" />
              <span>{teamFormat === 'doubles' ? t('maxPairsLabel') : t('maxPlayersLabel')}</span>
            </Label>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 w-full">
              {/* Stepper with direct editable number input */}
              <div className="flex items-center justify-between sm:justify-start h-10 rounded-xl bg-card border border-border/70 hover:border-border transition-colors p-0.5 shrink-0">
                <button
                  type="button"
                  disabled={maxPlayers <= 2 || disabledFields.maxPlayers}
                  onClick={() => setMaxPlayers?.(Math.max(2, maxPlayers - 1))}
                  className="size-8.5 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  aria-label="Decrease max players"
                >
                  <Minus className="size-4" />
                </button>
                <input
                  id={`${idPrefix}-max-players`}
                  type="number"
                  min="2"
                  max="128"
                  value={maxPlayers}
                  disabled={disabledFields.maxPlayers}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    if (!Number.isNaN(parsed)) {
                      setMaxPlayers?.(Math.max(2, Math.min(128, parsed)));
                    }
                  }}
                  className={cn(
                    "no-spinners w-12 text-center font-mono font-bold text-sm bg-transparent border-0 outline-none text-foreground focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
                    disabledFields.maxPlayers && "opacity-60 cursor-not-allowed"
                  )}
                />
                <button
                  type="button"
                  disabled={maxPlayers >= 128 || disabledFields.maxPlayers}
                  onClick={() => setMaxPlayers?.(Math.min(128, maxPlayers + 1))}
                  className="size-8.5 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  aria-label="Increase max players"
                >
                  <Plus className="size-4" />
                </button>
              </div>

              {/* Quick Presets */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 sm:gap-2 flex-1 w-full">
                {PLAYER_PRESETS.map((preset) => {
                  const isSelected = maxPlayers === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      disabled={disabledFields.maxPlayers}
                      onClick={() => setMaxPlayers?.(preset)}
                      className={cn(
                        "h-9 sm:h-8 px-2 sm:px-3 rounded-xl text-xs font-mono font-semibold transition-all border flex items-center justify-center text-center cursor-pointer w-full",
                        isSelected
                          ? "bg-card text-foreground font-bold shadow-xs border-border/50"
                          : "border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60"
                      )}
                      title={disabledFields.maxPlayers ? t('structuralSettingsLocked') : undefined}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>

            {teamFormat === 'doubles' && (
              <span className="text-[11px] font-mono text-muted-foreground mt-0.5">
                {t('pairsCapacitySummary', { count: maxPlayers })}
              </span>
            )}
          </div>

          {/* Game Mode Selector */}
          <div className="flex flex-col gap-2.5">
            <input type="hidden" name="game_mode" value={gameMode} />
            <Label className={labelClassName}>
              <Target className="size-3.5 text-muted-foreground" />
              <span>{t('gameModeLabel')}</span>
            </Label>
            
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 w-full">
              {STANDARD_MODES.map((modeKey) => {
                const isSelected = !isCustomMode && gameMode === modeKey;
                return (
                  <button
                    key={modeKey}
                    type="button"
                    disabled={disabledFields.gameMode}
                    onClick={() => setGameMode?.(modeKey)}
                    className={cn(
                      "min-h-9 py-1.5 px-2.5 rounded-xl text-xs sm:text-sm font-medium leading-tight transition-all border flex items-center justify-center text-center w-full line-clamp-2",
                      disabledFields.gameMode ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                      isSelected
                        ? "bg-card text-foreground font-bold shadow-xs border-border/50"
                        : "border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60"
                    )}
                    title={disabledFields.gameMode ? t('structuralSettingsLocked') : undefined}
                  >
                    {t(`modesShort.${modeKey}`)}
                  </button>
                );
              })}

              {/* Custom Mode Toggle Button */}
              <button
                type="button"
                disabled={disabledFields.gameMode}
                onClick={() => {
                  if (!isCustomMode) {
                    setGameMode?.('601');
                  }
                }}
                className={cn(
                  "min-h-9 py-1.5 px-2.5 rounded-xl text-xs sm:text-sm font-medium leading-tight transition-all border flex items-center justify-center text-center w-full line-clamp-2",
                  disabledFields.gameMode ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                  isCustomMode
                    ? "bg-card text-foreground font-bold shadow-xs border-border/50"
                    : "border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60"
                )}
                title={disabledFields.gameMode ? t('structuralSettingsLocked') : undefined}
              >
                {t('modesShort.custom')}
              </button>
            </div>

            {/* Custom Mode Starting Score Input */}
            {isCustomMode && (
              <div className="mt-1 flex flex-col gap-2 rounded-xl border border-border/40 bg-muted/10 p-3">
                <Label htmlFor={`${idPrefix}-custom-game-mode`} className="text-xs font-semibold text-foreground">
                  {t('customScoreLabel')}
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    id={`${idPrefix}-custom-game-mode`}
                    type="number"
                    min="101"
                    max="9999"
                    value={gameMode}
                    disabled={disabledFields.gameMode}
                    onChange={(e) => setGameMode?.(e.target.value)}
                    placeholder={t('customScorePlaceholder')}
                    className={inputClassName}
                  />
                  <span className="text-xs font-semibold text-muted-foreground uppercase">{t('pts')}</span>
                </div>
                <div className="flex flex-col gap-1.5 pt-1">
                  <span className="text-[11px] font-semibold text-muted-foreground">{t('quickSelect')}</span>
                  <div className="grid grid-cols-4 gap-1.5 sm:gap-2 w-full">
                    {CUSTOM_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={disabledFields.gameMode}
                        onClick={() => setGameMode?.(String(preset))}
                        className={cn(
                          "h-8 px-2.5 rounded-xl text-xs font-mono font-semibold transition-all border flex items-center justify-center text-center w-full",
                          disabledFields.gameMode ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                          gameMode === String(preset)
                            ? "bg-card text-foreground font-bold shadow-xs border-border/50"
                            : "border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60"
                        )}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bracket Type Selector */}
          <div className="flex flex-col gap-2.5">
            <input type="hidden" name="bracket_type" value={bracketType} />
            <Label className={labelClassName}>
              <Layers className="size-3.5 text-muted-foreground" />
              <span>{t('bracketTypeLabel')}</span>
            </Label>

            <div className="grid grid-cols-2 gap-2 w-full">
              {BRACKET_OPTIONS.map(({ value, icon: Icon }) => {
                const isSelected = bracketType === value;
                return (
                  <button
                    key={value}
                    type="button"
                    disabled={disabledFields.bracketType}
                    onClick={() => setBracketType?.(value)}
                    className={cn(
                      "flex items-center justify-center sm:justify-start gap-2 sm:gap-2.5 px-3 py-2.5 rounded-xl border text-center sm:text-left transition-all group w-full",
                      disabledFields.bracketType ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                      isSelected
                        ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                        : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
                    )}
                    title={disabledFields.bracketType ? t('structuralSettingsLocked') : undefined}
                  >
                    <div
                      className={cn(
                        "size-7 rounded-lg flex items-center justify-center shrink-0 transition-colors",
                        isSelected ? "bg-primary/10 text-primary" : "text-muted-foreground group-hover:text-foreground"
                      )}
                    >
                      <Icon className="size-4" />
                    </div>
                    <span className="text-xs sm:text-sm font-medium leading-tight line-clamp-2">
                      {t(`bracketsShort.${value}`)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Phases Configuration (or fallback Legs to Win if phases not provided) */}
            {phases && setPhases && phases.length > 0 ? (
              <div className="pt-1">
                <input type="hidden" name="legs_to_win" value={phases[0]?.legsToWin ?? legsToWin} />
                <TournamentPhasesEditor
                  unboxed
                  phases={phases}
                  setPhases={setPhases}
                  playerCount={maxPlayers}
                  baseGameMode={gameMode}
                  baseLegsToWin={legsToWin}
                  onUpdateBaseLegs={setLegsToWin}
                  t={t}
                  disabled={disabledFields.bracketType}
                />
              </div>
            ) : (
              /* Legs to Win Fallback */
              <div className="flex flex-col gap-2.5 pt-1">
                <input type="hidden" name="legs_to_win" value={legsToWin} />
                <Label className={labelClassName}>
                  <Target className="size-3.5 text-muted-foreground" />
                  <span>{t('legsToWinLabel')}</span>
                </Label>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 w-full">
                  {/* Stepper */}
                  <div className="flex items-center justify-between sm:justify-start h-10 rounded-xl bg-card border border-border/70 hover:border-border transition-colors p-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={legsToWin <= 1}
                      onClick={() => setLegsToWin?.(Math.max(1, legsToWin - 1))}
                      className="size-8.5 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      aria-label="Decrease legs to win"
                    >
                      <Minus className="size-4" />
                    </button>
                    <span className="w-10 text-center font-mono font-bold text-sm text-foreground">
                      {legsToWin}
                    </span>
                    <button
                      type="button"
                      disabled={legsToWin >= 15}
                      onClick={() => setLegsToWin?.(Math.min(15, legsToWin + 1))}
                      className="size-8.5 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      aria-label="Increase legs to win"
                    >
                      <Plus className="size-4" />
                    </button>
                  </div>

                  {/* Quick Presets */}
                  <div className="grid grid-cols-5 gap-1.5 sm:flex sm:items-center sm:gap-2 flex-1 w-full">
                    {LEGS_PRESETS.map((preset) => {
                      const isSelected = legsToWin === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setLegsToWin?.(preset)}
                          className={cn(
                            "min-h-9 sm:min-h-8 py-1.5 px-2 sm:px-3 rounded-xl text-xs font-medium leading-tight transition-all border flex items-center justify-center text-center cursor-pointer flex-1 sm:flex-initial w-full sm:w-auto line-clamp-2",
                            isSelected
                              ? "bg-card text-foreground font-semibold shadow-xs border-border/50"
                              : "border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60"
                          )}
                        >
                          {t(`legsPresets.${preset}`)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Pacing & Leg Rules */}
            <div className="pt-2 border-t border-border/40 flex flex-col gap-4">
              <input type="hidden" name="max_turns_per_leg" value={maxTurnsPerLeg ?? ''} />
              <input type="hidden" name="who_starts_resolver" value={whoStartsResolver ? 'true' : 'false'} />

              {/* Max Throws / Rounds Per Leg */}
              <div className="flex flex-col gap-2">
                <div className="flex flex-col gap-1">
                  <Label className={labelClassName}>
                    <Clock className="size-3.5 text-muted-foreground" />
                    <span>{t('maxTurnsPerLeg')}</span>
                  </Label>
                  <span className="text-[11px] text-muted-foreground">
                    {t('maxTurnsPerLegDesc')}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => setMaxTurnsPerLeg?.(null)}
                    className={cn(
                      "h-8 px-3 rounded-xl text-xs font-medium transition-all border flex items-center justify-center cursor-pointer",
                      maxTurnsPerLeg === null
                        ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                        : "border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60"
                    )}
                  >
                    {t('maxTurnsUnlimited')}
                  </button>
                  {[15, 20, 25, 30].map((rounds) => {
                    const isSelected = maxTurnsPerLeg === rounds;
                    return (
                      <button
                        key={rounds}
                        type="button"
                        onClick={() => setMaxTurnsPerLeg?.(rounds)}
                        className={cn(
                          "h-8 px-3 rounded-xl text-xs font-medium transition-all border flex items-center justify-center cursor-pointer font-mono",
                          isSelected
                            ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                            : "border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60"
                        )}
                      >
                        {t('maxTurnsRounds', { count: rounds })}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Who Starts Resolver (Bull-off) */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => setWhoStartsResolver?.(!whoStartsResolver)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    setWhoStartsResolver?.(!whoStartsResolver);
                  }
                }}
                className="flex items-center justify-between p-3 rounded-xl border border-border/40 bg-card/50 hover:bg-muted/20 hover:border-border/60 transition-colors cursor-pointer select-none"
              >
                <div className="flex items-center gap-2.5 min-w-0 pr-3">
                  <Target className="size-4 text-primary shrink-0" />
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-foreground">{t('whoStartsResolver')}</span>
                    <span className="text-[11px] text-muted-foreground">{t('whoStartsResolverDesc')}</span>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={whoStartsResolver}
                  onClick={(e) => {
                    e.stopPropagation();
                    setWhoStartsResolver?.(!whoStartsResolver);
                  }}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
                    whoStartsResolver ? "bg-primary" : "bg-muted/50 border-border/60"
                  )}
                >
                  <span
                    className={cn(
                      "pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out",
                      whoStartsResolver ? "translate-x-5" : "translate-x-0"
                    )}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Schedule & Check-in Configuration Section */}
      {showSchedule && (
        <div className="flex flex-col gap-5">
          {/* Hidden inputs for form actions */}
          <input
            type="hidden"
            name="starts_at"
            value={isScheduled && startsAt ? fromDateTimeLocalString(startsAt) || '' : ''}
          />
          <input
            type="hidden"
            name="check_in_deadline"
            value={isScheduled && checkInDeadline ? fromDateTimeLocalString(checkInDeadline) || '' : ''}
          />
          <input
            type="hidden"
            name="allow_late_registration"
            value={isScheduled && allowLateRegistration ? 'true' : 'false'}
          />

          {/* Timing Mode Segmented Switch */}
          <div className="flex flex-col gap-2">
            <Label className={labelClassName}>
              {isScheduled ? (
                <Calendar className="size-3.5 text-muted-foreground" />
              ) : (
                <Zap className="size-3.5 text-muted-foreground" />
              )}
              <span>{t('scheduleModeLabel')}</span>
            </Label>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={disabledFields.schedule}
                onClick={() => setIsScheduled?.(false)}
                className={cn(
                  "flex items-center justify-center gap-2 h-10 px-3 rounded-xl border text-xs sm:text-sm font-medium transition-all cursor-pointer",
                  disabledFields.schedule ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                  !isScheduled
                    ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                    : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
                )}
              >
                <Zap className="size-4" />
                <span>{t('scheduleModePlayNow')}</span>
              </button>
              <button
                type="button"
                disabled={disabledFields.schedule}
                onClick={() => {
                  setIsScheduled?.(true);
                  if (!startsAt) {
                    const def = getDefaultScheduledStartsAt();
                    setStartsAt?.(def);
                    const d = new Date(def);
                    const deadlineD = new Date(d.getTime() - 15 * 60 * 1000);
                    setCheckInDeadline?.(toDateTimeLocalString(deadlineD));
                    setSelectedOffset(15);
                  } else {
                    setSelectedOffset(computeOffset(startsAt, checkInDeadline) ?? 15);
                  }
                }}
                className={cn(
                  "flex items-center justify-center gap-2 h-10 px-3 rounded-xl border text-xs sm:text-sm font-medium transition-all cursor-pointer",
                  disabledFields.schedule ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                  isScheduled
                    ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                    : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
                )}
              >
                <Calendar className="size-4" />
                <span>{t('scheduleModePlanned')}</span>
              </button>
            </div>

            <span className="text-xs leading-relaxed text-muted-foreground mt-0.5">
              {isScheduled ? t('scheduleModePlannedDesc') : t('scheduleModePlayNowDesc')}
            </span>
          </div>

          {/* Expanded Scheduling Inputs */}
          {isScheduled && (
            <div className="flex flex-col gap-6 pt-5 border-t border-border/40">
              {/* Date & Time Settings Block */}
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Planned Start Time */}
                  <div className="flex flex-col gap-2">
                    <Label htmlFor={`${idPrefix}-starts-at`} className={labelClassName}>
                      <Calendar className="size-3.5 text-muted-foreground" />
                      <span>{t('startsAtLabel')}</span>
                    </Label>
                    <Input
                      id={`${idPrefix}-starts-at`}
                      type="datetime-local"
                      value={startsAt}
                      disabled={disabledFields.schedule}
                      onChange={(e) => handleStartsAtChange(e.target.value)}
                      className={inputClassName}
                    />
                  </div>

                  {/* Check-in Deadline */}
                  <div className="flex flex-col gap-2">
                    <Label htmlFor={`${idPrefix}-check-in-deadline`} className={labelClassName}>
                      <Clock className="size-3.5 text-muted-foreground" />
                      <span>{t('checkInDeadlineLabel')}</span>
                    </Label>
                    <Input
                      id={`${idPrefix}-check-in-deadline`}
                      type="datetime-local"
                      max={startsAt || undefined}
                      value={checkInDeadline}
                      disabled={disabledFields.schedule}
                      onChange={(e) => handleDeadlineChange(e.target.value)}
                      className={inputClassName}
                    />
                  </div>
                </div>

                {/* Quick Offset Presets */}
                <div className="flex flex-col gap-2 pt-1">
                  <span className="text-xs font-semibold text-muted-foreground">
                    {t('presetOffsetLabel')}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
                    {DEADLINE_OFFSETS.map((offset) => {
                      const isSelected = selectedOffset === offset;
                      const label =
                        offset === 0
                          ? t('presetAtStart')
                          : offset === 15
                          ? t('preset15mBefore')
                          : offset === 30
                          ? t('preset30mBefore')
                          : t('preset1hBefore');
                      return (
                        <button
                          key={offset}
                          type="button"
                          disabled={disabledFields.schedule || !startsAt}
                          onClick={() => handleApplyDeadlineOffset(offset)}
                          className={cn(
                            "min-h-9 py-1.5 px-2.5 rounded-xl text-xs font-medium leading-tight transition-all border flex items-center justify-center text-center w-full line-clamp-2 cursor-pointer",
                            disabledFields.schedule || !startsAt
                              ? "opacity-50 cursor-not-allowed border-transparent text-muted-foreground"
                              : isSelected
                              ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                              : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
                          )}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Post-Deadline Registration Policy Switch */}
              <div className="flex flex-col gap-2.5 pt-5 border-t border-border/40">
                <Label className={labelClassName}>
                  <ShieldAlert className="size-3.5 text-muted-foreground" />
                  <span>{t('latePolicyLabel')}</span>
                </Label>

                <div className="grid grid-cols-2 gap-2 w-full">
                  <button
                    type="button"
                    disabled={disabledFields.schedule}
                    onClick={() => setAllowLateRegistration?.(false)}
                    className={cn(
                      "flex items-center justify-center text-center gap-2 min-h-10 py-2 px-3 rounded-xl border text-xs sm:text-sm font-medium leading-tight transition-all w-full",
                      disabledFields.schedule ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                      !allowLateRegistration
                        ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                        : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
                    )}
                  >
                    <Ban className="size-4 shrink-0" />
                    <span className="line-clamp-2">{t('latePolicyBlock')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={disabledFields.schedule}
                    onClick={() => setAllowLateRegistration?.(true)}
                    className={cn(
                      "flex items-center justify-center text-center gap-2 min-h-10 py-2 px-3 rounded-xl border text-xs sm:text-sm font-medium leading-tight transition-all w-full",
                      disabledFields.schedule ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                      allowLateRegistration
                        ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                        : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
                    )}
                  >
                    <Users className="size-4 shrink-0" />
                    <span className="line-clamp-2">{t('latePolicyAllowWaiting')}</span>
                  </button>
                </div>

                <span className="text-xs leading-relaxed text-muted-foreground mt-0.5">
                  {allowLateRegistration
                    ? t('latePolicyAllowWaitingDesc')
                    : t('latePolicyBlockDesc')}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. Capacity Section (Boards & Max Players) */}
      {showCapacity && (
        <div className="flex flex-col gap-5">
          {/* Boards Allocation */}
          {allocatedBoards ? (
            <VenueBoardSelector
              venueBoardsCount={venueBoardsCount ?? 4}
              allocatedBoards={allocatedBoards}
              selectedBoardNumbers={selectedBoardNumbers ?? Array.from({ length: boardsCount }, (_, i) => i + 1)}
              onChange={(selected) => {
                if (setSelectedBoardNumbers) {
                  setSelectedBoardNumbers(selected);
                }
                setBoardsCount?.(selected.length);
              }}
              idPrefix={idPrefix}
            />
          ) : (
            <div className="flex flex-col gap-2.5">
              <input type="hidden" name="boards_count" value={boardsCount} />
              <Label htmlFor={`${idPrefix}-boards-count`} className={labelClassName}>
                <Flame className="size-3.5 text-muted-foreground" />
                <span>{t('boardsCountLabel')}</span>
              </Label>
              <div className="flex items-center h-10 w-fit rounded-xl bg-card border border-border/70 hover:border-border transition-colors p-0.5">
                <button
                  type="button"
                  disabled={boardsCount <= 1}
                  onClick={() => setBoardsCount?.(Math.max(1, boardsCount - 1))}
                  className="size-8.5 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  aria-label="Decrease boards count"
                >
                  <Minus className="size-4" />
                </button>
                <span className="w-10 text-center font-mono font-bold text-sm text-foreground">
                  {boardsCount}
                </span>
                <button
                  type="button"
                  disabled={boardsCount >= 16}
                  onClick={() => setBoardsCount?.(Math.min(16, boardsCount + 1))}
                  className="size-8.5 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  aria-label="Increase boards count"
                >
                  <Plus className="size-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. Advanced Configuration Section */}
      {showAdvanced && (
        <div className="flex flex-col gap-5">
          {/* Visibility Segmented Switch */}
          <div className="flex flex-col gap-2">
            <input type="hidden" name="is_private" value={isPrivate ? 'true' : 'false'} />
            <Label className={labelClassName}>
              {isPrivate ? <Lock className="size-3.5 text-muted-foreground" /> : <Globe className="size-3.5 text-muted-foreground" />}
              <span>{t('visibilityLabel')}</span>
            </Label>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsPrivate?.(false)}
                className={cn(
                  "flex items-center justify-center gap-2 h-10 px-3 rounded-xl border text-xs sm:text-sm font-medium transition-all cursor-pointer",
                  !isPrivate
                    ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                    : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
                )}
              >
                <Globe className="size-4" />
                <span>{t('visibilityPublic')}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsPrivate?.(true)}
                className={cn(
                  "flex items-center justify-center gap-2 h-10 px-3 rounded-xl border text-xs sm:text-sm font-medium transition-all cursor-pointer",
                  isPrivate
                    ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                    : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
                )}
              >
                <Lock className="size-4" />
                <span>{t('visibilityPrivate')}</span>
              </button>
            </div>

            <span className="text-xs leading-relaxed text-muted-foreground mt-0.5">
              {isPrivate ? t('visibilityPrivateDesc') : t('visibilityPublicDesc')}
            </span>
          </div>

          {/* Access Password */}
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${idPrefix}-password`} className={labelClassName}>
              <KeyRound className="size-3.5 text-muted-foreground" />
              <span>{t('passwordLabel')}</span>
            </Label>
            <div className="relative flex items-center">
              <Input
                id={`${idPrefix}-password`}
                name="password"
                type="text"
                maxLength={64}
                value={password}
                onChange={(event) => setPassword?.(event.target.value)}
                placeholder={t('passwordPlaceholder')}
                className={cn(inputClassName, "pr-10 sm:pr-32 font-mono tracking-wider")}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setPassword?.(generateTournamentPassword())}
                className="absolute right-1.5 h-8 px-2.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/40 gap-1.5 rounded-lg transition-colors cursor-pointer"
                title={t('regeneratePassword')}
                aria-label={t('regeneratePassword')}
              >
                <RotateCcw className="size-3.5" />
                <span className="hidden sm:inline">{t('regeneratePassword')}</span>
              </Button>
            </div>
            <span className="text-xs leading-relaxed text-muted-foreground">{t('passwordHelp')}</span>
          </div>

          {/* Require Password for Registration Segmented Switch */}
          {setRequirePasswordForRegistration && (
            <div className="flex flex-col gap-2">
              <input
                type="hidden"
                name="require_password_for_registration"
                value={requirePasswordForRegistration ? 'true' : 'false'}
              />
              <Label className={labelClassName}>
                <KeyRound className="size-3.5 text-muted-foreground" />
                <span>{t('requirePasswordForRegistrationLabel')}</span>
              </Label>

              <div className="grid grid-cols-2 gap-2 w-full">
                <button
                  type="button"
                  onClick={() => setRequirePasswordForRegistration(false)}
                  className={cn(
                    "flex items-center justify-center text-center gap-2 min-h-10 py-2 px-3 rounded-xl border text-xs sm:text-sm font-medium leading-tight transition-all cursor-pointer w-full",
                    !requirePasswordForRegistration
                      ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                      : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
                  )}
                >
                  <span className="line-clamp-2">{t('requirePasswordForRegistrationOff')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRequirePasswordForRegistration(true)}
                  className={cn(
                    "flex items-center justify-center text-center gap-2 min-h-10 py-2 px-3 rounded-xl border text-xs sm:text-sm font-medium leading-tight transition-all cursor-pointer w-full",
                    requirePasswordForRegistration
                      ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                      : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
                  )}
                >
                  <Lock className="size-3.5 shrink-0" />
                  <span className="line-clamp-2">{t('requirePasswordForRegistrationOn')}</span>
                </button>
              </div>

              <span className="text-xs leading-relaxed text-muted-foreground mt-0.5">
                {requirePasswordForRegistration
                  ? t('requirePasswordForRegistrationOnDesc')
                  : t('requirePasswordForRegistrationOffDesc')}
              </span>
            </div>
          )}

          {/* Entry Fee Requirement Segmented Switch */}
          {setRequiresFee && (
            <div className="flex flex-col gap-2">
              <input
                type="hidden"
                name="requires_fee"
                value={requiresFee ? 'true' : 'false'}
              />
              <Label className={labelClassName}>
                <Banknote className="size-3.5 text-muted-foreground" />
                <span>{t('requiresFeeLabel')}</span>
              </Label>

              <div className="grid grid-cols-2 gap-2 w-full">
                <button
                  type="button"
                  onClick={() => setRequiresFee(true)}
                  className={cn(
                    "flex items-center justify-center text-center gap-2 min-h-10 py-2 px-3 rounded-xl border text-xs sm:text-sm font-medium leading-tight transition-all cursor-pointer w-full",
                    requiresFee
                      ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                      : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
                  )}
                >
                  <Banknote className="size-3.5 shrink-0" />
                  <span className="line-clamp-2">{t('requiresFeeOn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRequiresFee(false)}
                  className={cn(
                    "flex items-center justify-center text-center gap-2 min-h-10 py-2 px-3 rounded-xl border text-xs sm:text-sm font-medium leading-tight transition-all cursor-pointer w-full",
                    !requiresFee
                      ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                      : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
                  )}
                >
                  <Ban className="size-3.5 shrink-0" />
                  <span className="line-clamp-2">{t('requiresFeeOff')}</span>
                </button>
              </div>

              <span className="text-xs leading-relaxed text-muted-foreground mt-0.5">
                {requiresFee
                  ? t('requiresFeeOnDesc')
                  : t('requiresFeeOffDesc')}
              </span>

              {requiresFee && (
                <div className="flex flex-col gap-1.5 mt-1">
                  <div className="flex items-center justify-between">
                    <Label htmlFor={`${idPrefix}-entry-fee-amount`} className="text-xs font-semibold text-foreground">
                      {t('entryFeeAmountLabel')}
                    </Label>
                    <span className="text-[11px] text-muted-foreground">
                      {t('entryFeeAmountOptionalHint')}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
                    <Input
                      id={`${idPrefix}-entry-fee-amount`}
                      name="entry_fee_amount"
                      type="text"
                      placeholder={t('entryFeeAmountPlaceholder')}
                      value={entryFeeAmount}
                      onChange={(e) => setEntryFeeAmount?.(e.target.value)}
                      className="h-8 w-28 sm:w-32 rounded-xl bg-card border-border/70 hover:border-border text-foreground shadow-xs text-xs font-mono focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors shrink-0"
                    />

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {['10 zł', '20 zł', '30 zł', '50 zł'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setEntryFeeAmount?.(entryFeeAmount === preset ? '' : preset)}
                          className={cn(
                            "h-8 px-2.5 rounded-xl border text-xs font-mono font-medium transition-all cursor-pointer shrink-0",
                            entryFeeAmount === preset
                              ? "bg-card text-foreground font-bold shadow-xs border-border/60"
                              : "border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
                          )}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Group Referees Segmented Switch */}
          {setHasGroupReferees && (
            <div className="flex flex-col gap-2">
              <input type="hidden" name="has_group_referees" value={hasGroupReferees ? 'true' : 'false'} />
              <Label className={labelClassName}>
                <span>
                  {bracketType === 'groups' || bracketType === 'round_robin'
                    ? t('groupRefereesLabel')
                    : t('refereesLabel')}
                </span>
              </Label>

              <div className="grid grid-cols-2 gap-2 w-full">
                <button
                  type="button"
                  onClick={() => setHasGroupReferees(true)}
                  className={cn(
                    "flex items-center justify-center text-center gap-2 min-h-10 py-2 px-3 rounded-xl border text-xs sm:text-sm font-medium leading-tight transition-all cursor-pointer w-full",
                    hasGroupReferees
                      ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                      : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
                  )}
                >
                  <span className="line-clamp-2">{t('groupRefereesEnabled')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHasGroupReferees(false)}
                  className={cn(
                    "flex items-center justify-center text-center gap-2 min-h-10 py-2 px-3 rounded-xl border text-xs sm:text-sm font-medium leading-tight transition-all cursor-pointer w-full",
                    !hasGroupReferees
                      ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                      : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
                  )}
                >
                  <span className="line-clamp-2">{t('groupRefereesDisabled')}</span>
                </button>
              </div>

              <span className="text-xs leading-relaxed text-muted-foreground mt-0.5">
                {t('groupRefereesDesc')}
              </span>
            </div>
          )}

          {/* Doubles Throwing Rotation Mode */}
          {teamFormat === 'doubles' && (
            <div className="flex flex-col gap-2">
              <input type="hidden" name="doubles_rotation_mode" value={doublesRotationMode} />
              <Label className={labelClassName}>
                <RotateCcw className="size-3.5 text-muted-foreground" />
                <span>{t('doublesRotationLabel')}</span>
              </Label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                <button
                  type="button"
                  disabled={disabledFields.teamFormat}
                  onClick={() => setDoublesRotationMode?.('leg_reset')}
                  className={cn(
                    "flex flex-col items-start justify-center p-3 rounded-xl border text-left transition-all cursor-pointer w-full",
                    doublesRotationMode === 'leg_reset'
                      ? "bg-card text-foreground font-semibold shadow-xs border-border/70"
                      : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60",
                    disabledFields.teamFormat && "opacity-60 cursor-not-allowed"
                  )}
                >
                  <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    {t('doublesRotationWdf')}
                  </span>
                  <span className="text-[11px] text-muted-foreground mt-1 leading-snug">
                    {t('doublesRotationWdfDesc')}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={disabledFields.teamFormat}
                  onClick={() => setDoublesRotationMode?.('continuous')}
                  className={cn(
                    "flex flex-col items-start justify-center p-3 rounded-xl border text-left transition-all cursor-pointer w-full",
                    doublesRotationMode === 'continuous'
                      ? "bg-card text-foreground font-semibold shadow-xs border-border/70"
                      : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60",
                    disabledFields.teamFormat && "opacity-60 cursor-not-allowed"
                  )}
                >
                  <span className="text-xs font-semibold text-foreground">
                    {t('doublesRotationContinuous')}
                  </span>
                  <span className="text-[11px] text-muted-foreground mt-1 leading-snug">
                    {t('doublesRotationContinuousDesc')}
                  </span>
                </button>
              </div>

              <span className="text-xs leading-relaxed text-muted-foreground mt-0.5">
                {t('doublesRotationDesc')}
              </span>
            </div>
          )}

          {/* Registration Fields Editor */}
          {registrationFields && setRegistrationFields && (
            <RegistrationFieldsEditor
              fields={registrationFields}
              onChange={setRegistrationFields}
              t={t}
              locale={locale}
            />
          )}
        </div>
      )}
    </div>
  );
}

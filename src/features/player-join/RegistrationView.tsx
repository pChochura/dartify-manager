'use client';

import type { FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Loader2,
  AlertCircle,
  UserX,
  Lock,
  User,
  Users,
  Target,
  Flame,
  Tv,
  Trophy,
  Plus,
  Clock,
  Ban,
  Banknote,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { parseRegistrationFieldsJson } from '@/domain/tournament/registration-fields';
import { getCheckInWindowStatus } from '@/domain/tournament/schedule';
import type { Translator } from './model';
import type { PlayerRow, TournamentRow } from '@/types/rows';

interface Props {
  t: Translator;
  tournament: TournamentRow;
  players: PlayerRow[];
  modeLabel: string;
  nickname: string;
  password?: string;
  requiresPassword?: boolean;
  registrationData?: Record<string, string | number | boolean>;
  isJoining: boolean;
  joinError: string | null;
  isOpen: boolean;
  isInProgress: boolean;
  isCapacityFull: boolean;
  removedNotice: string | null;
  currentUser?: { id: string; nickname?: string | null } | null;
  isDoubles?: boolean;
  doublesRegMode?: 'pairs_only' | 'open_individuals';
  isSoloFreeAgent?: boolean;
  onIsSoloFreeAgentChange?: (value: boolean) => void;
  teamName?: string;
  onTeamNameChange?: (value: string) => void;
  teamPlayer1Name?: string;
  onTeamPlayer1NameChange?: (value: string) => void;
  teamPlayer2Name?: string;
  onTeamPlayer2NameChange?: (value: string) => void;
  onNicknameChange: (value: string) => void;
  onPasswordChange?: (value: string) => void;
  onRegistrationFieldChange?: (fieldId: string, value: string | number | boolean) => void;
  onSubmit: () => void;
  onDismissRemovedNotice: () => void;
}

/** Check-in screen shown to players who have not joined yet. */
export function RegistrationView({
  t,
  tournament,
  players,
  modeLabel,
  nickname,
  password = '',
  requiresPassword = false,
  registrationData = {},
  isJoining,
  joinError,
  isOpen,
  isInProgress,
  isCapacityFull,
  removedNotice,
  currentUser,
  isDoubles = false,
  doublesRegMode = 'pairs_only',
  isSoloFreeAgent = false,
  onIsSoloFreeAgentChange,
  teamName = '',
  onTeamNameChange,
  teamPlayer1Name = '',
  onTeamPlayer1NameChange,
  teamPlayer2Name = '',
  onTeamPlayer2NameChange,
  onNicknameChange,
  onPasswordChange,
  onRegistrationFieldChange,
  onSubmit,
  onDismissRemovedNotice,
}: Props) {
  const checkInStatus = getCheckInWindowStatus(tournament);
  const isCheckInClosed = checkInStatus === 'closed';
  const isLateAllowed = checkInStatus === 'late_allowed';

  const isNameValid = isDoubles
    ? isSoloFreeAgent
      ? (teamPlayer1Name || nickname).trim().length >= 2
      : teamPlayer1Name.trim().length >= 2 && teamPlayer2Name.trim().length >= 2
    : nickname.trim().length >= 2;

  const registrationFields = parseRegistrationFieldsJson(tournament.registration_fields);
  const hasMissingRequiredField = registrationFields.some((f) => {
    if (!f.required) return false;
    const val = registrationData[f.id];
    if (f.type === 'checkbox') return val !== true;
    return val === undefined || val === null || String(val).trim() === '';
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <div className="rounded-2xl sm:rounded-3xl border border-border/40 bg-card/20 backdrop-blur-[2px] shadow-xs overflow-hidden grid grid-cols-1 md:grid-cols-12">
      {/* Left Column (md:col-span-5): Tournament Info, Specs & Lobby Teaser */}
      <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-border/40 bg-card/10 p-5 sm:p-6 flex flex-col justify-between gap-6">
        <div className="flex flex-col gap-6">
          {/* Header */}
          <div className="flex flex-col gap-1">
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-foreground">
              {t('tournamentInfo')}
            </h2>
          </div>

          {/* Tournament Specifications (Sections with icons & dividers instead of nested boxes) */}
          <div className="flex flex-col divide-y divide-border/30">
            {/* Match Format */}
            <div className="py-3.5 first:pt-0 flex items-center gap-3.5">
              <Users className="size-5 text-muted-foreground shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('formatLabel') || 'Format'}
                </span>
                <span className="text-sm sm:text-base font-bold text-foreground truncate">
                  {tournament.team_format === 'doubles'
                    ? (t('formatDoubles') || 'Debel (2v2)')
                    : (t('formatSingles') || 'Singiel (1v1)')}
                </span>
              </div>
            </div>

            {/* Game Mode */}
            <div className="py-3.5 flex items-center gap-3.5">
              <Target className="size-5 text-muted-foreground shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('gameMode')}
                </span>
                <span className="text-sm sm:text-base font-bold text-foreground truncate">
                  {modeLabel}
                </span>
              </div>
            </div>

            {/* Match Length */}
            <div className="py-3.5 flex items-center gap-3.5">
              <Flame className="size-5 text-muted-foreground shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('matchLengthLabel')}
                </span>
                <span className="text-sm sm:text-base font-bold text-foreground truncate">
                  {t('matchLength', { count: tournament.legs_to_win })}
                </span>
              </div>
            </div>

            {/* Venue Boards */}
            <div className="py-3.5 flex items-center gap-3.5">
              <Tv className="size-5 text-muted-foreground shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('boardsLabel')}
                </span>
                <span className="text-sm sm:text-base font-bold text-foreground truncate">
                  {t('boards', { count: tournament.boards_count })}
                </span>
              </div>
            </div>

            {/* Entry Fee */}
            <div className="py-3.5 flex items-center gap-3.5">
              <Banknote className="size-5 text-muted-foreground shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('entryFeeLabel')}
                </span>
                <span className="text-sm sm:text-base font-bold text-foreground truncate">
                  {!(tournament.requires_fee ?? true)
                    ? t('freeEntry')
                    : tournament.entry_fee_amount?.trim()
                      ? tournament.entry_fee_amount.trim()
                      : t('feeRequired')}
                </span>
              </div>
            </div>

            {/* Group Refereeing (if enabled) */}
            {tournament.has_group_referees && (
              <div className="py-3.5 flex items-center gap-3.5">
                <div className="flex flex-col min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t('groupRefereeing')}
                  </span>
                  <span className="text-sm sm:text-base font-bold text-primary truncate">
                    {t('groupRefereeingActive')}
                  </span>
                </div>
              </div>
            )}

            {/* Entry Protection (if required) */}
            {requiresPassword && (
              <div className="py-3.5 last:pb-0 flex items-center gap-3.5">
                <Lock className="size-5 text-muted-foreground shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t('tournamentPasswordLabel')}
                  </span>
                  <span className="text-sm sm:text-base font-bold text-foreground truncate">
                    {t('passwordProtected')}
                  </span>
                </div>
              </div>
            )}

            {/* Check-in Deadline (if set) */}
            {tournament.check_in_deadline && (
              <div className="py-3.5 flex items-center gap-3.5">
                <Clock className="size-5 text-muted-foreground shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t('checkInDeadlineLabel')}
                  </span>
                  <span className="text-sm sm:text-base font-bold text-foreground font-mono truncate">
                    {new Date(tournament.check_in_deadline).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Players in Lobby Teaser */}
        {players.length > 0 && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('otherPlayers')}
              </span>
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                {players.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-[160px] overflow-y-auto stylized-scrollbar pr-1">
              {players.map((p, idx) => (
                <Link
                  key={p.id}
                  href={`/player/${p.user_id || p.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted/20 hover:bg-muted/40 border border-border/40 hover:border-primary/50 text-xs font-medium text-foreground hover:text-primary transition-all group"
                  title={p.nickname}
                >
                  <span className="text-[10px] text-muted-foreground font-mono">#{idx + 1}</span>
                  <span className="truncate max-w-[130px] group-hover:underline">{p.nickname}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right Column (md:col-span-7): Check-in Form */}
      <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-6">
        <div className="flex flex-col gap-5">
          {/* Form Header */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2.5">
              <Plus className="size-5 text-muted-foreground shrink-0" />
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                {t('pageTitle')}
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">
              {t('checkInSubtitle')}
            </p>
          </div>

          {/* Removal notice banner if dismissed player was booted */}
          {removedNotice && (
            <div className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <UserX className="size-4 shrink-0" />
                <span className="leading-relaxed">
                  {t('removedByOrganizerDesc', { name: removedNotice })}
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onDismissRemovedNotice()}
                className="h-7 text-xs px-2 text-destructive hover:bg-destructive/20 shrink-0 rounded-lg"
              >
                ✕
              </Button>
            </div>
          )}

          {!isOpen ? (
            <div className="p-8 my-auto rounded-xl border border-dashed border-border/60 bg-muted/20 text-center flex flex-col items-center justify-center gap-3">
              <AlertCircle className="size-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground font-semibold">
                {isInProgress ? t('statusInProgress') : t('statusClosed')}
              </p>
              {tournament.public_slug && (
                <Button asChild size="sm" className="h-9 px-4 rounded-xl font-bold text-xs bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm gap-2 mt-1">
                  <Link href={`/tournaments/${tournament.public_slug}`}>
                    <Trophy className="size-3.5" />
                    <span>{t('viewLiveTournamentBtn')}</span>
                  </Link>
                </Button>
              )}
            </div>
          ) : isCheckInClosed ? (
            <div className="p-8 my-auto rounded-xl border border-dashed border-border/60 bg-muted/20 text-center flex flex-col items-center justify-center gap-3">
              <Ban className="size-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground font-semibold">
                {t('statusCheckInClosed')}
              </p>
              {tournament.public_slug && (
                <Button asChild size="sm" className="h-9 px-4 rounded-xl font-bold text-xs bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm gap-2 mt-1">
                  <Link href={`/tournaments/${tournament.public_slug}`}>
                    <Trophy className="size-3.5" />
                    <span>{t('viewLiveTournamentBtn')}</span>
                  </Link>
                </Button>
              )}
            </div>
          ) : isCapacityFull ? (
            <div className="p-8 my-auto rounded-xl border border-dashed border-destructive/30 bg-destructive/10 text-center flex flex-col items-center justify-center gap-2.5">
              <AlertCircle className="size-8 text-destructive" />
              <p className="text-sm text-destructive font-semibold">
                {t('capacityFull', { max: tournament.max_players })}
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {isLateAllowed && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 dark:text-amber-400 text-xs flex items-center gap-2.5">
                  <Clock className="size-4 shrink-0" />
                  <span className="leading-relaxed">
                    {t('lateRegistrationWarning')}
                  </span>
                </div>
              )}
              {currentUser ? (
                <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <User className="size-4 text-muted-foreground shrink-0" />
                    <div className="flex flex-col">
                      <span className="font-bold text-foreground">
                        {t('loggedInAs', { name: currentUser.nickname || t('account') })}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {t('statsLinkedNotice')}
                      </span>
                    </div>
                  </div>
                </div>
              ) : null}

              {isDoubles ? (
                doublesRegMode === 'open_individuals' ? (
                  <div className="flex flex-col gap-3">
                    <div className="p-3.5 rounded-xl bg-primary/10 border border-primary/20 text-foreground text-xs flex items-center gap-2.5">
                      <Users className="size-4 shrink-0 text-muted-foreground" />
                      <span className="leading-relaxed">
                        {t('doublesRegModeIndividualsDesc') || 'Rejestracja indywidualna: Wszyscy gracze zostaną połączeni w pary deblowe przed rozpoczęciem turnieju.'}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2">
                      <label htmlFor="nickname" className="text-xs font-semibold text-foreground">
                        {t('nicknameLabel')} <span className="text-destructive">*</span>
                      </label>
                      <Input
                        id="nickname"
                        value={teamPlayer1Name || nickname}
                        onChange={(e) => {
                          onNicknameChange(e.target.value);
                          onTeamPlayer1NameChange?.(e.target.value);
                        }}
                        placeholder={t('nicknamePlaceholder')}
                        maxLength={30}
                        autoFocus
                        disabled={isJoining}
                        className="h-11 text-base sm:text-sm rounded-xl bg-background/40 border-border/70"
                      />
                      <span className="text-[11px] text-muted-foreground leading-normal">
                        {t('nicknameHelp')}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3.5">
                    {/* Unboxed Elevated Pill Switcher between Pair and Solo */}
                    <div className="grid grid-cols-2 gap-1.5 p-0 bg-transparent">
                      <button
                        type="button"
                        onClick={() => onIsSoloFreeAgentChange?.(false)}
                        className={cn(
                          'h-9 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all enabled:active:scale-[0.96]',
                          !isSoloFreeAgent
                            ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                            : 'border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                        )}
                      >
                        <Users className="size-3.5" />
                        <span>{t('doublesTeamTab') || 'Zgłoś parę'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onIsSoloFreeAgentChange?.(true)}
                        className={cn(
                          'h-9 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all enabled:active:scale-[0.96]',
                          isSoloFreeAgent
                            ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                            : 'border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                        )}
                      >
                        <User className="size-3.5" />
                        <span>{t('doublesSoloTab') || 'Zgłoś solo'}</span>
                      </button>
                    </div>

                    {isSoloFreeAgent ? (
                      <div className="flex flex-col gap-3">
                        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 dark:text-amber-400 text-xs flex items-center gap-2.5">
                          <AlertCircle className="size-4 shrink-0" />
                          <span className="leading-relaxed">
                            {t('soloFreeAgentNotice') || 'Zapisujesz się solo na turniej deblowy. Organizator lub inny gracz musi dobrać Cię w parę przed rozpoczęciem turnieju.'}
                          </span>
                        </div>

                        <div className="flex flex-col gap-2">
                          <label htmlFor="nickname" className="text-xs font-semibold text-foreground">
                            {t('nicknameLabel')} <span className="text-destructive">*</span>
                          </label>
                          <Input
                            id="nickname"
                            value={teamPlayer1Name || nickname}
                            onChange={(e) => {
                              onNicknameChange(e.target.value);
                              onTeamPlayer1NameChange?.(e.target.value);
                            }}
                            placeholder={t('nicknamePlaceholder')}
                            maxLength={30}
                            autoFocus
                            disabled={isJoining}
                            className="h-11 text-base sm:text-sm rounded-xl bg-background/40 border-border/70"
                          />
                          <span className="text-[11px] text-muted-foreground leading-normal">
                            {t('nicknameHelp')}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3">
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="team-name" className="text-xs font-semibold text-foreground">
                            {t('teamNameLabel') || 'Nazwa drużyny (opcjonalnie)'}
                          </label>
                          <Input
                            id="team-name"
                            value={teamName}
                            onChange={(e) => onTeamNameChange?.(e.target.value)}
                            placeholder={t('teamNamePlaceholder') || 'np. Orły (wygenerowana automatycznie jeśli puste)'}
                            maxLength={30}
                            disabled={isJoining}
                            className="h-11 text-base sm:text-sm rounded-xl bg-background/40 border-border/70"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="player1-name" className="text-xs font-semibold text-foreground">
                              {t('player1NameLabel') || 'Gracz 1 (prowadzący)'} <span className="text-destructive">*</span>
                            </label>
                            <Input
                              id="player1-name"
                              value={teamPlayer1Name}
                              onChange={(e) => {
                                onTeamPlayer1NameChange?.(e.target.value);
                                onNicknameChange(e.target.value);
                              }}
                              placeholder={t('nicknamePlaceholder')}
                              maxLength={30}
                              required
                              disabled={isJoining}
                              className="h-11 text-base sm:text-sm rounded-xl bg-background/40 border-border/70"
                            />
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="player2-name" className="text-xs font-semibold text-foreground">
                              {t('player2NameLabel') || 'Gracz 2 (drugi)'} <span className="text-destructive">*</span>
                            </label>
                            <Input
                              id="player2-name"
                              value={teamPlayer2Name}
                              onChange={(e) => onTeamPlayer2NameChange?.(e.target.value)}
                              placeholder={t('nicknamePlaceholder')}
                              maxLength={30}
                              required
                              disabled={isJoining}
                              className="h-11 text-base sm:text-sm rounded-xl bg-background/40 border-border/70"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )
              ) : (
                <div className="flex flex-col gap-2">
                  <label htmlFor="nickname" className="text-xs font-semibold text-foreground">
                    {t('nicknameLabel')} <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id="nickname"
                    value={nickname}
                    onChange={(e) => onNicknameChange(e.target.value)}
                    placeholder={t('nicknamePlaceholder')}
                    maxLength={30}
                    autoFocus
                    disabled={isJoining}
                    className="h-11 text-base sm:text-sm rounded-xl bg-background/40 border-border/70"
                  />
                  <span className="text-[11px] text-muted-foreground leading-normal">
                    {t('nicknameHelp')}
                  </span>
                </div>
              )}

              {requiresPassword && (
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="tournament-password"
                    className="text-xs font-semibold text-foreground flex items-center gap-1.5"
                  >
                    <Lock className="size-3.5 text-primary" />
                    <span>{t('tournamentPasswordLabel')}</span>
                    <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id="tournament-password"
                    type="password"
                    value={password}
                    onChange={(e) => onPasswordChange?.(e.target.value)}
                    placeholder={t('tournamentPasswordPlaceholder')}
                    maxLength={64}
                    disabled={isJoining}
                    className="h-11 text-base sm:text-sm rounded-xl bg-background/40 border-border/70 font-mono"
                  />
                  <span className="text-[11px] text-muted-foreground leading-normal">
                    {t('tournamentPasswordHelp')}
                  </span>
                </div>
              )}

              {/* Dynamic Custom Registration Fields */}
              {registrationFields.length > 0 && (
                <div className="flex flex-col gap-3.5">
                  <span className="text-xs font-bold text-foreground">
                    {t('additionalInfoTitle')}
                  </span>

                  {registrationFields.map((field) => {
                    const value = registrationData[field.id] ?? '';

                    if (field.type === 'checkbox') {
                      return (
                        <label
                          key={field.id}
                          className="flex items-center gap-3.5 p-3.5 rounded-xl border border-border/60 bg-muted/15 hover:bg-muted/25 cursor-pointer transition-colors"
                        >
                          <Checkbox
                            id={`field-${field.id}`}
                            checked={Boolean(value)}
                            onCheckedChange={(checked) =>
                              onRegistrationFieldChange?.(field.id, Boolean(checked))
                            }
                            disabled={isJoining}
                            className="rounded-full shrink-0"
                          />
                          <div className="flex flex-col select-none min-w-0">
                            <span className="text-xs font-semibold text-foreground leading-snug">
                              {field.label}{' '}
                              {field.required ? (
                                <span className="text-destructive">*</span>
                              ) : (
                                <span className="text-[11px] font-normal text-muted-foreground">
                                  ({t('optional')})
                                </span>
                              )}
                            </span>
                            {field.description && (
                              <span className="text-[11px] text-muted-foreground leading-normal pt-0.5">
                                {field.description}
                              </span>
                            )}
                          </div>
                        </label>
                      );
                    }

                    if (field.type === 'select') {
                      return (
                        <div key={field.id} className="flex flex-col gap-1.5">
                          <label
                            htmlFor={`field-${field.id}`}
                            className="text-xs font-semibold text-foreground flex items-center justify-between"
                          >
                            <span>
                              {field.label}{' '}
                              {field.required ? (
                                <span className="text-destructive">*</span>
                              ) : (
                                <span className="text-[11px] font-normal text-muted-foreground">
                                  ({t('optional')})
                                </span>
                              )}
                            </span>
                          </label>
                          <select
                            id={`field-${field.id}`}
                            value={String(value)}
                            onChange={(e) => onRegistrationFieldChange?.(field.id, e.target.value)}
                            disabled={isJoining}
                            className="flex h-11 w-full rounded-xl border border-border/70 bg-background/40 px-3.5 py-2 text-base sm:text-sm text-foreground outline-none focus:outline-none focus-visible:outline-none focus:border-primary focus-visible:border-primary focus:ring-1 focus:ring-primary/40 focus-visible:ring-1 focus-visible:ring-primary/40 focus:ring-offset-0 focus-visible:ring-offset-0"
                          >
                            <option value="">
                              -- {field.placeholder || t('selectOption')} --
                            </option>
                            {(field.options || []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                          {field.description && (
                            <span className="text-[11px] text-muted-foreground leading-normal">
                              {field.description}
                            </span>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div key={field.id} className="flex flex-col gap-1.5">
                        <label
                          htmlFor={`field-${field.id}`}
                          className="text-xs font-semibold text-foreground flex items-center justify-between"
                        >
                          <span>
                            {field.label}{' '}
                            {field.required ? (
                              <span className="text-destructive">*</span>
                            ) : (
                              <span className="text-[11px] font-normal text-muted-foreground">
                                ({t('optional')})
                              </span>
                            )}
                          </span>
                        </label>
                        <Input
                          id={`field-${field.id}`}
                          type={field.type}
                          value={String(value)}
                          onChange={(e) => onRegistrationFieldChange?.(field.id, e.target.value)}
                          placeholder={field.placeholder}
                          disabled={isJoining}
                          className="h-11 text-base sm:text-sm rounded-xl bg-background/40 border-border/70"
                        />
                        {field.description && (
                          <span className="text-[11px] text-muted-foreground leading-normal">
                            {field.description}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {joinError && (
                <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{joinError}</span>
                </div>
              )}

              <Button
                type="submit"
                size="lg"
                disabled={
                  isJoining ||
                  !isNameValid ||
                  (requiresPassword && password.trim().length === 0) ||
                  hasMissingRequiredField
                }
                className="rounded-xl h-11 text-sm font-bold bg-primary hover:bg-primary/90 text-white shadow-sm gap-2 mt-2"
              >
                {isJoining ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>{t('joining')}</span>
                  </>
                ) : (
                  <>
                    <span>{t('joinBtn')}</span>
                    <ArrowRight className="size-4 rtl:-scale-x-100" />
                  </>
                )}
              </Button>
            </form>
          )}
        </div>

        {!currentUser && (
          <div className="text-center text-xs text-muted-foreground">
            <span>{t('guestNotice')} </span>
            <Link
              href={`/auth/login?next=/join/${tournament.public_slug}`}
              className="font-semibold text-primary hover:underline"
            >
              {t('signInLink')}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

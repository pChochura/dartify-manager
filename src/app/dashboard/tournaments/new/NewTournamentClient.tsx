'use client';

import { useState, useRef, type SetStateAction } from 'react';
import Link from 'next/link';
import { createTournamentAction } from '../actions';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { TournamentStructureVisualizer } from '@/components/TournamentStructureVisualizer';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { TournamentConfigurationFields } from '@/components/TournamentConfigurationFields';
import { TournamentPhasesEditor } from '@/components/TournamentPhasesEditor';
import { InlineNotice } from '@/components/InlineNotice';
import type { AllocatedBoardInfo } from '@/components/VenueBoardSelector';
import {
  createDefaultTournamentPhases,
  recommendGroupCount,
  serializeTournamentPhases,
  type TournamentPhaseFormat,
} from '@/domain/tournament/phases';
import type { RegistrationFieldDefinition } from '@/domain/tournament/registration-fields';
import { generateTournamentPassword } from '@/domain/tournament/password';
import { fromDateTimeLocalString } from '@/domain/tournament/schedule';
import {
  Trophy,
  Loader2,
  ChevronDown,
  ChevronUp,
  Sliders,
  Target,
  Users,
  Layers,
  Calendar,
} from '@/components/icons';
import {
  TournamentDivisionsSection,
  type ExtraDivisionDraft,
} from '@/features/tournament-divisions/TournamentDivisionsSection';

interface NewTournamentClientProps {
  venueBoardsCount: number;
  allocatedBoards: AllocatedBoardInfo[];
}

export function NewTournamentClient({
  venueBoardsCount,
  allocatedBoards,
}: NewTournamentClientProps) {
  const t = useTranslations('Tournament');
  const tCommon = useTranslations('Common');

  const allocatedMap = new Map<number, AllocatedBoardInfo>();
  allocatedBoards.forEach((b) => allocatedMap.set(b.boardNumber, b));

  const maxAllocated = allocatedBoards.reduce((max, b) => Math.max(max, b.boardNumber), 0);
  const totalBoards = Math.max(venueBoardsCount, maxAllocated, 1);
  const freeBoardNumbers = Array.from({ length: totalBoards }, (_, i) => i + 1).filter((n) => !allocatedMap.has(n));

  // Default to selecting the first 2 free boards (or as many free as available)
  const initialSelected = freeBoardNumbers.slice(0, Math.min(2, freeBoardNumbers.length));

  const [name, setName] = useState('');
  const [gameMode, setGameMode] = useState('501');
  const [bracketType, setBracketType] = useState('single_elimination');
  const [selectedBoardNumbers, setSelectedBoardNumbers] = useState<number[]>(initialSelected);
  const [boardsCount, setBoardsCount] = useState<number>(initialSelected.length);
  const [maxPlayers, setMaxPlayers] = useState(16);
  const [legsToWin, setLegsToWin] = useState(2);
  const [isPrivate, setIsPrivate] = useState(false);
  const [password, setPassword] = useState(() => generateTournamentPassword());
  const [hasGroupReferees, setHasGroupReferees] = useState(true);
  const [registrationFields, setRegistrationFields] = useState<RegistrationFieldDefinition[]>([]);
  const [isScheduled, setIsScheduled] = useState(false);
  const [startsAt, setStartsAt] = useState('');
  const [checkInDeadline, setCheckInDeadline] = useState('');
  const [allowLateRegistration, setAllowLateRegistration] = useState(false);
  const [enableLuckyLoser, setEnableLuckyLoser] = useState(false);
  const [luckyLoserBoards, setLuckyLoserBoards] = useState<number[] | null>(null);
  const [extraDivisions, setExtraDivisions] = useState<ExtraDivisionDraft[]>([]);
  const [phases, setPhases] = useState(() =>
    createDefaultTournamentPhases('single_elimination', 16).map((phase) => ({
      ...phase,
      name: t(`brackets.${phase.format}`),
    }))
  );

  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const bottomErrorRef = useRef<HTMLDivElement>(null);

  const showError = (msg: string) => {
    setServerError(msg);
    setSubmitting(false);
    setTimeout(() => {
      bottomErrorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  };

  const updateMaxPlayers = (value: SetStateAction<number>) => {
    setMaxPlayers((current) => {
      const next = typeof value === 'function' ? value(current) : value;
      if (next !== current) {
        setPhases((currentPhases) =>
          currentPhases.map((phase) =>
            phase.format === 'groups' && phase.groupCount === recommendGroupCount(current)
              ? { ...phase, groupCount: recommendGroupCount(next) }
              : phase
          )
        );
      }
      return next;
    });
  };

  const updateGameMode = (value: SetStateAction<string>) => {
    setGameMode((current) => {
      const next = typeof value === 'function' ? value(current) : value;
      setPhases((currentPhases) =>
        currentPhases.map((phase) => ({ ...phase, gameMode: next }))
      );
      return next;
    });
  };

  const updateLegsToWin = (value: SetStateAction<number>) => {
    setLegsToWin((current) => {
      const next = typeof value === 'function' ? value(current) : value;
      setPhases((currentPhases) =>
        currentPhases.map((phase) => ({ ...phase, legsToWin: next }))
      );
      return next;
    });
  };

  const updateBracketType = (value: SetStateAction<string>) => {
    setBracketType((current) => {
      const next = typeof value === 'function' ? value(current) : value;
      if (next === current) return current;

      setPhases((prevPhases) => {
        const defaultPhases = createDefaultTournamentPhases(next as TournamentPhaseFormat, maxPlayers);
        return defaultPhases.map((phase, idx) => {
          const existingPhase = prevPhases[idx] || prevPhases[0];
          return {
            ...phase,
            name: t(`brackets.${phase.format}`),
            gameMode: existingPhase?.gameMode || gameMode || phase.gameMode,
            legsToWin: existingPhase?.legsToWin || legsToWin || phase.legsToWin,
          };
        });
      });
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError('');

    if (!name.trim()) {
      showError(t('nameRequired'));
      return;
    }

    if (selectedBoardNumbers.length === 0) {
      showError(t('venueBoards.minBoardsRequired'));
      return;
    }

    setSubmitting(true);
    const formData = new FormData();
    formData.append('name', name);
    formData.append('game_mode', gameMode);
    formData.append('bracket_type', bracketType);
    formData.append('boards_count', selectedBoardNumbers.length.toString());
    formData.append('board_numbers', JSON.stringify(selectedBoardNumbers));
    formData.append('max_players', maxPlayers.toString());
    formData.append('legs_to_win', legsToWin.toString());
    formData.append('is_private', isPrivate ? 'true' : 'false');
    if (password.trim()) {
      formData.append('password', password.trim());
    }
    formData.append('has_group_referees', hasGroupReferees ? 'true' : 'false');
    formData.append('phases', JSON.stringify(serializeTournamentPhases(phases)));
    formData.append('registration_fields', JSON.stringify(registrationFields));

    if (isScheduled && startsAt) {
      const parsedStartsAt = fromDateTimeLocalString(startsAt);
      if (parsedStartsAt) {
        formData.append('starts_at', parsedStartsAt);
      }
      if (checkInDeadline) {
        const parsedDeadline = fromDateTimeLocalString(checkInDeadline);
        if (parsedDeadline) {
          formData.append('check_in_deadline', parsedDeadline);
        }
      }
      formData.append('allow_late_registration', allowLateRegistration ? 'true' : 'false');
    }

    if (enableLuckyLoser) {
      formData.append('enable_lucky_loser', 'true');
      if (luckyLoserBoards && luckyLoserBoards.length > 0) {
        formData.append('lucky_loser_boards', JSON.stringify(luckyLoserBoards));
      }
    }
    if (extraDivisions.length > 0) {
      formData.append('divisions', JSON.stringify(extraDivisions));
    }
    if (enableLuckyLoser || extraDivisions.length > 0) {
      formData.append('division_name', 'Open');
    }
    formData.append('assigned_boards', JSON.stringify(selectedBoardNumbers));

    try {
      const res = await createTournamentAction(formData);
      if (res?.error) {
        showError(res.error);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) {
        return; // Redirecting to tournament page
      }
      showError('An unexpected error occurred. Please try again.');
    }
  };

  return (
    <AppFrame>
      <AppHeader
        backHref="/dashboard"
        backLabel={t('backToDashboard')}
        showPlayerNav={false}
        isAuthenticated={true}
      />

      {/* Main Content - Unboxed layout with responsive 2-column grid */}
      <PageContainer width="max-w-6xl" className="py-6 sm:py-8">
        {/* Unboxed Standalone Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-border/40">
          <div className="flex items-center gap-3">
            <Trophy className="size-6 text-muted-foreground shrink-0" />
            <div className="flex flex-col gap-0.5">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
                {t('createNewTitle')}
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {t('createNewSubtitle')}
              </p>
            </div>
          </div>
        </div>

        {serverError ? <InlineNotice className="mb-2">{serverError}</InlineNotice> : null}

        {/* 2-Column Grid: Left = Form & Controls, Right = Sticky Live Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column: Form */}
          <form onSubmit={handleSubmit} className="lg:col-span-7 flex flex-col gap-6">
            {/* Card 1: Tournament Identity & Format */}
            <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 sm:p-6 shadow-xs flex flex-col gap-6">
              <div className="flex items-center gap-2.5 pb-1 border-b border-border/40">
                <Target className="size-4 text-primary shrink-0" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                  {t('identitySectionTitle')}
                </h2>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('nameLabel')} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('namePlaceholder')}
                  required
                  className="h-12 text-base rounded-2xl bg-card border-border/70 hover:border-border text-foreground shadow-xs focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors"
                  autoFocus
                />
              </div>

              {/* Format Configuration */}
              <TournamentConfigurationFields
                mode="format"
                gameMode={gameMode}
                setGameMode={updateGameMode}
                bracketType={bracketType}
                setBracketType={updateBracketType}
                legsToWin={legsToWin}
                setLegsToWin={updateLegsToWin}
                idPrefix="new-tournament-format"
                t={t}
              />
            </div>

            {/* Card: Schedule & Check-in */}
            <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 sm:p-6 shadow-xs flex flex-col gap-5">
              <div className="flex items-center gap-2.5 pb-1 border-b border-border/40">
                <Calendar className="size-4 text-primary shrink-0" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                  {t('scheduleSectionTitle')}
                </h2>
              </div>

              <TournamentConfigurationFields
                mode="schedule"
                isScheduled={isScheduled}
                setIsScheduled={setIsScheduled}
                startsAt={startsAt}
                setStartsAt={setStartsAt}
                checkInDeadline={checkInDeadline}
                setCheckInDeadline={setCheckInDeadline}
                allowLateRegistration={allowLateRegistration}
                setAllowLateRegistration={setAllowLateRegistration}
                idPrefix="new-tournament-schedule"
                t={t}
              />
            </div>

            {/* Card 2: Capacity (Boards & Players) */}
            <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 sm:p-6 shadow-xs flex flex-col gap-5">
              <div className="flex items-center gap-2.5 pb-1 border-b border-border/40">
                <Users className="size-4 text-primary shrink-0" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                  {t('capacitySectionTitle')}
                </h2>
              </div>

              <TournamentConfigurationFields
                mode="capacity"
                boardsCount={boardsCount}
                setBoardsCount={setBoardsCount}
                venueBoardsCount={venueBoardsCount}
                allocatedBoards={allocatedBoards}
                selectedBoardNumbers={selectedBoardNumbers}
                setSelectedBoardNumbers={setSelectedBoardNumbers}
                maxPlayers={maxPlayers}
                setMaxPlayers={updateMaxPlayers}
                idPrefix="new-tournament-capacity"
                t={t}
              />
            </div>

            {/* Card 3: Tournament Divisions & Lucky Loser */}
            <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 sm:p-6 shadow-xs flex flex-col gap-5">
              <div className="flex items-center gap-2.5 pb-1 border-b border-border/40">
                <Layers className="size-4 text-primary shrink-0" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                  {t('divisionsSectionTitle')}
                </h2>
              </div>

              <TournamentDivisionsSection
                totalVenueBoards={totalBoards}
                enableLuckyLoser={enableLuckyLoser}
                setEnableLuckyLoser={setEnableLuckyLoser}
                luckyLoserBoards={luckyLoserBoards}
                setLuckyLoserBoards={setLuckyLoserBoards}
                extraDivisions={extraDivisions}
                setExtraDivisions={setExtraDivisions}
                mainAssignedBoards={selectedBoardNumbers}
                tTourn={t}
              />
            </div>

            {/* Section 2: Advanced Settings Card (Progressive Disclosure) */}
            <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 sm:p-6 shadow-xs flex flex-col gap-5">
              <button
                type="button"
                onClick={() => setIsAdvancedOpen(!isAdvancedOpen)}
                className="flex items-center justify-between gap-4 py-1 text-left group hover:opacity-90 transition-opacity cursor-pointer"
                aria-expanded={isAdvancedOpen}
              >
                <div className="flex items-center gap-3">
                  <Sliders className="size-5 text-muted-foreground group-hover:text-foreground shrink-0 transition-colors" />
                  <div className="flex flex-col">
                    <span className="text-sm font-bold text-foreground">
                      {t('advancedSettings')}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {t('advancedSettingsSubtitle')}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-semibold text-muted-foreground hidden sm:inline">
                    {isAdvancedOpen ? t('hideAdvanced') : t('showAdvanced')}
                  </span>
                  {isAdvancedOpen ? (
                    <ChevronUp className="size-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                  ) : (
                    <ChevronDown className="size-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                  )}
                </div>
              </button>

              {isAdvancedOpen && (
                <div className="flex flex-col gap-6 pt-4 border-t border-border/40">
                  <TournamentConfigurationFields
                    mode="advanced"
                    bracketType={bracketType}
                    isPrivate={isPrivate}
                    setIsPrivate={setIsPrivate}
                    password={password}
                    setPassword={setPassword}
                    hasGroupReferees={hasGroupReferees}
                    setHasGroupReferees={setHasGroupReferees}
                    registrationFields={registrationFields}
                    setRegistrationFields={setRegistrationFields}
                    idPrefix="new-tournament-adv"
                    t={t}
                  />

                  {/* Phases Editor */}
                  <TournamentPhasesEditor
                    unboxed
                    phases={phases}
                    setPhases={setPhases}
                    playerCount={maxPlayers}
                    baseGameMode={gameMode}
                    t={t}
                  />
                </div>
              )}
            </div>

            {/* Bottom inline error notice right above action buttons */}
            <div ref={bottomErrorRef} className="w-full">
              {serverError ? <InlineNotice className="w-full">{serverError}</InlineNotice> : null}
            </div>

            {/* Submit Action Buttons */}
            <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-2">
              <Button
                asChild
                variant="outline"
                size="lg"
                className="w-full sm:w-auto rounded-xl px-6 font-semibold enabled:active:scale-[0.97]"
              >
                <Link href="/dashboard">
                  {tCommon('cancel')}
                </Link>
              </Button>

              <Button
                type="submit"
                size="lg"
                disabled={submitting}
                className="w-full sm:w-auto rounded-xl px-8 font-bold shadow-xs gap-2 enabled:active:scale-[0.97]"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t('submitting')}
                  </>
                ) : (
                  <>
                    <Trophy className="w-4 h-4" />
                    {t('submitBtn')}
                  </>
                )}
              </Button>
            </div>
          </form>

          {/* Right Column: Sticky Live Bracket Preview */}
          <div className="lg:col-span-5 lg:sticky lg:top-20 flex flex-col gap-4">
            <TournamentStructureVisualizer
              sidebar
              playerCount={maxPlayers}
              boardsCount={selectedBoardNumbers.length}
              phases={phases}
              baseGameMode={gameMode}
              baseLegsToWin={legsToWin}
              tournamentHasGroupReferees={hasGroupReferees}
              t={t}
            />
          </div>
        </div>
      </PageContainer>
    </AppFrame>
  );
}

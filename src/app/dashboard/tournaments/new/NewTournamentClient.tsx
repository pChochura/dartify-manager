'use client';

import { useState, useRef, useEffect, type SetStateAction } from 'react';
import Link from 'next/link';
import { createTournamentAction } from '../actions';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { TournamentStructureVisualizer } from '@/components/TournamentStructureVisualizer';
import { AppFrame, AppHeader, PageContainer, PageHeader } from '@/components/AppLayout';
import { TournamentConfigurationFields } from '@/components/TournamentConfigurationFields';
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
  Layers,
  Calendar,
  FileText,
  Flame,
  Download,
} from '@/components/icons';
import {
  TournamentDivisionsSection,
  type ExtraDivisionDraft,
} from '@/features/tournament-divisions/TournamentDivisionsSection';
import { ImportWholeNakkaTournamentDialog } from '@/features/tournament-import-export/ImportWholeNakkaTournamentDialog';

import {
  TournamentLeagueSelector,
  type LeagueWithSeasonsOption,
} from '@/components/TournamentLeagueSelector';
import { TournamentClubSelector } from '@/components/TournamentClubSelector';
import type { Club } from '@/domain/club/types';

interface NewTournamentClientProps {
  venueBoardsCount: number;
  allocatedBoards: AllocatedBoardInfo[];
  leaguesWithSeasons?: LeagueWithSeasonsOption[];
  clubs?: Club[];
  initialName?: string;
  initialLeagueSeasonId?: string | null;
  initialMaxPlayers?: number;
}

export function NewTournamentClient({
  venueBoardsCount,
  allocatedBoards,
  leaguesWithSeasons = [],
  clubs = [],
  initialName = '',
  initialLeagueSeasonId = null,
  initialMaxPlayers = 16,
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

  const [name, setName] = useState(initialName);
  const [gameMode, setGameMode] = useState('501');
  const [bracketType, setBracketType] = useState('single_elimination');
  const [selectedBoardNumbers, setSelectedBoardNumbers] = useState<number[]>(initialSelected);
  const [boardsCount, setBoardsCount] = useState<number>(initialSelected.length);
  const [maxPlayers, setMaxPlayers] = useState(initialMaxPlayers);
  const [legsToWin, setLegsToWin] = useState(2);
  const [isPrivate, setIsPrivate] = useState(false);
  const [password, setPassword] = useState(() => generateTournamentPassword());
  const [requirePasswordForRegistration, setRequirePasswordForRegistration] = useState(false);
  const [requiresFee, setRequiresFee] = useState(true);
  const [entryFeeAmount, setEntryFeeAmount] = useState('');
  const [hasGroupReferees, setHasGroupReferees] = useState(true);
  const [registrationFields, setRegistrationFields] = useState<RegistrationFieldDefinition[]>([]);
  const [isScheduled, setIsScheduled] = useState(false);
  const [startsAt, setStartsAt] = useState('');
  const [checkInDeadline, setCheckInDeadline] = useState('');
  const [allowLateRegistration, setAllowLateRegistration] = useState(false);
  const [enableLuckyLoser, setEnableLuckyLoser] = useState(false);
  const [luckyLoserBoards, setLuckyLoserBoards] = useState<number[] | null>(null);
  const [luckyLoserRequiresFee, setLuckyLoserRequiresFee] = useState(false);
  const [luckyLoserEntryFeeAmount, setLuckyLoserEntryFeeAmount] = useState('');
  const [extraDivisions, setExtraDivisions] = useState<ExtraDivisionDraft[]>([]);
  const [leagueSeasonId, setLeagueSeasonId] = useState<string | null>(initialLeagueSeasonId);
  const [clubId, setClubId] = useState<string | null>(() => (clubs.length === 1 ? clubs[0].id : null));
  const [roundNumber, setRoundNumber] = useState<number | null>(null);
  const [maxTurnsPerLeg, setMaxTurnsPerLeg] = useState<number | null>(15);
  const [whoStartsResolver, setWhoStartsResolver] = useState<boolean>(true);
  const [askDartsAtDouble, setAskDartsAtDouble] = useState<boolean>(false);
  const [teamFormat, setTeamFormat] = useState<'singles' | 'doubles'>('singles');
  const [doublesRegistrationMode, setDoublesRegistrationMode] = useState<'pairs_only' | 'open_individuals'>('pairs_only');
  const [doublesRotationMode, setDoublesRotationMode] = useState<'leg_reset' | 'continuous'>('leg_reset');
  const [phases, setPhases] = useState(() =>
    createDefaultTournamentPhases('single_elimination', 16).map((phase) => ({
      ...phase,
      name: t(`brackets.${phase.format}`),
    }))
  );

  const [draftRestored, setDraftRestored] = useState(false);
  const DRAFT_KEY = 'dartify_new_tournament_draft_v1';

  // Restore draft from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (draft && typeof draft === 'object') {
        if (draft.name) setName(draft.name);
        if (draft.gameMode) setGameMode(draft.gameMode);
        if (draft.bracketType) setBracketType(draft.bracketType);
        if (Array.isArray(draft.selectedBoardNumbers) && draft.selectedBoardNumbers.length > 0) {
          setSelectedBoardNumbers(draft.selectedBoardNumbers);
          setBoardsCount(draft.selectedBoardNumbers.length);
        }
        if (draft.maxPlayers) setMaxPlayers(draft.maxPlayers);
        if (draft.legsToWin) setLegsToWin(draft.legsToWin);
        if (typeof draft.isPrivate === 'boolean') setIsPrivate(draft.isPrivate);
        if (draft.password) setPassword(draft.password);
        if (typeof draft.requirePasswordForRegistration === 'boolean') {
          setRequirePasswordForRegistration(draft.requirePasswordForRegistration);
        }
        if (typeof draft.requiresFee === 'boolean') {
          setRequiresFee(draft.requiresFee);
        }
        if (typeof draft.entryFeeAmount === 'string') {
          setEntryFeeAmount(draft.entryFeeAmount);
        }
        if (typeof draft.hasGroupReferees === 'boolean') setHasGroupReferees(draft.hasGroupReferees);
        if (typeof draft.isScheduled === 'boolean') setIsScheduled(draft.isScheduled);
        if (draft.startsAt) setStartsAt(draft.startsAt);
        if (draft.checkInDeadline) setCheckInDeadline(draft.checkInDeadline);
        if (typeof draft.allowLateRegistration === 'boolean') setAllowLateRegistration(draft.allowLateRegistration);
        if (typeof draft.enableLuckyLoser === 'boolean') setEnableLuckyLoser(draft.enableLuckyLoser);
        if (Array.isArray(draft.luckyLoserBoards)) setLuckyLoserBoards(draft.luckyLoserBoards);
        if (typeof draft.luckyLoserRequiresFee === 'boolean') setLuckyLoserRequiresFee(draft.luckyLoserRequiresFee);
        if (typeof draft.luckyLoserEntryFeeAmount === 'string') setLuckyLoserEntryFeeAmount(draft.luckyLoserEntryFeeAmount);
        if (Array.isArray(draft.extraDivisions)) setExtraDivisions(draft.extraDivisions);
        if (typeof draft.maxTurnsPerLeg === 'number' || draft.maxTurnsPerLeg === null) setMaxTurnsPerLeg(draft.maxTurnsPerLeg);
        if (typeof draft.whoStartsResolver === 'boolean') setWhoStartsResolver(draft.whoStartsResolver);
        if (draft.teamFormat === 'singles' || draft.teamFormat === 'doubles') setTeamFormat(draft.teamFormat);
        if (draft.doublesRegistrationMode === 'pairs_only' || draft.doublesRegistrationMode === 'open_individuals') setDoublesRegistrationMode(draft.doublesRegistrationMode);
        if (draft.doublesRotationMode === 'leg_reset' || draft.doublesRotationMode === 'continuous') setDoublesRotationMode(draft.doublesRotationMode);
        if (Array.isArray(draft.phases) && draft.phases.length > 0) setPhases(draft.phases);
        if (Array.isArray(draft.registrationFields)) setRegistrationFields(draft.registrationFields);
        setDraftRestored(true);
      }
    } catch {
      // Ignore corrupted draft
    }
  }, []);

  // Auto-save draft changes to localStorage
  useEffect(() => {
    if (!name.trim() && gameMode === '501' && bracketType === 'single_elimination' && !isScheduled && !enableLuckyLoser && extraDivisions.length === 0) {
      return;
    }
    const timer = setTimeout(() => {
      try {
        const draft = {
          name,
          gameMode,
          bracketType,
          selectedBoardNumbers,
          boardsCount,
          maxPlayers,
          legsToWin,
          isPrivate,
          password,
          requirePasswordForRegistration,
          requiresFee,
          entryFeeAmount,
          hasGroupReferees,
          isScheduled,
          startsAt,
          checkInDeadline,
          allowLateRegistration,
          enableLuckyLoser,
          luckyLoserBoards,
          luckyLoserRequiresFee,
          luckyLoserEntryFeeAmount,
          extraDivisions,
          phases,
          registrationFields,
          maxTurnsPerLeg,
          whoStartsResolver,
          teamFormat,
          doublesRegistrationMode,
          doublesRotationMode,
          updatedAt: Date.now(),
        };
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      } catch {
        // Ignore storage errors
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [
    name,
    gameMode,
    bracketType,
    selectedBoardNumbers,
    boardsCount,
    maxPlayers,
    legsToWin,
    isPrivate,
    password,
    requirePasswordForRegistration,
    requiresFee,
    entryFeeAmount,
    hasGroupReferees,
    isScheduled,
    startsAt,
    checkInDeadline,
    allowLateRegistration,
    enableLuckyLoser,
    luckyLoserBoards,
    luckyLoserRequiresFee,
    luckyLoserEntryFeeAmount,
    extraDivisions,
    phases,
    registrationFields,
    maxTurnsPerLeg,
    whoStartsResolver,
    teamFormat,
    doublesRegistrationMode,
    doublesRotationMode,
  ]);

  const handleDiscardDraft = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {}
    setName('');
    setGameMode('501');
    setBracketType('single_elimination');
    setSelectedBoardNumbers(initialSelected);
    setBoardsCount(initialSelected.length);
    setMaxPlayers(16);
    setLegsToWin(2);
    setIsPrivate(false);
    setPassword(generateTournamentPassword());
    setHasGroupReferees(true);
    setIsScheduled(false);
    setStartsAt('');
    setCheckInDeadline('');
    setAllowLateRegistration(false);
    setEnableLuckyLoser(false);
    setLuckyLoserBoards(null);
    setLuckyLoserRequiresFee(false);
    setLuckyLoserEntryFeeAmount('');
    setExtraDivisions([]);
    setPhases(
      createDefaultTournamentPhases('single_elimination', 16).map((phase) => ({
        ...phase,
        name: t(`brackets.${phase.format}`),
      }))
    );
    setRegistrationFields([]);
    setDraftRestored(false);
  };

  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [isNakkaImportOpen, setIsNakkaImportOpen] = useState(false);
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
            groupCount:
              existingPhase && (existingPhase.format === 'groups' || existingPhase.format === 'round_robin')
                ? existingPhase.groupCount
                : phase.groupCount,
            qualifiersPerGroup:
              existingPhase && (existingPhase.format === 'groups' || existingPhase.format === 'round_robin')
                ? existingPhase.qualifiersPerGroup
                : phase.qualifiersPerGroup,
            hasThirdPlaceMatch: existingPhase?.hasThirdPlaceMatch ?? phase.hasThirdPlaceMatch,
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
    formData.append('require_password_for_registration', requirePasswordForRegistration ? 'true' : 'false');
    formData.append('requires_fee', requiresFee ? 'true' : 'false');
    formData.append('entry_fee_amount', requiresFee ? entryFeeAmount.trim() : '');
    formData.append('has_group_referees', hasGroupReferees ? 'true' : 'false');
    formData.append('phases', JSON.stringify(serializeTournamentPhases(phases)));
    formData.append('registration_fields', JSON.stringify(registrationFields));
    formData.append('max_turns_per_leg', maxTurnsPerLeg !== null ? maxTurnsPerLeg.toString() : '');
    formData.append('who_starts_resolver', whoStartsResolver ? 'true' : 'false');
    formData.append('ask_darts_at_double', askDartsAtDouble ? 'true' : 'false');
    formData.append('team_format', teamFormat);
    formData.append('doubles_registration_mode', doublesRegistrationMode);
    formData.append('doubles_rotation_mode', doublesRotationMode);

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
      formData.append('lucky_loser_requires_fee', luckyLoserRequiresFee ? 'true' : 'false');
      formData.append('lucky_loser_entry_fee_amount', luckyLoserRequiresFee ? luckyLoserEntryFeeAmount.trim() : '');
    }
    if (clubId) formData.append('club_id', clubId);
    if (leagueSeasonId) {
      formData.append('league_season_id', leagueSeasonId);
      if (roundNumber) {
        formData.append('round_number', roundNumber.toString());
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
      } else {
        try {
          localStorage.removeItem(DRAFT_KEY);
        } catch {}
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) {
        try {
          localStorage.removeItem(DRAFT_KEY);
        } catch {}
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
        <PageHeader
          icon={<Trophy />}
          title={t('createNewTitle')}
          description={t('createNewSubtitle')}
          actions={
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsNakkaImportOpen(true)}
                className="rounded-xl h-9 px-3.5 font-semibold border-border/60 gap-1.5 shadow-2xs hover:bg-muted/40"
              >
                <Download className="size-3.5 text-primary" />
                <span>{t('importWholeNakka.button')}</span>
              </Button>
              <Button
                type="submit"
                form="tournament-create-form"
                size="sm"
                disabled={submitting}
                celebrateOnClick
                className="rounded-xl h-9 px-4 font-bold shadow-xs gap-1.5 enabled:active:scale-[0.97]"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{t('submitting')}</span>
                  </>
                ) : (
                  <>
                    <Trophy className="w-3.5 h-3.5" />
                    <span>{t('submitBtn')}</span>
                  </>
                )}
              </Button>
            </div>
          }
          divided
        />

        <ImportWholeNakkaTournamentDialog
          isOpen={isNakkaImportOpen}
          onClose={() => setIsNakkaImportOpen(false)}
        />

        {serverError ? <InlineNotice className="mb-2">{serverError}</InlineNotice> : null}

        {/* 2-Column Grid: Left = Form & Controls, Right = Sticky Live Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Column: Form */}
          <form id="tournament-create-form" onSubmit={handleSubmit} className="lg:col-span-7 flex flex-col gap-6">
            {draftRestored && (
              <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-primary/30 bg-primary/10 text-xs font-semibold text-foreground">
                <div className="flex items-center gap-2">
                  <FileText className="size-4 text-primary shrink-0" />
                  <span>{t('draftLoaded')}</span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleDiscardDraft}
                  className="h-auto p-0 text-xs font-bold text-destructive hover:underline hover:bg-transparent hover:text-destructive"
                >
                  {t('discardDraft')}
                </Button>
              </div>
            )}

            {/* Card 1: Tournament Identity & Format */}
            <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 sm:p-6 shadow-xs flex flex-col gap-6">
              <div className="flex items-center gap-2.5 pb-1 border-b border-border/40">
                <Target className="size-4 text-primary shrink-0" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                  {t('identitySectionTitle')}
                </h2>
              </div>

              <Field
                label={
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t('nameLabel')} <span className="text-destructive">*</span>
                  </span>
                }
              >
                {(c) => (
                  <Input
                    {...c}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('namePlaceholder')}
                    required
                    className="h-12 text-base rounded-2xl bg-card border-border/70 hover:border-border text-foreground shadow-xs focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors"
                    autoFocus
                  />
                )}
              </Field>

              {/* Format Configuration */}
              <TournamentConfigurationFields
                mode="format"
                gameMode={gameMode}
                setGameMode={updateGameMode}
                bracketType={bracketType}
                setBracketType={updateBracketType}
                maxPlayers={maxPlayers}
                setMaxPlayers={updateMaxPlayers}
                legsToWin={legsToWin}
                setLegsToWin={updateLegsToWin}
                phases={phases}
                setPhases={setPhases}
                maxTurnsPerLeg={maxTurnsPerLeg}
                setMaxTurnsPerLeg={setMaxTurnsPerLeg}
                whoStartsResolver={whoStartsResolver}
                setWhoStartsResolver={setWhoStartsResolver}
                askDartsAtDouble={askDartsAtDouble}
                setAskDartsAtDouble={setAskDartsAtDouble}
                hasGroupReferees={hasGroupReferees}
                setHasGroupReferees={setHasGroupReferees}
                teamFormat={teamFormat}
                setTeamFormat={setTeamFormat}
                doublesRegistrationMode={doublesRegistrationMode}
                setDoublesRegistrationMode={setDoublesRegistrationMode}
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

            <TournamentClubSelector clubs={clubs} clubId={clubId} setClubId={setClubId} />

            {/* Card: League Affiliation */}
            <TournamentLeagueSelector
              leaguesWithSeasons={leaguesWithSeasons}
              leagueSeasonId={leagueSeasonId}
              setLeagueSeasonId={setLeagueSeasonId}
              roundNumber={roundNumber}
              setRoundNumber={setRoundNumber}
              isTournamentPrivate={isPrivate}
            />

            {/* Card 2: Venue Boards */}
            <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 sm:p-6 shadow-xs flex flex-col gap-5">
              <div className="flex items-center gap-2.5 pb-1 border-b border-border/40">
                <Flame className="size-4 text-primary shrink-0" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                  {t('venueBoards.label')}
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
                totalVenueBoards={Math.max(totalBoards, ...selectedBoardNumbers)}
                enableLuckyLoser={enableLuckyLoser}
                setEnableLuckyLoser={setEnableLuckyLoser}
                luckyLoserBoards={luckyLoserBoards}
                setLuckyLoserBoards={setLuckyLoserBoards}
                luckyLoserRequiresFee={luckyLoserRequiresFee}
                setLuckyLoserRequiresFee={setLuckyLoserRequiresFee}
                luckyLoserEntryFeeAmount={luckyLoserEntryFeeAmount}
                setLuckyLoserEntryFeeAmount={setLuckyLoserEntryFeeAmount}
                extraDivisions={extraDivisions}
                setExtraDivisions={setExtraDivisions}
                mainAssignedBoards={selectedBoardNumbers}
                allocatedBoards={allocatedBoards}
                tTourn={t}
              />
            </div>

            {/* Section 2: Advanced Settings Card (Progressive Disclosure) */}
            <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 sm:p-6 shadow-xs flex flex-col gap-5 overflow-hidden">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsAdvancedOpen(!isAdvancedOpen)}
                className="h-auto p-0 flex items-center justify-between gap-4 py-1 text-left w-full hover:bg-transparent font-normal group whitespace-normal"
                aria-expanded={isAdvancedOpen}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Sliders className="size-5 text-muted-foreground group-hover:text-foreground shrink-0 transition-colors" />
                  <div className="flex flex-col min-w-0 text-left">
                    <span className="text-sm font-bold text-foreground">
                      {t('advancedSettings')}
                    </span>
                    <span className="text-xs text-muted-foreground leading-relaxed">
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
              </Button>

              {isAdvancedOpen && (
                <div className="flex flex-col gap-6 pt-4 border-t border-border/40">
                  <TournamentConfigurationFields
                    mode="advanced"
                    bracketType={bracketType}
                    isPrivate={isPrivate}
                    setIsPrivate={setIsPrivate}
                    password={password}
                    setPassword={setPassword}
                    requirePasswordForRegistration={requirePasswordForRegistration}
                    setRequirePasswordForRegistration={setRequirePasswordForRegistration}
                    requiresFee={requiresFee}
                    setRequiresFee={setRequiresFee}
                    entryFeeAmount={entryFeeAmount}
                    setEntryFeeAmount={setEntryFeeAmount}
                    teamFormat={teamFormat}
                    doublesRotationMode={doublesRotationMode}
                    setDoublesRotationMode={setDoublesRotationMode}
                    registrationFields={registrationFields}
                    setRegistrationFields={setRegistrationFields}
                    idPrefix="new-tournament-adv"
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
                celebrateOnClick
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
          <div className="lg:col-span-5 min-w-0">
            <div className="flex flex-col gap-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:stylized-scrollbar">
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
        </div>
      </PageContainer>
    </AppFrame>
  );
}

'use client';

import { useState, useRef, type SetStateAction } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  updateTournamentAction,
  deleteTournamentAction,
  updateLiveTournamentComprehensiveAction,
} from '../../actions';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { TournamentStructureVisualizer } from '@/components/TournamentStructureVisualizer';
import { TournamentConfigurationFields } from '@/components/TournamentConfigurationFields';
import { InlineNotice } from '@/components/InlineNotice';
import { PageHeader } from '@/components/AppLayout';
import {
  createDefaultTournamentPhases,
  parseTournamentPhases,
  recommendGroupCount,
  serializeTournamentPhases,
  type TournamentPhaseFormat,
} from '@/domain/tournament/phases';
import {
  parseRegistrationFieldsJson,
  type RegistrationFieldDefinition,
} from '@/domain/tournament/registration-fields';
import {
  toDateTimeLocalString,
  fromDateTimeLocalString,
  isTournamentScheduled,
} from '@/domain/tournament/schedule';
import { 
  Settings, 
  Loader2, 
  Trash2,
  ChevronDown,
  ChevronUp,
  Sliders,
  Target,
  AlertCircle,
  Calendar,
  Layers,
  Flame,
  Copy,
  Lock,
} from '@/components/icons';
import {
  TournamentDivisionsSection,
  type ExtraDivisionDraft,
} from '@/features/tournament-divisions/TournamentDivisionsSection';
import type { TournamentDivisionSummary } from '@/types/views';
import type { TournamentRow } from '@/types/rows';
import type { AllocatedBoardInfo } from '@/components/VenueBoardSelector';

import {
  TournamentLeagueSelector,
  type LeagueWithSeasonsOption,
} from '@/components/TournamentLeagueSelector';
import { TournamentClubSelector } from '@/components/TournamentClubSelector';
import type { Club } from '@/domain/club/types';

interface EditTournamentClientProps {
  tournament: TournamentRow;
  initialBoardNumbers: number[];
  venueBoardsCount: number;
  allocatedBoards: AllocatedBoardInfo[];
  divisions?: TournamentDivisionSummary[];
  isLive?: boolean;
  hasPlayedMatches?: boolean;
  currentPhaseIndex?: number;
  leaguesWithSeasons?: LeagueWithSeasonsOption[];
  clubs?: Club[];
  isClone?: boolean;
  clonedFromName?: string | null;
}

export function EditTournamentClient({
  tournament,
  initialBoardNumbers,
  venueBoardsCount,
  allocatedBoards,
  divisions = [],
  isLive = false,
  hasPlayedMatches = false,
  currentPhaseIndex = 0,
  leaguesWithSeasons = [],
  clubs = [],
  isClone = false,
  clonedFromName = null,
}: EditTournamentClientProps) {
  const router = useRouter();
  const t = useTranslations('Tournament');
  const tCommon = useTranslations('Common');

  const [name, setName] = useState(tournament.name);
  const [gameMode, setGameMode] = useState(tournament.game_mode);
  const [bracketType, setBracketType] = useState(tournament.bracket_type);
  const [selectedBoardNumbers, setSelectedBoardNumbers] = useState<number[]>(initialBoardNumbers);
  const [boardsCount, setBoardsCount] = useState<number>(initialBoardNumbers.length);
  const [maxPlayers, setMaxPlayers] = useState(tournament.max_players);
  const [legsToWin, setLegsToWin] = useState(tournament.legs_to_win);
  const [isPrivate, setIsPrivate] = useState(tournament.is_private);
  const [isDraft, setIsDraft] = useState(() => Boolean(tournament.is_draft));
  const [password, setPassword] = useState(tournament.password || '');
  const [requirePasswordForRegistration, setRequirePasswordForRegistration] = useState(
    tournament.require_password_for_registration ?? false
  );
  const [requiresFee, setRequiresFee] = useState(tournament.requires_fee ?? true);
  const [entryFeeAmount, setEntryFeeAmount] = useState(tournament.entry_fee_amount || '');
  const [hasGroupReferees, setHasGroupReferees] = useState(tournament.has_group_referees ?? true);
  const [registrationFields, setRegistrationFields] = useState<RegistrationFieldDefinition[]>(() =>
    parseRegistrationFieldsJson(tournament.registration_fields)
  );
  const [isScheduled, setIsScheduled] = useState(() => isTournamentScheduled(tournament.starts_at));
  const [startsAt, setStartsAt] = useState(() =>
    tournament.starts_at ? toDateTimeLocalString(tournament.starts_at) : ''
  );
  const [checkInDeadline, setCheckInDeadline] = useState(() =>
    tournament.check_in_deadline ? toDateTimeLocalString(tournament.check_in_deadline) : ''
  );
  const [allowLateRegistration, setAllowLateRegistration] = useState(
    () => tournament.allow_late_registration ?? false
  );

  const [clubId, setClubId] = useState<string | null>(() => tournament.club_id ?? null);
  const [leagueSeasonId, setLeagueSeasonId] = useState<string | null>(
    tournament.league_season_id || null
  );
  const [roundNumber, setRoundNumber] = useState<number | null>(
    tournament.round_number || null
  );

  const consolationDivision = divisions.find((d) => d.is_consolation);
  const [enableLuckyLoser, setEnableLuckyLoser] = useState(() => Boolean(consolationDivision));
  const [luckyLoserBoards, setLuckyLoserBoards] = useState<number[] | null>(
    () => consolationDivision?.assigned_boards ?? null
  );
  const [luckyLoserRequiresFee, setLuckyLoserRequiresFee] = useState(
    () => Boolean(consolationDivision?.requires_fee)
  );
  const [luckyLoserEntryFeeAmount, setLuckyLoserEntryFeeAmount] = useState(
    () => consolationDivision?.entry_fee_amount || ''
  );

  const siblingDivisions = divisions.filter(
    (d) => d.id !== tournament.id && !d.is_consolation
  );

  const [extraDivisions, setExtraDivisions] = useState<ExtraDivisionDraft[]>(() =>
    siblingDivisions.map((div) => ({
      id: div.id,
      name: div.division_name || div.name,
      gameMode: '501',
      bracketType: 'single_elimination',
      maxPlayers: div.max_players || 16,
      legsToWin: 2,
      assignedBoards: div.assigned_boards,
      phases: createDefaultTournamentPhases('single_elimination', div.max_players || 16).map((phase) => ({
        ...phase,
        name: t(`brackets.${phase.format}`),
      })),
    }))
  );

  const [maxTurnsPerLeg, setMaxTurnsPerLeg] = useState<number | null>(
    tournament.max_turns_per_leg ?? null
  );
  const [whoStartsResolver, setWhoStartsResolver] = useState<boolean>(
    tournament.who_starts_resolver ?? false
  );
  const [askDartsAtDouble, setAskDartsAtDouble] = useState<boolean>(
    tournament.ask_darts_at_double ?? false
  );
  const [teamFormat, setTeamFormat] = useState<'singles' | 'doubles'>(
    (tournament.team_format as 'singles' | 'doubles') ?? 'singles'
  );
  const [doublesRegistrationMode, setDoublesRegistrationMode] = useState<'pairs_only' | 'open_individuals'>(
    (tournament.doubles_registration_mode as 'pairs_only' | 'open_individuals') ?? 'pairs_only'
  );
  const [doublesRotationMode, setDoublesRotationMode] = useState<'leg_reset' | 'continuous'>(
    (tournament.doubles_rotation_mode as 'leg_reset' | 'continuous') ?? 'leg_reset'
  );

  const maxAllocated = allocatedBoards.reduce((max, b) => Math.max(max, b.boardNumber), 0);
  const maxSelected = selectedBoardNumbers.reduce((max, b) => Math.max(max, b), 0);
  const totalBoards = Math.max(venueBoardsCount, maxAllocated, maxSelected, 1);

  const [phases, setPhases] = useState(() => {
    const storedPhases = parseTournamentPhases(tournament.phases);
    return storedPhases.length
      ? storedPhases
      : createDefaultTournamentPhases(tournament.bracket_type as TournamentPhaseFormat, tournament.max_players)
        .map((phase) => ({ ...phase, name: t(`brackets.${phase.format}`) }));
  });

  const [isAdvancedOpen, setIsAdvancedOpen] = useState(() => {
    return registrationFields.length > 0 || phases.length > 1;
  });

  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showResetWarningDialog, setShowResetWarningDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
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
        setPhases((currentPhases) => currentPhases.map((phase) =>
          phase.format === 'groups' && phase.groupCount === recommendGroupCount(current)
            ? { ...phase, groupCount: recommendGroupCount(next) }
            : phase
        ));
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
            hasThirdPlaceMatch: existingPhase?.hasThirdPlaceMatch ?? phase.hasThirdPlaceMatch,
          };
        });
      });
      return next;
    });
  };

  const handleDelete = async () => {
    setServerError('');
    setIsDeleting(true);
    try {
      const res = await deleteTournamentAction(tournament.id);
      if (res?.error) {
        setServerError(res.error);
        setIsDeleting(false);
      } else {
        router.replace('/dashboard');
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) {
        return;
      }
      setServerError('Failed to delete tournament.');
      setIsDeleting(false);
    }
  };

  const executeLiveSave = async (resetActivePhaseMatches: boolean) => {
    setSubmitting(true);
    setServerError('');
    try {
      const res = await updateLiveTournamentComprehensiveAction(tournament.id, {
        name: name.trim(),
        gameMode,
        bracketType,
        maxPlayers,
        legsToWin,
        isPrivate,
        password: isPrivate ? (password.trim() || null) : null,
        requirePasswordForRegistration,
        requiresFee,
        entryFeeAmount: requiresFee ? entryFeeAmount.trim() : null,
        hasGroupReferees,
        phases,
        maxTurnsPerLeg,
        whoStartsResolver,
        resetActivePhaseMatches,
      });
      if (res?.error) {
        showError(res.error);
      } else {
        router.replace(`/dashboard/tournaments/${tournament.id}`);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) {
        return;
      }
      showError('An unexpected error occurred. Please try again.');
    } finally {
      setSubmitting(false);
      setShowResetWarningDialog(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError('');

    if (!name.trim()) {
      showError(t('nameRequired'));
      return;
    }

    if (isLive) {
      const originalPhases = parseTournamentPhases(tournament.phases);
      const activeOrig = originalPhases[currentPhaseIndex] || originalPhases[0];
      const activeCurr = phases[currentPhaseIndex] || phases[0];

      const structuralChanged =
        bracketType !== tournament.bracket_type ||
        maxPlayers !== tournament.max_players ||
        (activeOrig && (
          activeCurr.format !== activeOrig.format ||
          activeCurr.groupCount !== activeOrig.groupCount ||
          activeCurr.qualifiersPerGroup !== activeOrig.qualifiersPerGroup ||
          Boolean(activeCurr.extraQualifierForLargerGroups) !== Boolean(activeOrig.extraQualifierForLargerGroups)
        ));

      if (hasPlayedMatches && structuralChanged) {
        setShowResetWarningDialog(true);
        return;
      }

      await executeLiveSave(false);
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
    formData.append('is_draft', isDraft ? 'true' : 'false');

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

    formData.append('club_id', clubId ?? '');

    if (leagueSeasonId) {
      formData.append('league_season_id', leagueSeasonId);
      if (roundNumber) {
        formData.append('round_number', roundNumber.toString());
      }
    } else {
      formData.append('league_season_id', '');
      formData.append('round_number', '');
    }

    if (extraDivisions.length > 0) {
      formData.append('divisions', JSON.stringify(extraDivisions));
    }
    if (enableLuckyLoser) {
      formData.append('enable_lucky_loser', 'true');
      if (luckyLoserBoards && luckyLoserBoards.length > 0) {
        formData.append('lucky_loser_boards', JSON.stringify(luckyLoserBoards));
      }
      formData.append('lucky_loser_requires_fee', luckyLoserRequiresFee ? 'true' : 'false');
      formData.append('lucky_loser_entry_fee_amount', luckyLoserRequiresFee ? luckyLoserEntryFeeAmount.trim() : '');
    } else {
      formData.append('enable_lucky_loser', 'false');
    }

    try {
      const res = await updateTournamentAction(tournament.id, formData);
      if (res?.error) {
        showError(res.error);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) {
        return; // Redirecting to tournament overview
      }
      showError('An unexpected error occurred. Please try again.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<Settings />}
        title={t('editTitle')}
        badge={
          isClone ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/25 px-2.5 py-0.5 rounded-full">
              <Copy className="size-3 shrink-0" />
              <span>{t('cloneDraftBadge')}</span>
            </span>
          ) : undefined
        }
        description={t('editSubtitle')}
        actions={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowDeleteDialog(true)}
              className="text-xs font-semibold text-destructive hover:bg-destructive/10 hover:text-destructive gap-1.5 rounded-xl h-9 px-3 enabled:active:scale-[0.97]"
            >
              <Trash2 className="size-3.5" />
              <span>{t('deleteTournament')}</span>
            </Button>
            <Button
              type="submit"
              form="tournament-edit-form"
              size="sm"
              disabled={submitting}
              celebrateOnClick
              className="rounded-xl h-9 px-4 font-bold shadow-xs gap-1.5 enabled:active:scale-[0.97]"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{t('saving')}</span>
                </>
              ) : (
                <>
                  <Settings className="w-3.5 h-3.5" />
                  <span>{t('saveChanges')}</span>
                </>
              )}
            </Button>
          </div>
        }
        divided
      />

      {serverError ? <InlineNotice className="mb-2">{serverError}</InlineNotice> : null}

      {isClone && (
        <div className="rounded-2xl border border-primary/25 bg-primary/[0.06] p-4 sm:p-5 flex flex-col gap-3 text-xs sm:text-sm">
          <div className="flex items-start gap-3.5">
            <div className="p-2 rounded-xl bg-primary/10 text-primary shrink-0 mt-0.5">
              <Copy className="size-4" />
            </div>
            <div className="flex flex-col gap-1 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm text-foreground">
                  {t('cloneNoticeTitle')}
                </span>
                <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 rounded-full font-mono">
                  {t('cloneDraftBadge')}
                </span>
                {isDraft && (
                  <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1">
                    <Lock className="size-3" />
                    {t('hiddenFromPublicNotice')}
                  </span>
                )}
              </div>
              <p className="text-muted-foreground leading-relaxed text-xs sm:text-sm">
                {clonedFromName
                  ? t('cloneNoticeDescWithName', { name: clonedFromName })
                  : t('cloneNoticeDesc')}
              </p>
            </div>
          </div>

          <div className="pt-2.5 border-t border-primary/15 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex flex-col">
              <span className="font-bold text-xs text-foreground">{t('draftModeLabel')}</span>
              <span className="text-[11px] text-muted-foreground">{t('draftModeHelp')}</span>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-foreground px-3 py-1.5 rounded-xl border border-border/50 bg-background/60 hover:bg-background transition-colors select-none">
              <Checkbox
                checked={isDraft}
                onCheckedChange={(checked) => {
                  const nextDraft = Boolean(checked);
                  setIsDraft(nextDraft);
                  if (!nextDraft) {
                    setIsPrivate(false);
                  }
                }}
              />
              <span>{isDraft ? t('draftStatusDraft') : t('draftStatusPublished')}</span>
            </label>
          </div>
        </div>
      )}

      {isLive && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.08] p-4 text-xs flex items-start gap-3 text-amber-500 dark:text-amber-400">
          <AlertCircle className="size-5 shrink-0 mt-0.5" />
          <div className="flex flex-col gap-1">
            <span className="font-bold text-sm text-foreground">{t('liveEditNoticeTitle')}</span>
            <span className="text-muted-foreground leading-relaxed">{t('liveEditNoticeDesc')}</span>
            <span className="text-muted-foreground leading-relaxed font-semibold mt-0.5">{t('livePhaseEditNotice')}</span>
          </div>
        </div>
      )}

      {/* 2-Column Grid: Left = Form & Controls, Right = Sticky Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        {/* Left Column: Form */}
        <form id="tournament-edit-form" onSubmit={handleSubmit} className="lg:col-span-7 flex flex-col gap-6">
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
              disabledFields={isLive ? { bracketType: true, maxPlayers: true, teamFormat: true } : undefined}
              idPrefix="edit-tournament-format"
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
              disabledFields={isLive ? { schedule: true } : undefined}
              idPrefix="edit-tournament-schedule"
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

            {isLive ? (
              <div className="rounded-xl border border-border/40 bg-muted/10 p-3.5 text-xs text-muted-foreground leading-relaxed flex items-start gap-2.5">
                <AlertCircle className="size-4 text-muted-foreground shrink-0 mt-0.5" />
                <span>{t('boardsManagedInMonitor')}</span>
              </div>
            ) : null}

            <TournamentConfigurationFields
              mode="capacity"
              boardsCount={boardsCount}
              setBoardsCount={setBoardsCount}
              venueBoardsCount={venueBoardsCount}
              allocatedBoards={allocatedBoards}
              selectedBoardNumbers={selectedBoardNumbers}
              setSelectedBoardNumbers={setSelectedBoardNumbers}
              disabledFields={isLive ? { boards: true } : undefined}
              idPrefix="edit-tournament-capacity"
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
                  disabledFields={isLive ? { bracketType: true, maxPlayers: true, teamFormat: true } : undefined}
                  registrationFields={registrationFields}
                  setRegistrationFields={setRegistrationFields}
                  idPrefix="edit-tournament-adv"
                  t={t}
                />
              </div>
            )}
          </div>

          {/* Bottom inline error notice right above action buttons */}
          <div ref={bottomErrorRef} className="w-full">
            {serverError ? <InlineNotice className="w-full">{serverError}</InlineNotice> : null}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-2">
            <Button
              asChild
              variant="outline"
              size="lg"
              className="w-full sm:w-auto rounded-xl px-6 font-semibold enabled:active:scale-[0.97]"
            >
              <Link href={`/dashboard/tournaments/${tournament.id}`}>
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
                  <span>{t('saving')}</span>
                </>
              ) : (
                <>
                  <Settings className="w-4 h-4" />
                  <span>{t('saveChanges')}</span>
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

      {/* Confirmation Dialog: Live Structural Changes Warning */}
      <Dialog open={showResetWarningDialog} onOpenChange={setShowResetWarningDialog}>
        <DialogContent size="sm">
          <DialogHeader
            icon={<AlertCircle className="size-5 text-amber-500 shrink-0" />}
            title={t('liveStructuralChangeTitle')}
            onClose={() => setShowResetWarningDialog(false)}
          />

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('liveStructuralChangeDesc')}
            </p>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submitting}
              onClick={() => setShowResetWarningDialog(false)}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={submitting}
              onClick={() => executeLiveSave(true)}
              className="gap-1.5"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('saving')}</span>
                </>
              ) : (
                <>
                  <AlertCircle className="size-4" />
                  <span>{t('liveStructuralChangeConfirm')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog: Delete Tournament Permanently */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent size="sm">
          <DialogHeader
            icon={<Trash2 className="size-5 text-destructive shrink-0" />}
            title={t('deleteTitle')}
            onClose={() => setShowDeleteDialog(false)}
          />

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('deleteDesc', { name: tournament.name })}
            </p>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeleting}
              onClick={() => setShowDeleteDialog(false)}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isDeleting}
              onClick={handleDelete}
              className="gap-1.5"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('deletingTournament')}</span>
                </>
              ) : (
                <>
                  <Trash2 className="size-4" />
                  <span>{t('deleteConfirm')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

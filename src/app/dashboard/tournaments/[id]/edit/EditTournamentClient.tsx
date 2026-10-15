'use client';

import { useState, type SetStateAction } from 'react';
import Link from 'next/link';
import { updateTournamentAction, deleteTournamentAction } from '../../actions';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import { TournamentStructureVisualizer } from '@/components/TournamentStructureVisualizer';
import { TournamentConfigurationFields } from '@/components/TournamentConfigurationFields';
import { TournamentPhasesEditor } from '@/components/TournamentPhasesEditor';
import { InlineNotice } from '@/components/InlineNotice';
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
  Settings, 
  Loader2, 
  Trash2,
  X,
  Sparkles,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
} from 'lucide-react';
import type { TournamentRow } from '@/types/rows';
import type { AllocatedBoardInfo } from '@/components/VenueBoardSelector';

interface EditTournamentClientProps {
  tournament: TournamentRow;
  initialBoardNumbers: number[];
  venueBoardsCount: number;
  allocatedBoards: AllocatedBoardInfo[];
}

export function EditTournamentClient({
  tournament,
  initialBoardNumbers,
  venueBoardsCount,
  allocatedBoards,
}: EditTournamentClientProps) {
  const t = useTranslations('Tournament');
  const tCommon = useTranslations('Common');

  const allocatedMap = new Map<number, AllocatedBoardInfo>();
  allocatedBoards.forEach((b) => allocatedMap.set(b.boardNumber, b));

  const maxAllocated = allocatedBoards.reduce((max, b) => Math.max(max, b.boardNumber), 0);
  const totalBoards = Math.max(venueBoardsCount, maxAllocated, ...initialBoardNumbers, 1);
  const freeBoardNumbers = Array.from({ length: totalBoards }, (_, i) => i + 1).filter((n) => !allocatedMap.has(n));

  const [name, setName] = useState(tournament.name);
  const [gameMode, setGameMode] = useState(tournament.game_mode);
  const [bracketType, setBracketType] = useState(tournament.bracket_type);
  const [selectedBoardNumbers, setSelectedBoardNumbers] = useState<number[]>(initialBoardNumbers);
  const [boardsCount, setBoardsCount] = useState<number>(initialBoardNumbers.length);
  const [maxPlayers, setMaxPlayers] = useState(tournament.max_players);
  const [legsToWin, setLegsToWin] = useState(tournament.legs_to_win);
  const [isPrivate, setIsPrivate] = useState(tournament.is_private);
  const [password, setPassword] = useState(tournament.password || '');
  const [hasGroupReferees, setHasGroupReferees] = useState(tournament.has_group_referees ?? true);
  const [registrationFields, setRegistrationFields] = useState<RegistrationFieldDefinition[]>(() =>
    parseRegistrationFieldsJson(tournament.registration_fields)
  );
  const [phases, setPhases] = useState(() => {
    const storedPhases = parseTournamentPhases(tournament.phases);
    return storedPhases.length
      ? storedPhases
      : createDefaultTournamentPhases(tournament.bracket_type as TournamentPhaseFormat, tournament.max_players)
        .map((phase) => ({ ...phase, name: t(`brackets.${phase.format}`) }));
  });

  const [isAdvancedOpen, setIsAdvancedOpen] = useState(() => {
    return registrationFields.length > 0 || !(tournament.has_group_referees ?? true) || phases.length > 1;
  });

  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleApplyPreset = (players: number, requestedBoards: number) => {
    updateMaxPlayers(players);
    const toSelect = freeBoardNumbers.slice(0, requestedBoards);
    setSelectedBoardNumbers(toSelect);
    setBoardsCount(toSelect.length);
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

  const updateBracketType = (value: SetStateAction<string>) => {
    setBracketType((current) => {
      const next = typeof value === 'function' ? value(current) : value;
      setPhases(createDefaultTournamentPhases(next as TournamentPhaseFormat, maxPlayers).map((phase) => ({
        ...phase,
        name: t(`brackets.${phase.format}`),
      })));
      return next;
    });
  };

  const handleDelete = async () => {
    setServerError('');
    setIsDeleting(true);
    try {
      await deleteTournamentAction(tournament.id);
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) {
        return;
      }
      setServerError('Failed to delete tournament.');
      setIsDeleting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError('');

    if (!name.trim()) {
      setServerError(t('nameRequired'));
      return;
    }

    if (selectedBoardNumbers.length === 0) {
      setServerError(t('venueBoards.minBoardsRequired'));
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

    try {
      const res = await updateTournamentAction(tournament.id, formData);
      if (res?.error) {
        setServerError(res.error);
        setSubmitting(false);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) {
        return; // Redirecting to tournament overview
      }
      setServerError('An unexpected error occurred. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Unboxed Standalone Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-border/40">
        <div className="flex items-center gap-3">
          <div className="size-11 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-xs shrink-0">
            <Settings className="size-5" />
          </div>
          <div className="flex flex-col gap-0.5">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
              {t('editTitle')}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t('editSubtitle')}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setShowDeleteDialog(true)}
          className="self-start sm:self-auto text-xs font-semibold text-destructive hover:bg-destructive/10 hover:text-destructive gap-1.5 rounded-xl h-9 px-3 enabled:active:scale-[0.97]"
        >
          <Trash2 className="size-3.5" />
          <span>{t('deleteTournament')}</span>
        </Button>
      </div>

      {serverError ? <InlineNotice className="mb-2">{serverError}</InlineNotice> : null}

      {/* 2-Column Grid: Left = Form & Controls, Right = Sticky Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Column: Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 flex flex-col gap-8">
          {/* Section 1: Tournament Name & Quick Presets */}
          <div className="flex flex-col gap-5">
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
                className="h-12 text-base rounded-2xl bg-background/50 border-border/60 focus-visible:border-primary"
                autoFocus
              />
            </div>

            {/* Quick Venue Presets (Unboxed, clean row) */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <Sparkles className="size-3.5 text-primary" />
                <span>{t('quickPresets')}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { p: 8, b: 2, label: t('presets.p8b2') },
                  { p: 16, b: 2, label: t('presets.p16b2') },
                  { p: 16, b: 4, label: t('presets.p16b4') },
                  { p: 32, b: 4, label: t('presets.p32b4') },
                ].map((preset) => {
                  const isActive = maxPlayers === preset.p && boardsCount === preset.b;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handleApplyPreset(preset.p, preset.b)}
                      className={`h-8 px-3 rounded-xl text-xs font-semibold border transition-all enabled:active:scale-[0.96] ${
                        isActive
                          ? 'bg-card text-foreground font-semibold shadow-xs border-border/50'
                          : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Hairline Divider */}
          <div className="border-t border-border/40" />

          {/* Section 2: Core Configuration */}
          <div className="flex flex-col gap-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
              {t('primarySettingsTitle')}
            </h2>

            <TournamentConfigurationFields
              mode="core"
              gameMode={gameMode}
              setGameMode={setGameMode}
              bracketType={bracketType}
              setBracketType={updateBracketType}
              boardsCount={boardsCount}
              setBoardsCount={setBoardsCount}
              venueBoardsCount={venueBoardsCount}
              allocatedBoards={allocatedBoards}
              selectedBoardNumbers={selectedBoardNumbers}
              setSelectedBoardNumbers={setSelectedBoardNumbers}
              maxPlayers={maxPlayers}
              setMaxPlayers={updateMaxPlayers}
              legsToWin={legsToWin}
              setLegsToWin={setLegsToWin}
              isPrivate={isPrivate}
              setIsPrivate={setIsPrivate}
              password={password}
              setPassword={setPassword}
              idPrefix="edit-tournament"
              t={t}
            />
          </div>

          {/* Hairline Divider */}
          <div className="border-t border-border/40" />

          {/* Section 3: Advanced Settings (Progressive Disclosure) */}
          <div className="flex flex-col gap-4">
            <button
              type="button"
              onClick={() => setIsAdvancedOpen(!isAdvancedOpen)}
              className="flex items-center justify-between gap-4 py-2 text-left group hover:opacity-90 transition-opacity"
              aria-expanded={isAdvancedOpen}
            >
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-xl bg-muted/40 border border-border/50 flex items-center justify-center text-muted-foreground group-hover:text-foreground group-hover:border-primary/40 transition-colors">
                  <SlidersHorizontal className="size-4" />
                </div>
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
                <div className="size-7 rounded-lg border border-border/40 bg-muted/20 flex items-center justify-center text-muted-foreground group-hover:text-foreground">
                  {isAdvancedOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                </div>
              </div>
            </button>

            {isAdvancedOpen && (
              <div className="flex flex-col gap-6 pt-2">
                <TournamentConfigurationFields
                  mode="advanced"
                  gameMode={gameMode}
                  setGameMode={setGameMode}
                  bracketType={bracketType}
                  setBracketType={updateBracketType}
                  boardsCount={boardsCount}
                  setBoardsCount={setBoardsCount}
                  maxPlayers={maxPlayers}
                  setMaxPlayers={updateMaxPlayers}
                  legsToWin={legsToWin}
                  setLegsToWin={setLegsToWin}
                  isPrivate={isPrivate}
                  setIsPrivate={setIsPrivate}
                  password={password}
                  setPassword={setPassword}
                  hasGroupReferees={hasGroupReferees}
                  setHasGroupReferees={setHasGroupReferees}
                  registrationFields={registrationFields}
                  setRegistrationFields={setRegistrationFields}
                  idPrefix="edit-tournament-adv"
                  t={t}
                />

                {/* Phases Editor */}
                <div className="pt-4 border-t border-border/40">
                  <TournamentPhasesEditor
                    unboxed
                    phases={phases}
                    setPhases={setPhases}
                    playerCount={maxPlayers}
                    baseGameMode={gameMode}
                    t={t}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Hairline Divider */}
          <div className="border-t border-border/40" />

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

      {/* Confirmation Dialog: Delete Tournament Permanently */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent
          showCloseButton={false}
          className="max-w-md w-full rounded-2xl sm:rounded-3xl border border-border/50 bg-card/40 backdrop-blur-xl shadow-2xl p-0 overflow-hidden flex flex-col min-h-0"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-border/40 bg-muted/5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 min-w-0 pr-2">
              <Trash2 className="size-5 text-destructive shrink-0" />
              <h3 className="font-extrabold text-base sm:text-lg text-destructive tracking-tight truncate">
                {t('deleteTitle')}
              </h3>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowDeleteDialog(false)}
              aria-label={tCommon('cancel')}
              className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground shrink-0"
            >
              <X className="size-5" />
            </Button>
          </div>

          <div className="p-5 flex flex-col gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('deleteDesc', { name: tournament.name })}
            </p>
          </div>

          <div className="p-4 sm:px-5 sm:py-3.5 border-t border-border/40 bg-muted/5 flex items-center justify-end gap-2.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isDeleting}
              onClick={() => setShowDeleteDialog(false)}
              className="h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={handleDelete}
              className="h-10 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>{t('deletingTournament')}</span>
                </>
              ) : (
                <>
                  <Trash2 className="size-3.5" />
                  <span>{t('deleteConfirm')}</span>
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

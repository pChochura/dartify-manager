'use client';

import { useState, type SetStateAction } from 'react';
import Link from 'next/link';
import { updateTournamentAction, deleteTournamentAction } from '../../actions';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { TournamentStructureVisualizer } from '@/components/TournamentStructureVisualizer';
import { TournamentConfigurationFields } from '@/components/TournamentConfigurationFields';
import { TournamentPhasesEditor } from '@/components/TournamentPhasesEditor';
import { InlineNotice } from '@/components/InlineNotice';
import { createDefaultTournamentPhases, parseTournamentPhases, recommendGroupCount, serializeTournamentPhases, type TournamentPhaseFormat } from '@/domain/tournament/phases';
import { parseRegistrationFieldsJson, type RegistrationFieldDefinition } from '@/domain/tournament/registration-fields';
import { 
  Settings, 
  Loader2, 
  Trash2
} from 'lucide-react';
import type { TournamentRow } from '@/types/rows';

interface EditTournamentClientProps {
  tournament: TournamentRow;
}

export function EditTournamentClient({ tournament }: EditTournamentClientProps) {
  const t = useTranslations('Tournament');
  const tCommon = useTranslations('Common');

  const [name, setName] = useState(tournament.name);
  const [gameMode, setGameMode] = useState(tournament.game_mode);
  const [bracketType, setBracketType] = useState(tournament.bracket_type);
  const [boardsCount, setBoardsCount] = useState(tournament.boards_count);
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

  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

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

    setSubmitting(true);
    const formData = new FormData();
    formData.append('name', name);
    formData.append('game_mode', gameMode);
    formData.append('bracket_type', bracketType);
    formData.append('boards_count', boardsCount.toString());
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
    <Card className="border-border/70 bg-card">
      <CardHeader className="gap-4 p-6 pb-4 sm:p-8 sm:pb-4">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-xs">
          <Settings className="w-6 h-6" />
        </div>

        <div className="flex flex-col gap-1.5">
          <CardTitle className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t('editTitle')}
          </CardTitle>
          <CardDescription className="text-sm">
            {t('editSubtitle')}
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="p-6 pt-2 sm:p-8 sm:pt-2">
        {serverError ? <InlineNotice className="mb-6">{serverError}</InlineNotice> : null}

        <form onSubmit={handleSubmit} className="flex flex-col gap-8">
          {/* Tournament Name */}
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
              className="h-12 text-base rounded-2xl bg-background/60"
              autoFocus
            />
          </div>

          <TournamentConfigurationFields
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
            idPrefix="edit-tournament"
            t={t}
          />

          <TournamentPhasesEditor
            phases={phases}
            setPhases={setPhases}
            playerCount={maxPlayers}
            baseGameMode={gameMode}
            t={t}
          />

          {/* Dynamic Interactive Tournament Structure Visualizer */}
          <TournamentStructureVisualizer
            playerCount={maxPlayers}
            boardsCount={boardsCount}
            phases={phases}
            baseGameMode={gameMode}
            baseLegsToWin={legsToWin}
            tournamentHasGroupReferees={hasGroupReferees}
            t={t}
          />

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-border/50">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowDeleteDialog(true)}
              className="text-xs text-destructive hover:bg-destructive/10 hover:text-destructive gap-1.5 rounded-xl w-full sm:w-auto"
            >
              <Trash2 className="w-4 h-4" />
              <span>{t('deleteTournament')}</span>
            </Button>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <Button
                asChild
                variant="outline"
                size="lg"
                className="flex-1 sm:flex-none rounded-xl px-6"
              >
                <Link href={`/dashboard/tournaments/${tournament.id}`}>
                  {tCommon('cancel')}
                </Link>
              </Button>

              <Button
                type="submit"
                size="lg"
                disabled={submitting}
                className="flex-1 sm:flex-none rounded-xl px-8 font-semibold shadow-md shadow-primary/20 gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t('saving')}
                  </>
                ) : (
                  <>
                    <Settings className="w-4 h-4" />
                    {t('saveChanges')}
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>

        {/* Confirmation Dialog: Delete Tournament Permanently */}
        <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <DialogContent className="max-w-md w-full min-w-0 overflow-x-hidden">
            <DialogHeader className="min-w-0">
              <DialogTitle className="flex items-center gap-2 text-base font-bold text-destructive min-w-0">
                <Trash2 className="w-5 h-5 shrink-0" />
                <span className="truncate">{t('deleteTitle')}</span>
              </DialogTitle>
              <DialogDescription className="text-xs leading-relaxed mt-2 text-muted-foreground break-words">
                {t('deleteDesc', { name: tournament.name })}
              </DialogDescription>
            </DialogHeader>

            <DialogFooter className="gap-2 sm:gap-0 mt-4">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isDeleting}
                onClick={() => setShowDeleteDialog(false)}
                className="rounded-xl text-xs"
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={isDeleting}
                onClick={handleDelete}
                className="rounded-xl text-xs gap-1.5"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{t('deletingTournament')}</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('deleteConfirm')}</span>
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

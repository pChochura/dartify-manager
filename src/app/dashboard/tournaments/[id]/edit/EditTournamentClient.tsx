'use client';

import { useState } from 'react';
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
import { BracketPreview } from '@/components/BracketPreview';
import { 
  Settings, 
  Layers, 
  Target, 
  Users, 
  Flame, 
  Loader2, 
  AlertCircle,
  Trash2
} from 'lucide-react';
import type { Database } from '@/types/database';

type TournamentRow = Database['public']['Tables']['tournaments']['Row'];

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

  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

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
    <Card className="border border-border/70 bg-card/50 backdrop-blur-md shadow-xl rounded-3xl">
      <CardHeader className="p-8 pb-4 gap-4">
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

      <CardContent className="p-8 pt-2">
        {serverError && (
          <div className="flex items-center gap-3 p-4 mb-6 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <p>{serverError}</p>
          </div>
        )}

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

          {/* 2-Column Grid of Settings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Game Mode */}
            <div className="flex flex-col gap-2">
              <Label htmlFor="game_mode" className="text-sm font-semibold flex items-center gap-1.5">
                <Target className="w-4 h-4 text-primary" />
                {t('gameModeLabel')}
              </Label>
              <select
                id="game_mode"
                value={gameMode}
                onChange={(e) => setGameMode(e.target.value)}
                className="flex h-11 w-full rounded-xl border border-input bg-background/50 px-3.5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-colors"
              >
                <option value="501">{t('modes.501')}</option>
                <option value="301">{t('modes.301')}</option>
                <option value="701">{t('modes.701')}</option>
                <option value="cricket">{t('modes.cricket')}</option>
              </select>
              <span className="text-xs text-muted-foreground">
                {t('gameModeDesc')}
              </span>
            </div>

            {/* Bracket Format */}
            <div className="flex flex-col gap-2">
              <Label htmlFor="bracket_type" className="text-sm font-semibold flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-primary" />
                {t('bracketTypeLabel')}
              </Label>
              <select
                id="bracket_type"
                value={bracketType}
                onChange={(e) => setBracketType(e.target.value)}
                className="flex h-11 w-full rounded-xl border border-input bg-background/50 px-3.5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-colors"
              >
                <option value="single_elimination">{t('brackets.single_elimination')}</option>
                <option value="double_elimination">{t('brackets.double_elimination')}</option>
                <option value="round_robin">{t('brackets.round_robin')}</option>
                <option value="groups">{t('brackets.groups')}</option>
              </select>
              <span className="text-xs text-muted-foreground">
                {t('bracketTypeDesc')}
              </span>
            </div>

            {/* Physical Boards Count */}
            <div className="flex flex-col gap-2">
              <Label htmlFor="boards_count" className="text-sm font-semibold flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-amber-500" />
                {t('boardsCountLabel')}
              </Label>
              <Input
                id="boards_count"
                type="number"
                min="1"
                max="16"
                value={boardsCount}
                onChange={(e) => setBoardsCount(parseInt(e.target.value, 10) || 1)}
                className="h-11 rounded-xl"
              />
              <span className="text-xs text-muted-foreground">
                {t('boardsCountDesc')}
              </span>
            </div>

            {/* Max Players - Flexible Number Input */}
            <div className="flex flex-col gap-2">
              <Label htmlFor="max_players" className="text-sm font-semibold flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-500" />
                {t('maxPlayersLabel')}
              </Label>
              <Input
                id="max_players"
                type="number"
                min="2"
                max="128"
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(parseInt(e.target.value, 10) || 2)}
                className="h-11 rounded-xl"
                placeholder={t('maxPlayersPlaceholder')}
              />
              <span className="text-xs text-muted-foreground">
                {t('maxPlayersDesc')}
              </span>
            </div>

            {/* Legs to Win */}
            <div className="flex flex-col gap-2 md:col-span-2">
              <Label htmlFor="legs_to_win" className="text-sm font-semibold">
                {t('legsToWinLabel')}
              </Label>
              <Input
                id="legs_to_win"
                type="number"
                min="1"
                max="10"
                value={legsToWin}
                onChange={(e) => setLegsToWin(parseInt(e.target.value, 10) || 1)}
                className="h-11 rounded-xl"
              />
              <span className="text-xs text-muted-foreground">
                {t('legsToWinDesc')}
              </span>
            </div>
          </div>

          {/* Dynamic Bracket & Bye Simulation Preview */}
          <BracketPreview playerCount={maxPlayers} />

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

'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import {
  RotateCcw,
  Trash2,
  Loader2,
  Users,
  Target,
  LayoutGrid,
  AlertCircle,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/EmptyState';
import { TournamentCard } from '@/components/TournamentCard';
import { TooltipGuide } from '@/components/ui/tooltip';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  restoreTournamentAction,
  permanentDeleteTournamentAction,
} from '@/app/dashboard/tournaments/actions';
import type { TournamentRow } from '@/types/rows';

interface Props {
  archivedTournaments: TournamentRow[];
}

export function ArchivedTournamentsSection({ archivedTournaments }: Props) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('Dashboard');
  const tTourn = useTranslations('Tournament');
  const tCommon = useTranslations('Common');

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<TournamentRow | null>(null);
  const [isDeletingPermanently, setIsDeletingPermanently] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const getModeLabel = (mode: string) => {
    switch (mode) {
      case '501': return tTourn('modes.501');
      case '301': return tTourn('modes.301');
      case '701': return tTourn('modes.701');
      case 'cricket': return tTourn('modes.cricket');
      default: return mode;
    }
  };

  const handleRestore = async (tournamentId: string) => {
    if (restoringId) return;
    setRestoringId(tournamentId);
    setActionError(null);
    try {
      const res = await restoreTournamentAction(tournamentId);
      if (res?.error) {
        setActionError(res.error);
      } else {
        router.refresh();
      }
    } catch {
      setActionError(t('trash.restoreError'));
    } finally {
      setRestoringId(null);
    }
  };

  const handlePermanentDelete = async () => {
    if (!permanentDeleteTarget || isDeletingPermanently) return;
    setIsDeletingPermanently(true);
    setActionError(null);
    try {
      const res = await permanentDeleteTournamentAction(permanentDeleteTarget.id);
      if (res?.error) {
        setActionError(res.error);
      } else {
        setPermanentDeleteTarget(null);
        router.refresh();
      }
    } catch {
      setActionError(t('trash.permanentDeleteError'));
    } finally {
      setIsDeletingPermanently(false);
    }
  };

  const calculateDaysRemaining = (deletedAtStr: string | null) => {
    if (!deletedAtStr) return 30;
    const deletedAt = new Date(deletedAtStr).getTime();
    const expiry = deletedAt + 30 * 24 * 60 * 60 * 1000;
    const diffDays = Math.ceil((expiry - Date.now()) / (1000 * 60 * 60 * 24));
    return Math.max(0, diffDays);
  };

  if (archivedTournaments.length === 0) {
    return (
      <EmptyState
        icon={<Trash2 className="size-6 text-muted-foreground" />}
        title={t('trash.emptyTitle')}
        description={t('trash.emptyDesc')}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {actionError && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl border border-destructive/40 bg-destructive/10 text-destructive text-xs">
          <AlertCircle className="size-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {archivedTournaments.map((tournament) => {
          const daysRemaining = calculateDaysRemaining(tournament.deleted_at);
          const deletedFormatted = tournament.deleted_at
            ? dateFormatter.format(new Date(tournament.deleted_at))
            : null;

          return (
            <TournamentCard
              key={tournament.id}
              title={
                <span className="font-bold text-base tracking-tight text-foreground">
                  {tournament.name}
                </span>
              }
              status={
                <Badge
                  variant="outline"
                  className="shrink-0 text-[11px] font-semibold text-destructive/80 bg-destructive/10 border-destructive/30 rounded-md px-2 py-0.5"
                >
                  {t('trash.deletedBadge')}
                </Badge>
              }
              identifier={
                deletedFormatted ? (
                  <span className="font-mono text-xs text-muted-foreground">
                    {deletedFormatted}
                  </span>
                ) : null
              }
              metadata={
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <Target className="size-3.5 text-muted-foreground" />
                    {getModeLabel(tournament.game_mode)}
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1.5">
                    <LayoutGrid className="size-3.5 text-muted-foreground" />
                    {tournament.boards_count} {t('boards')}
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="size-3.5 text-muted-foreground" />
                    {t('max')} {tournament.max_players}
                  </span>
                </>
              }
              actions={
                <>
                  {/* Secondary action on the LEFT: Delete permanently icon button with tooltip */}
                  <div className="flex items-center gap-1.5">
                    <TooltipGuide content={t('trash.deletePermanentlyBtn')}>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => setPermanentDeleteTarget(tournament)}
                        className="size-8 rounded-xl border-border/60 bg-card hover:bg-card hover:border-destructive/40 text-muted-foreground hover:text-destructive shadow-xs enabled:active:scale-[0.96]"
                        aria-label={t('trash.deletePermanentlyBtn')}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </TooltipGuide>
                  </div>

                  {/* Primary action on the RIGHT: Restore tournament */}
                  <Button
                    type="button"
                    size="sm"
                    disabled={restoringId === tournament.id}
                    onClick={() => handleRestore(tournament.id)}
                    className="rounded-xl font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
                  >
                    {restoringId === tournament.id ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="size-3.5" />
                    )}
                    <span>{t('trash.restoreBtn')}</span>
                  </Button>
                </>
              }
            >
              <div className="text-xs text-muted-foreground flex items-center gap-1.5 pt-0.5">
                <span className="font-mono text-amber-500/90 dark:text-amber-400 font-medium">
                  {t('trash.daysRemaining', { count: daysRemaining })}
                </span>
              </div>
            </TournamentCard>
          );
        })}
      </div>

      {/* Confirmation Dialog for Permanent Deletion */}
      <Dialog
        open={Boolean(permanentDeleteTarget)}
        onOpenChange={(open) => !open && setPermanentDeleteTarget(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => setPermanentDeleteTarget(null)}>
            <DialogTitle className="flex items-center gap-2.5 text-destructive">
              <Trash2 className="size-5 text-destructive shrink-0" />
              <span>{t('trash.confirmDeleteTitle')}</span>
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('trash.confirmDeleteDesc', { name: permanentDeleteTarget?.name ?? '' })}
            </p>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeletingPermanently}
              onClick={() => setPermanentDeleteTarget(null)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeletingPermanently}
              onClick={handlePermanentDelete}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {isDeletingPermanently ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Trash2 className="size-3.5" />
              )}
              <span>{t('trash.confirmDeleteAction')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

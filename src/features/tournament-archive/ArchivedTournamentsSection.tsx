'use client';

import React, { useState, useEffect } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  RotateCcw,
  Trash2,
  Loader2,
  Users,
  Calendar,
  AlertCircle,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { TournamentCard } from '@/components/TournamentCard';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  restoreTournamentAction,
  permanentDeleteTournamentAction,
} from '@/app/dashboard/tournaments/actions';
import { cn } from '@/lib/utils';
import type { TournamentRow } from '@/types/rows';

type ArchivedTournamentItem = TournamentRow & { players?: { count: number }[] };

interface Props {
  archivedTournaments: ArchivedTournamentItem[];
  onRestored?: (tournament: ArchivedTournamentItem) => void;
  onPermanentlyDeleted?: (tournamentId: string) => void;
}

export function ArchivedTournamentsSection({
  archivedTournaments,
  onRestored,
  onPermanentlyDeleted,
}: Props) {
  const locale = useLocale();
  const t = useTranslations('Dashboard');
  const tJoin = useTranslations('PlayerJoin');
  const tCommon = useTranslations('Common');

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
  });

  const [localArchived, setLocalArchived] = useState<ArchivedTournamentItem[]>(archivedTournaments);
  const [exitingIds, setExitingIds] = useState<Set<string>>(new Set());
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<TournamentRow | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setLocalArchived(archivedTournaments);
  }, [archivedTournaments]);

  const handleRestore = async (tournamentId: string) => {
    if (restoringId) return;
    const target = localArchived.find((t) => t.id === tournamentId);
    if (!target) return;

    setRestoringId(tournamentId);
    setActionError(null);

    // Optimistically animate out and notify parent
    setExitingIds((prev) => new Set(prev).add(tournamentId));
    setTimeout(() => {
      setLocalArchived((prev) => prev.filter((t) => t.id !== tournamentId));
      onRestored?.(target);
    }, 180);

    try {
      const res = await restoreTournamentAction(tournamentId);
      if (res?.error) {
        setLocalArchived((prev) => [target, ...prev]);
        setActionError(res.error);
      }
    } catch {
      setLocalArchived((prev) => [target, ...prev]);
      setActionError(t('trash.restoreError'));
    } finally {
      setRestoringId(null);
    }
  };

  const handlePermanentDelete = async () => {
    if (!permanentDeleteTarget) return;
    const target = permanentDeleteTarget;
    setPermanentDeleteTarget(null);
    setActionError(null);

    // Optimistically animate out and notify parent
    setExitingIds((prev) => new Set(prev).add(target.id));
    setTimeout(() => {
      setLocalArchived((prev) => prev.filter((t) => t.id !== target.id));
      onPermanentlyDeleted?.(target.id);
    }, 180);

    try {
      const res = await permanentDeleteTournamentAction(target.id);
      if (res?.error) {
        setLocalArchived((prev) => [target as ArchivedTournamentItem, ...prev]);
        setActionError(res.error);
      }
    } catch {
      setLocalArchived((prev) => [target as ArchivedTournamentItem, ...prev]);
      setActionError(t('trash.permanentDeleteError'));
    }
  };

  const calculateDaysRemaining = (deletedAtStr: string | null) => {
    if (!deletedAtStr) return 30;
    const deletedAt = new Date(deletedAtStr).getTime();
    const expiry = deletedAt + 30 * 24 * 60 * 60 * 1000;
    const diffDays = Math.ceil((expiry - Date.now()) / (1000 * 60 * 60 * 24));
    return Math.max(0, diffDays);
  };

  if (localArchived.length === 0) {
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
      {actionError && !permanentDeleteTarget && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl border border-destructive/40 bg-destructive/10 text-destructive text-xs">
          <AlertCircle className="size-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {localArchived.map((tournament) => {
          const daysRemaining = calculateDaysRemaining(tournament.deleted_at);
          const startsFormatted = tournament.starts_at
            ? dateFormatter.format(new Date(tournament.starts_at))
            : null;
          const playerCount =
            (tournament.players as unknown as { count: number }[])?.[0]?.count ?? 0;

          return (
            <div
              key={tournament.id}
              className={cn(
                'transition-all duration-200 ease-out origin-center flex flex-col h-full',
                exitingIds.has(tournament.id) && 'opacity-0 scale-95 pointer-events-none -translate-y-1'
              )}
            >
              <TournamentCard
                className="h-full"
                title={tournament.name}
                status={
                  <StatusBadge tone="danger">
                    {t('trash.deletedBadge')}
                  </StatusBadge>
                }
                metadata={
                  <div className="flex flex-col gap-2 w-full">
                    {startsFormatted ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-foreground/85 font-mono font-medium">
                        <Calendar className="size-3.5 text-muted-foreground/70 shrink-0" />
                        <span>{startsFormatted}</span>
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                      <Users className="size-3.5 text-muted-foreground/70 shrink-0" />
                      <span>
                        {tJoin('livePlayersCount', {
                          count: playerCount,
                          max: tournament.max_players,
                        })}
                      </span>
                    </span>
                  </div>
                }
                actions={
                  <>
                    {/* Secondary action on the LEFT: Delete permanently icon button with tooltip */}
                    <div className="flex items-center gap-1.5">
                      <IconButton
                        label={t('trash.deletePermanentlyBtn')}
                        size="sm"
                        onClick={() => {
                          setActionError(null);
                          setPermanentDeleteTarget(tournament);
                        }}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 />
                      </IconButton>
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
            </div>
          );
        })}
      </div>

      {/* Confirmation Dialog for Permanent Deletion */}
      <Dialog
        open={Boolean(permanentDeleteTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setPermanentDeleteTarget(null);
            setActionError(null);
          }
        }}
      >
        <DialogContent size="sm">
          <DialogHeader
            icon={<Trash2 className="size-5 text-destructive shrink-0" />}
            title={t('trash.confirmDeleteTitle')}
            onClose={() => {
              setPermanentDeleteTarget(null);
              setActionError(null);
            }}
          />

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('trash.confirmDeleteDesc', { name: permanentDeleteTarget?.name ?? '' })}
            </p>

            {actionError && (
              <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setPermanentDeleteTarget(null);
                setActionError(null);
              }}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="default"
              onClick={handlePermanentDelete}
              className="gap-1.5"
            >
              <Trash2 className="size-3.5" />
              <span>{t('trash.confirmDeleteAction')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

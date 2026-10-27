'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import {
  Trophy,
  Calendar,
  Banknote,
  QrCode,
  ExternalLink,
  Lock,
  Globe,
  Copy,
  Check,
  ArrowRight,
  Loader2,
  Trash2,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { StatusBadge, getTournamentStatusTone } from '@/components/StatusBadge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { deleteTournamentAction } from '@/app/dashboard/tournaments/actions';
import { TournamentVisibilityControl } from './TournamentVisibilityControl';
import type { TournamentRow } from '@/types/rows';

interface TournamentDetailsOverlayProps {
  tournament: TournamentRow;
  trigger?: React.ReactNode;
  createdFormatted?: string | null;
  showPassword?: boolean;
}

export function TournamentDetailsOverlay({
  tournament,
  trigger,
  createdFormatted,
  showPassword = false,
}: TournamentDetailsOverlayProps) {
  const t = useTranslations('Dashboard');
  const tTourn = useTranslations('Tournament');
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedPublic, setCopiedPublic] = useState(false);
  const [isPrivate, setIsPrivate] = useState(Boolean(tournament.is_private));
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const tCommon = useTranslations('Common');

  const handleDelete = async () => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await deleteTournamentAction(tournament.id);
      if (res?.error) {
        setDeleteError(res.error);
        setIsDeleting(false);
        return;
      }
      setConfirmDeleteOpen(false);
      setOpen(false);
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) return;
      setDeleteError(tTourn('deleteFailed'));
      setIsDeleting(false);
    }
  };

  const handleCopyLink = async () => {
    if (!tournament.public_slug) return;
    try {
      const joinUrl = `${window.location.origin}/join/${tournament.public_slug}`;
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleCopyPublicLink = async () => {
    if (!tournament.public_slug) return;
    try {
      const publicUrl = `${window.location.origin}/tournaments/${tournament.public_slug}`;
      await navigator.clipboard.writeText(publicUrl);
      setCopiedPublic(true);
      setTimeout(() => setCopiedPublic(false), 2000);
    } catch {
      setCopiedPublic(false);
    }
  };

  const getModeLabel = (mode: string) => {
    switch (mode) {
      case '501': return tTourn('modes.501');
      case '301': return tTourn('modes.301');
      case '701': return tTourn('modes.701');
      case 'cricket': return tTourn('modes.cricket');
      default: return mode;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'open': return tTourn('status.open');
      case 'in_progress': return tTourn('status.in_progress');
      case 'completed': return tTourn('status.completed');
      default: return status;
    }
  };

  return (
    <>
      {trigger && (
        <span
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          className="inline-flex cursor-pointer"
        >
          {trigger}
        </span>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          {/* Header */}
          <DialogHeader onClose={() => setOpen(false)}>
            <div className="flex items-center gap-2">
              <Trophy className="size-4 sm:size-5 text-muted-foreground shrink-0" />
              <DialogTitle>
                {tournament.name}
              </DialogTitle>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <StatusBadge
                tone={getTournamentStatusTone(tournament.status)}
                live={tournament.status === 'in_progress'}
              >
                {getStatusLabel(tournament.status)}
              </StatusBadge>
              {isPrivate ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                  <Lock className="size-3 shrink-0" />
                  <span>{tTourn('visibilityPrivate')}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                  <Globe className="size-3 shrink-0" />
                  <span>{tTourn('visibilityPublic')}</span>
                </span>
              )}
            </div>
          </DialogHeader>

          {/* Content: Structured with Divided Metrics & Cards */}
          <DialogBody className="px-4 py-5 sm:p-6 gap-3.5 sm:gap-5">
            {/* 1. Format & Capacity: 4-Column Divided Metric Strip */}
            <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 rounded-2xl border border-border/50 bg-card/25 overflow-hidden text-center min-w-0 w-full shadow-xs">
              <div className="p-3 sm:py-3.5 flex flex-col items-center justify-center gap-0.5 border-r border-b sm:border-b-0 border-border/40">
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                  {tTourn('gameModeLabel')}
                </span>
                <span className="font-mono font-bold text-sm text-foreground">
                  {getModeLabel(tournament.game_mode)}
                </span>
                <span className="text-[10px] text-muted-foreground truncate">
                  Double Out
                </span>
              </div>

              <div className="p-3 sm:py-3.5 flex flex-col items-center justify-center gap-0.5 border-b sm:border-b-0 sm:border-r border-border/40">
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                  {tTourn('matchLength')}
                </span>
                <span className="font-mono font-bold text-sm text-primary">
                  {tTourn('firstToLegs', { count: tournament.legs_to_win })}
                </span>
                <span className="text-[10px] text-muted-foreground truncate">
                  Race to {tournament.legs_to_win}
                </span>
              </div>

              <div className="p-3 sm:py-3.5 flex flex-col items-center justify-center gap-0.5 border-r border-border/40">
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                  {tTourn('boardsCountLabel')}
                </span>
                <span className="font-mono font-bold text-sm text-foreground">
                  {tournament.boards_count}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {t('boards')}
                </span>
              </div>

              <div className="p-3 sm:py-3.5 flex flex-col items-center justify-center gap-0.5">
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                  {tTourn('maxPlayersLabel')}
                </span>
                <span className="font-mono font-bold text-sm text-foreground">
                  {tournament.max_players}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {t('max')}
                </span>
              </div>
            </div>

            {/* 2. Rules & Access Row */}
            <div className="shrink-0 rounded-2xl border border-border/40 bg-muted/10 divide-y divide-border/30 overflow-hidden text-xs">
              {/* Referee Rules */}
              <div className="p-3 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
                <div className="flex items-center gap-2 text-muted-foreground min-w-0">
                  <span className="font-medium text-foreground">{tTourn('groupRefereesLabel')}</span>
                </div>
                <span className="text-left sm:text-right text-xs font-semibold text-muted-foreground shrink-0">
                  {tournament.has_group_referees ? tTourn('groupRefereesEnabled') : tTourn('groupRefereesDisabled')}
                </span>
              </div>

              {/* Registration Password Gate */}
              <div className="p-3 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
                <div className="flex items-center gap-2 text-muted-foreground min-w-0">
                  <span className="font-medium text-foreground">{tTourn('requirePasswordForRegistrationLabel')}</span>
                </div>
                <span className="text-left sm:text-right text-xs font-semibold text-muted-foreground shrink-0">
                  {tournament.require_password_for_registration
                    ? tTourn('requirePasswordForRegistrationOn')
                    : tTourn('requirePasswordForRegistrationOff')}
                </span>
              </div>

              {/* Entry Fee Requirement */}
              <div className="p-3 sm:px-4 sm:py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-muted-foreground min-w-0">
                  <Banknote className="size-4 shrink-0 text-muted-foreground/70" />
                  <span className="font-medium text-foreground">{tTourn('requiresFeeLabel')}</span>
                </div>
                <span className="text-right text-xs font-semibold text-muted-foreground shrink-0">
                  {!(tournament.requires_fee ?? true)
                    ? tTourn('requiresFeeOff')
                    : tournament.entry_fee_amount?.trim()
                      ? tournament.entry_fee_amount.trim()
                      : tTourn('requiresFeeOn')}
                </span>
              </div>

              {/* Private Tournament Password (if set and showPassword is true) */}
              {showPassword && tournament.is_private && tournament.password && (
                <div className="p-3 sm:px-4 sm:py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-muted-foreground min-w-0">
                    <Lock className="size-4 shrink-0 text-amber-500" />
                    <span className="font-medium text-foreground">{tTourn('passwordLabel')}</span>
                  </div>
                  <span className="font-mono font-bold text-xs sm:text-sm text-foreground px-2.5 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/25 shrink-0">
                    {tournament.password}
                  </span>
                </div>
              )}

              {/* Created Date */}
              {createdFormatted && (
                <div className="p-3 sm:px-4 sm:py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-muted-foreground min-w-0">
                    <Calendar className="size-4 shrink-0 text-muted-foreground/70" />
                    <span className="font-medium text-foreground">{t('createdDate')}</span>
                  </div>
                  <span className="font-mono text-muted-foreground text-xs shrink-0">
                    {createdFormatted}
                  </span>
                </div>
              )}
            </div>

            {/* 3. Share & Live Access Cards */}
            {tournament.public_slug && (
              <div className="shrink-0 grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0 w-full">
                {/* Public Bracket Link Card */}
                <div className="p-3 sm:p-3.5 rounded-2xl border border-border/40 bg-card/25 flex flex-col justify-between gap-2 min-w-0">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="text-xs font-bold text-foreground flex items-center gap-1.5 truncate">
                      <Globe className="size-3.5 text-primary shrink-0" />
                      <span className="truncate">{tTourn('publicViewLink')}</span>
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleCopyPublicLink}
                      className="h-7 px-2 text-[10px] font-semibold rounded-lg gap-1 border-border/60 hover:bg-muted/30 shrink-0"
                    >
                      {copiedPublic ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3 text-muted-foreground" />}
                      <span>{copiedPublic ? t('linkCopied') : t('copyLink')}</span>
                    </Button>
                  </div>
                  <Link
                    href={`/tournaments/${tournament.public_slug}`}
                    target="_blank"
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-border/40 bg-muted/15 font-mono text-[11px] text-muted-foreground hover:text-foreground transition-colors group/link min-w-0"
                  >
                    <span className="truncate">/tournaments/{tournament.public_slug}</span>
                    <ExternalLink className="size-3 shrink-0 text-muted-foreground group-hover/link:text-foreground" />
                  </Link>
                </div>

                {/* Player Check-in Link Card */}
                <div className="p-3 sm:p-3.5 rounded-2xl border border-border/40 bg-card/25 flex flex-col justify-between gap-2 min-w-0">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="text-xs font-bold text-foreground flex items-center gap-1.5 truncate">
                      <QrCode className="size-3.5 text-primary shrink-0" />
                      <span className="truncate">{tTourn('slugLabel')}</span>
                    </span>
                    {!tournament.is_draft && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleCopyLink}
                        className="h-7 px-2 text-[10px] font-semibold rounded-lg gap-1 border-border/60 hover:bg-muted/30 shrink-0"
                      >
                        {copied ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3 text-muted-foreground" />}
                        <span>{copied ? t('linkCopied') : t('copyLink')}</span>
                      </Button>
                    )}
                  </div>
                  {tournament.is_draft ? (
                    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[11px]">
                      <Lock className="size-3 shrink-0" />
                      <span className="truncate">{tTourn('draftCheckInDisabled')}</span>
                    </div>
                  ) : (
                    <Link
                      href={`/join/${tournament.public_slug}`}
                      target="_blank"
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-border/40 bg-muted/15 font-mono text-[11px] text-muted-foreground hover:text-foreground transition-colors group/link min-w-0"
                    >
                      <span className="truncate">/join/{tournament.public_slug}</span>
                      <ExternalLink className="size-3 shrink-0 text-muted-foreground group-hover/link:text-foreground" />
                    </Link>
                  )}
                </div>
              </div>
            )}

            {/* 4. Manage: visibility and removal */}
            <div className="shrink-0 rounded-2xl border border-border/40 bg-muted/10 divide-y divide-border/30 overflow-hidden text-xs">
              <div className="p-3 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                <div className="flex items-center gap-2 text-muted-foreground min-w-0">
                  {isPrivate ? <Lock className="size-4 shrink-0 text-muted-foreground/70" /> : <Globe className="size-4 shrink-0 text-muted-foreground/70" />}
                  <span className="font-medium text-foreground">{tTourn('visibilityLabel')}</span>
                </div>
                <TournamentVisibilityControl
                  tournamentId={tournament.id}
                  isPrivate={isPrivate}
                  onChange={setIsPrivate}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeleteError(null);
                  setConfirmDeleteOpen(true);
                }}
                className="w-full p-3 sm:px-4 sm:py-3 flex items-center gap-2 text-destructive font-medium hover:bg-destructive/10 transition-colors cursor-pointer text-left"
              >
                <Trash2 className="size-4 shrink-0" />
                <span>{tTourn('deleteTournament')}</span>
              </button>
            </div>
          </DialogBody>

          {/* Footer */}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {t('close')}
            </Button>
            <Button asChild size="sm" className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-2 shadow-xs enabled:active:scale-[0.96]">
              <Link href={`/dashboard/tournaments/${tournament.id}`}>
                <span>{t('manageBracket')}</span>
                <ArrowRight className="size-4 rtl:-scale-x-100" />
              </Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDeleteOpen} onOpenChange={(next) => !isDeleting && setConfirmDeleteOpen(next)}>
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => setConfirmDeleteOpen(false)}>
            <DialogTitle className="flex items-center gap-2.5 text-destructive">
              <Trash2 className="size-5 text-destructive shrink-0" />
              <span>{tTourn('deleteTitle')}</span>
            </DialogTitle>
          </DialogHeader>
          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {tTourn('deleteDesc', { name: tournament.name })}
            </p>
            {deleteError && (
              <p role="alert" className="text-xs text-destructive">{deleteError}</p>
            )}
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeleting}
              onClick={() => setConfirmDeleteOpen(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={handleDelete}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 enabled:active:scale-[0.96]"
            >
              {isDeleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              <span>{isDeleting ? tTourn('deletingTournament') : tTourn('deleteConfirm')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

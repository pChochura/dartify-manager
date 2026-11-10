'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import {
  Trophy,
  Shield,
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
  Radio,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { StatusBadge, getTournamentStatusTone } from '@/components/StatusBadge';
import { isNakkaTournament } from '@/domain/integrations/nakka/live-sync';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { deleteTournamentAction } from '@/app/dashboard/tournaments/actions';
import { TournamentVisibilityControl } from './TournamentVisibilityControl';
import type { TournamentRow } from '@/types/rows';
import type { LeagueInfoRef } from '@/domain/league/types';

interface TournamentDetailsOverlayProps {
  tournament: TournamentRow & { league_info?: LeagueInfoRef | null };
  trigger?: React.ReactNode;
  createdFormatted?: string | null;
  showPassword?: boolean;
  onDeleted?: (tournamentId: string) => void;
  onVisibilityChange?: (tournamentId: string, isPrivate: boolean) => void;
}

export function TournamentDetailsOverlay({
  tournament,
  trigger,
  createdFormatted,
  showPassword = false,
  onDeleted,
  onVisibilityChange,
}: TournamentDetailsOverlayProps) {
  const t = useTranslations('Dashboard');
  const tTourn = useTranslations('Tournament');
  const tCommon = useTranslations('Common');
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedPublic, setCopiedPublic] = useState(false);
  const [isPrivate, setIsPrivate] = useState(Boolean(tournament.is_private));
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDelete = async () => {
    if (onDeleted) {
      setConfirmDeleteOpen(false);
      setOpen(false);
      onDeleted(tournament.id);
      try {
        const res = await deleteTournamentAction(tournament.id);
        if (res?.error) {
          // If background delete fails, action error could be surfaced
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) return;
      }
      return;
    }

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
        <DialogContent size="md" className="p-0 overflow-hidden">
          {/* Header */}
          <DialogHeader
            icon={<Trophy className="size-5 text-muted-foreground shrink-0" />}
            title={tournament.name}
            description={
              <span className="flex items-center gap-2">
                {(() => {
                  const isLive = tournament.status === 'in_progress' && isNakkaTournament(tournament.registration_fields);
                  if (isLive) {
                    return (
                      <StatusBadge tone="brand">
                        <Radio className="size-3 shrink-0" />
                        {tTourn('status.nakkaLive')}
                      </StatusBadge>
                    );
                  }
                  return (
                    <StatusBadge
                      tone={getTournamentStatusTone(tournament.status)}
                    >
                      {getStatusLabel(tournament.status)}
                    </StatusBadge>
                  );
                })()}
                {isPrivate ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                    <Lock className="size-3 shrink-0" />
                    <span>{tTourn('visibilityPrivate')}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    <Globe className="size-3 shrink-0" />
                    <span>{tTourn('visibilityPublic')}</span>
                  </span>
                )}
              </span>
            }
            onClose={() => setOpen(false)}
          />

          {/* Content: Flat sections with hairline dividers */}
          <DialogBody className="p-0 gap-0 divide-y divide-border/40 overflow-y-auto max-h-[70dvh] stylized-scrollbar">
            {/* 1. Format & Capacity: 4-Column Divided Metric Strip */}
            <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 text-center min-w-0 w-full bg-muted/5">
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
                  {tournament.team_format === 'doubles' ? tTourn('maxPairsLabel') : tTourn('maxPlayersLabel')}
                </span>
                <span className="font-mono font-bold text-sm text-foreground">
                  {tournament.max_players}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {t('max')}
                </span>
              </div>
            </div>

            {/* 2. Rules & Access Rows */}
            <div className="shrink-0 divide-y divide-border/40 text-xs">
              {/* Referee Rules */}
              <div className="p-3 sm:px-5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
                <span className="font-medium text-foreground">{tTourn('groupRefereesLabel')}</span>
                <span className="text-left sm:text-right text-xs font-semibold text-muted-foreground shrink-0">
                  {tournament.has_group_referees ? tTourn('groupRefereesEnabled') : tTourn('groupRefereesDisabled')}
                </span>
              </div>

              {/* Registration Password Gate */}
              <div className="p-3 sm:px-5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
                <span className="font-medium text-foreground">{tTourn('requirePasswordForRegistrationLabel')}</span>
                <span className="text-left sm:text-right text-xs font-semibold text-muted-foreground shrink-0">
                  {tournament.require_password_for_registration
                    ? tTourn('requirePasswordForRegistrationOn')
                    : tTourn('requirePasswordForRegistrationOff')}
                </span>
              </div>

              {/* Entry Fee Requirement */}
              <div className="p-3 sm:px-5 sm:py-3 flex items-center justify-between gap-3">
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
                <div className="p-3 sm:px-5 sm:py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-muted-foreground min-w-0">
                    <Lock className="size-4 shrink-0 text-amber-500" />
                    <span className="font-medium text-foreground">{tTourn('passwordLabel')}</span>
                  </div>
                  <span className="font-mono font-bold text-xs sm:text-sm text-foreground px-2.5 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/25 shrink-0">
                    {tournament.password}
                  </span>
                </div>
              )}

              {/* League Affiliation (if tournament is linked to a league) */}
              {tournament.league_info && (
                <div className="p-3 sm:px-5 sm:py-3 flex items-center justify-between gap-3 bg-primary/[0.04]">
                  <div className="flex items-center gap-2 text-primary min-w-0">
                    <Shield className="size-4 shrink-0" />
                    <span className="font-semibold text-foreground">{tTourn('leagueAffiliationLabel')}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-right text-xs font-mono font-bold text-foreground">
                      {tournament.league_info.league_name}
                      {tournament.round_number ? ` • ${tTourn('roundNumber', { round: tournament.round_number })}` : ''}
                    </span>
                    <Button asChild size="sm" variant="outline" className="h-7 px-2.5 text-xs rounded-lg gap-1 border-primary/30 hover:bg-primary/10">
                      <Link href={`/leagues/${tournament.league_info.league_slug}`} target="_blank">
                        <span>{tTourn('viewLeagueStandings')}</span>
                        <ExternalLink className="size-3" />
                      </Link>
                    </Button>
                  </div>
                </div>
              )}

              {/* Created Date */}
              {createdFormatted && (
                <div className="p-3 sm:px-5 sm:py-3 flex items-center justify-between gap-3">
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

            {/* 3. Share & Live Access */}
            {tournament.public_slug && (
              <div className="shrink-0 divide-y divide-border/40 text-xs">
                {/* Public Bracket Link */}
                <div className="p-3 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Globe className="size-4 text-primary shrink-0" />
                    <span className="font-bold text-foreground truncate">{tTourn('publicViewLink')}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href={`/tournaments/${tournament.public_slug}`}
                      target="_blank"
                      className="flex items-center gap-1.5 h-8 px-2.5 rounded-xl border border-border/40 bg-muted/20 font-mono text-xs text-muted-foreground hover:text-foreground hover:border-border transition-colors group/link"
                    >
                      <span className="truncate max-w-[140px] sm:max-w-[200px]">/tournaments/{tournament.public_slug}</span>
                      <ExternalLink className="size-3 shrink-0 text-muted-foreground group-hover/link:text-foreground" />
                    </Link>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleCopyPublicLink}
                      className="h-8 px-2.5 text-xs font-semibold rounded-xl gap-1 border-border/60 hover:bg-muted/30"
                    >
                      {copiedPublic ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5 text-muted-foreground" />}
                      <span>{copiedPublic ? t('linkCopied') : t('copyLink')}</span>
                    </Button>
                  </div>
                </div>

                {/* Player Check-in Link */}
                <div className="p-3 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <QrCode className="size-4 text-primary shrink-0" />
                    <span className="font-bold text-foreground truncate">{tTourn('slugLabel')}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {tournament.is_draft ? (
                      <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-500 text-xs">
                        <Lock className="size-3.5 shrink-0" />
                        <span>{tTourn('draftCheckInDisabled')}</span>
                      </div>
                    ) : (
                      <>
                        <Link
                          href={`/join/${tournament.public_slug}`}
                          target="_blank"
                          className="flex items-center gap-1.5 h-8 px-2.5 rounded-xl border border-border/40 bg-muted/20 font-mono text-xs text-muted-foreground hover:text-foreground hover:border-border transition-colors group/link"
                        >
                          <span className="truncate max-w-[140px] sm:max-w-[200px]">/join/{tournament.public_slug}</span>
                          <ExternalLink className="size-3 shrink-0 text-muted-foreground group-hover/link:text-foreground" />
                        </Link>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleCopyLink}
                          className="h-8 px-2.5 text-xs font-semibold rounded-xl gap-1 border-border/60 hover:bg-muted/30"
                        >
                          {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5 text-muted-foreground" />}
                          <span>{copied ? t('linkCopied') : t('copyLink')}</span>
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 4. Manage: visibility and removal */}
            <div className="shrink-0 divide-y divide-border/40 text-xs">
              <div className="p-3 sm:px-5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                <div className="flex items-center gap-2 text-muted-foreground min-w-0">
                  {isPrivate ? <Lock className="size-4 shrink-0 text-muted-foreground/70" /> : <Globe className="size-4 shrink-0 text-muted-foreground/70" />}
                  <span className="font-medium text-foreground">{tTourn('visibilityLabel')}</span>
                </div>
                <TournamentVisibilityControl
                  tournamentId={tournament.id}
                  isPrivate={isPrivate}
                  onChange={(val) => {
                    setIsPrivate(val);
                    onVisibilityChange?.(tournament.id, val);
                  }}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setDeleteError(null);
                  setConfirmDeleteOpen(true);
                }}
                className="w-full h-auto p-3 sm:px-5 sm:py-3 justify-start gap-2 rounded-none text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="size-4 shrink-0" />
                <span>{tTourn('deleteTournament')}</span>
              </Button>
            </div>
          </DialogBody>

          {/* Footer - at most 2 actions: Secondary Close on left/right, Primary Manage Bracket */}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
            >
              {tCommon('close')}
            </Button>

            <Button asChild size="sm">
              <Link href={`/dashboard/tournaments/${tournament.id}`}>
                <span>{t('manageBracket')}</span>
                <ArrowRight className="size-4 rtl:-scale-x-100" />
              </Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDeleteOpen} onOpenChange={(next) => !isDeleting && setConfirmDeleteOpen(next)}>
        <DialogContent size="sm">
          <DialogHeader
            icon={<Trash2 className="size-5 text-destructive shrink-0" />}
            title={tTourn('deleteTitle')}
            onClose={() => setConfirmDeleteOpen(false)}
          />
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
              {isDeleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              <span>{isDeleting ? tTourn('deletingTournament') : tTourn('deleteConfirm')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

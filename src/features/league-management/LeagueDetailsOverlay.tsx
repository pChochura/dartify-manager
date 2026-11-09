'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Shield,
  Trophy,
  ExternalLink,
  Lock,
  Globe,
  Copy,
  Check,
  Loader2,
  Trash2,
  Tv,
  Settings,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/StatusBadge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { deleteLeagueAction } from '@/app/leagues/actions';
import type { League, LeagueSeason } from '@/domain/league/types';

interface LeagueDetailsOverlayProps {
  league: League;
  activeSeason?: LeagueSeason | null;
  trigger?: React.ReactNode;
  onDeleted?: () => void;
}

export function LeagueDetailsOverlay({
  league,
  activeSeason,
  trigger,
  onDeleted,
}: LeagueDetailsOverlayProps) {
  const t = useTranslations('Leagues');
  const tCommon = useTranslations('Common');
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedTv, setCopiedTv] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDelete = async () => {
    if (onDeleted) {
      setConfirmDeleteOpen(false);
      setOpen(false);
      onDeleted();
      try {
        await deleteLeagueAction(league.id);
      } catch (err: unknown) {
        if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) return;
      }
      return;
    }

    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await deleteLeagueAction(league.id);
      if (!res.ok) {
        setDeleteError(res.error || t('deleteFailed'));
        setIsDeleting(false);
        return;
      }
      setConfirmDeleteOpen(false);
      setOpen(false);
      router.refresh();
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) return;
      setDeleteError(t('deleteFailed'));
      setIsDeleting(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      const url = `${window.location.origin}/leagues/${league.slug}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleCopyTvLink = async () => {
    try {
      const url = `${window.location.origin}/leagues/${league.slug}/tv`;
      await navigator.clipboard.writeText(url);
      setCopiedTv(true);
      setTimeout(() => setCopiedTv(false), 2000);
    } catch {
      setCopiedTv(false);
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
            icon={<Shield className="size-5 text-muted-foreground shrink-0" />}
            title={league.name}
            description={
              <span className="flex items-center gap-2">
                <StatusBadge tone="neutral">
                  {league.format === 'circuit' ? t('formatCircuit') : t('formatRoundRobin')}
                </StatusBadge>
                {league.isPrivate ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                    <Lock className="size-3 shrink-0" />
                    <span>{t('privateLeagueBadge')}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    <Globe className="size-3 shrink-0" />
                    <span>{t('visibilityPublicOption')}</span>
                  </span>
                )}
              </span>
            }
            onClose={() => setOpen(false)}
          />

          {/* Body: Flat sections with hairline dividers */}
          <DialogBody className="p-0 gap-0 divide-y divide-border/40 overflow-y-auto max-h-[70dvh] stylized-scrollbar">
            {/* 1. Format & Capacity: 4-Column Divided Metric Strip */}
            <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 text-center min-w-0 w-full bg-muted/5">
              <div className="p-2.5 sm:p-3 flex flex-col items-center justify-center gap-0.5 border-r border-b sm:border-b-0 border-border/40 min-w-0 overflow-hidden w-full">
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground truncate max-w-full px-1">
                  {t('metricRounds')}
                </span>
                <span className="font-mono font-bold text-sm text-foreground truncate max-w-full px-1">
                  {activeSeason?.totalRounds ?? '—'}
                </span>
                <span className="text-[10px] text-muted-foreground truncate max-w-full px-1">
                  {t('metricRoundsTotal')}
                </span>
              </div>

              <div className="p-2.5 sm:p-3 flex flex-col items-center justify-center gap-0.5 border-b sm:border-b-0 sm:border-r border-border/40 min-w-0 overflow-hidden w-full">
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground truncate max-w-full px-1">
                  {t('metricCounted')}
                </span>
                <span className="font-mono font-bold text-sm text-primary truncate max-w-full px-1">
                  {activeSeason?.bestNRounds
                    ? `${activeSeason.bestNRounds} / ${activeSeason.totalRounds}`
                    : t('allCountedShort')}
                </span>
                <span className="text-[10px] text-muted-foreground truncate max-w-full px-1">
                  {activeSeason?.bestNRounds
                    ? t('dropNoticeShort', { best: activeSeason.bestNRounds })
                    : t('noDropShort')}
                </span>
              </div>

              <div className="p-2.5 sm:p-3 flex flex-col items-center justify-center gap-0.5 border-r border-border/40 min-w-0 overflow-hidden w-full">
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground truncate max-w-full px-1">
                  {t('metricPlayoffs')}
                </span>
                <span className="font-mono font-bold text-sm text-foreground truncate max-w-full px-1">
                  {activeSeason?.qualificationCutoff ? `Top ${activeSeason.qualificationCutoff}` : '—'}
                </span>
                <span className="text-[10px] text-muted-foreground truncate max-w-full px-1">
                  {t('cutlineShort')}
                </span>
              </div>

              <div className="p-2.5 sm:p-3 flex flex-col items-center justify-center gap-0.5 min-w-0 overflow-hidden w-full">
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground truncate max-w-full px-1">
                  {t('allowGuestsLabel')}
                </span>
                <span className="font-mono font-bold text-xs text-foreground truncate max-w-full px-1">
                  {league.allowGuests ? t('guestsAllowedShort') : t('membersOnlyShort')}
                </span>
                <span className="text-[10px] text-muted-foreground truncate max-w-full px-1">
                  {league.requiresApproval ? t('approvalShort') : t('noApprovalShort')}
                </span>
              </div>
            </div>

            {/* 2. Description (if any) */}
            {league.description && (
              <div className="p-3 sm:px-5 sm:py-3.5 text-xs text-muted-foreground leading-relaxed break-words">
                {league.description}
              </div>
            )}

            {/* 3. Links & Sharing */}
            <div className="shrink-0 divide-y divide-border/40 text-xs">
              {/* Standings Link */}
              <div className="p-3 sm:px-5 sm:py-3 flex flex-col gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Trophy className="size-4 text-primary shrink-0" />
                  <span className="font-bold text-foreground text-xs">{t('standingsHeading')}</span>
                </div>
                <div className="flex items-center gap-2 w-full">
                  <Link
                    href={`/leagues/${league.slug}`}
                    target="_blank"
                    className="flex items-center justify-between flex-1 min-w-0 h-8 px-2.5 rounded-xl border border-border/40 bg-muted/20 font-mono text-xs text-muted-foreground hover:text-foreground hover:border-border transition-colors group/link"
                  >
                    <span className="truncate">/leagues/{league.slug}</span>
                    <ExternalLink className="size-3 shrink-0 text-muted-foreground group-hover/link:text-foreground ml-1.5" />
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyLink}
                    className="h-8 px-2.5 text-xs font-semibold rounded-xl gap-1 shrink-0 border-border/60 hover:bg-muted/30"
                  >
                    {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5 text-muted-foreground" />}
                    <span>{copied ? t('linkCopied') : t('copyLink')}</span>
                  </Button>
                </div>
              </div>

              {/* TV Display Link */}
              <div className="p-3 sm:px-5 sm:py-3 flex flex-col gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Tv className="size-4 text-primary shrink-0" />
                  <span className="font-bold text-foreground text-xs">{t('tvView')}</span>
                </div>
                <div className="flex items-center gap-2 w-full">
                  <Link
                    href={`/leagues/${league.slug}/tv`}
                    target="_blank"
                    className="flex items-center justify-between flex-1 min-w-0 h-8 px-2.5 rounded-xl border border-border/40 bg-muted/20 font-mono text-xs text-muted-foreground hover:text-foreground hover:border-border transition-colors group/link"
                  >
                    <span className="truncate">/leagues/{league.slug}/tv</span>
                    <ExternalLink className="size-3 shrink-0 text-muted-foreground group-hover/link:text-foreground ml-1.5" />
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyTvLink}
                    className="h-8 px-2.5 text-xs font-semibold rounded-xl gap-1 shrink-0 border-border/60 hover:bg-muted/30"
                  >
                    {copiedTv ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5 text-muted-foreground" />}
                    <span>{copiedTv ? t('linkCopied') : t('copyLink')}</span>
                  </Button>
                </div>
              </div>
            </div>

            {/* 4. Destructive Action: Delete League */}
            <div className="shrink-0 text-xs">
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
                <span>{t('deleteLeague')}</span>
              </Button>
            </div>
          </DialogBody>

          {/* Footer */}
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
              <Link href={`/dashboard/leagues/${league.id}/edit`}>
                <Settings className="size-4" />
                <span>{t('editLeague')}</span>
              </Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={confirmDeleteOpen} onOpenChange={(next) => !isDeleting && setConfirmDeleteOpen(next)}>
        <DialogContent size="sm">
          <DialogHeader
            icon={<Trash2 className="size-5 text-destructive shrink-0" />}
            title={t('deleteLeagueTitle')}
            onClose={() => setConfirmDeleteOpen(false)}
          />
          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('deleteLeagueDesc', { name: league.name })}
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
              className="gap-1.5 bg-destructive hover:bg-destructive/90 text-destructive-foreground font-semibold"
            >
              {isDeleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              <span>{isDeleting ? t('deletingLeague') : t('deleteLeagueConfirm')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

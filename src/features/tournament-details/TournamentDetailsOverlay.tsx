'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import {
  X,
  Trophy,
  Target,
  LayoutGrid,
  Users,
  Calendar,
  UserCheck,
  QrCode,
  ExternalLink,
  Lock,
  Globe,
  Copy,
  Check,
  ArrowRight,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { StatusBadge, getTournamentStatusTone } from '@/components/StatusBadge';
import { CloneTournamentDialog } from '@/features/tournament-clone/CloneTournamentDialog';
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
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      setOpen(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      document.addEventListener('keydown', handleKeyDown);
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [open, handleKeyDown]);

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
        <span onClick={() => setOpen(true)} className="inline-flex cursor-pointer">
          {trigger}
        </span>
      )}

      {open && mounted && createPortal(
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 bg-background/50 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overscroll-contain motion-safe:animate-in motion-safe:fade-in select-none"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[85dvh] flex flex-col rounded-2xl sm:rounded-3xl border border-border/50 bg-card/40 backdrop-blur-xl shadow-2xl p-4 sm:p-6 min-h-0 overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-border/40 shrink-0">
              <div className="flex flex-col min-w-0 pr-2">
                <div className="flex items-center gap-2">
                  <Trophy className="size-4 sm:size-5 text-muted-foreground shrink-0" />
                  <h3 className="font-extrabold text-base sm:text-lg text-foreground tracking-tight truncate">
                    {tournament.name}
                  </h3>
                </div>
                <div className="flex items-center gap-2 mt-1.5">
                  <StatusBadge
                    tone={getTournamentStatusTone(tournament.status)}
                    live={tournament.status === 'in_progress'}
                  >
                    {getStatusLabel(tournament.status)}
                  </StatusBadge>
                  {tournament.is_private ? (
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
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => setOpen(false)}
                aria-label={t('close')}
                className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground shrink-0"
              >
                <X className="size-4" />
              </Button>
            </div>

            {/* Scrollable details list divided by dividers */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y stylized-scrollbar divide-y divide-border/25 pr-1 py-1">
              {/* Game Mode */}
              <div className="flex items-center justify-between py-2.5 text-xs sm:text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Target className="size-4 text-muted-foreground shrink-0" />
                  <span>{tTourn('gameModeLabel')}</span>
                </div>
                <span className="font-mono font-semibold text-foreground">
                  {getModeLabel(tournament.game_mode)}
                </span>
              </div>

              {/* Match Length / Legs to Win */}
              <div className="flex items-center justify-between py-2.5 text-xs sm:text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Trophy className="size-4 text-muted-foreground shrink-0" />
                  <span>{tTourn('matchLength')}</span>
                </div>
                <span className="font-mono font-semibold text-foreground">
                  {tTourn('firstToLegs', { count: tournament.legs_to_win })}
                </span>
              </div>

              {/* Physical Boards */}
              <div className="flex items-center justify-between py-2.5 text-xs sm:text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <LayoutGrid className="size-4 text-muted-foreground shrink-0" />
                  <span>{tTourn('boardsCountLabel')}</span>
                </div>
                <span className="font-mono font-semibold text-foreground">
                  {tournament.boards_count} {t('boards')}
                </span>
              </div>

              {/* Player Capacity */}
              <div className="flex items-center justify-between py-2.5 text-xs sm:text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Users className="size-4 text-muted-foreground shrink-0" />
                  <span>{tTourn('maxPlayersLabel')}</span>
                </div>
                <span className="font-mono font-semibold text-foreground">
                  {t('max')} {tournament.max_players}
                </span>
              </div>

              {/* Referee Rules */}
              <div className="flex items-center justify-between py-2.5 text-xs sm:text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <UserCheck className="size-4 text-muted-foreground shrink-0" />
                  <span>{tTourn('groupRefereesLabel')}</span>
                </div>
                <span className="text-right text-xs font-semibold text-foreground">
                  {tournament.has_group_referees ? tTourn('groupRefereesEnabled') : tTourn('groupRefereesDisabled')}
                </span>
              </div>

              {/* Created Date */}
              {createdFormatted && (
                <div className="flex items-center justify-between py-2.5 text-xs sm:text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Calendar className="size-4 text-muted-foreground/70 shrink-0" />
                    <span>{t('createdDate')}</span>
                  </div>
                  <span className="font-mono text-muted-foreground">
                    {createdFormatted}
                  </span>
                </div>
              )}

              {/* Public Tournament & Bracket URL */}
              {tournament.public_slug && (
                <div className="flex flex-col gap-2 py-3 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Globe className="size-4 text-muted-foreground shrink-0" />
                      <span>{tTourn('publicViewLink')}</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleCopyPublicLink}
                      className="h-7 px-2 text-[11px] gap-1 rounded-lg text-muted-foreground hover:text-foreground"
                    >
                      {copiedPublic ? (
                        <>
                          <Check className="size-3 text-emerald-400" />
                          <span className="text-emerald-400 font-semibold">{t('linkCopied')}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" />
                          <span>{t('copyLink')}</span>
                        </>
                      )}
                    </Button>
                  </div>
                  <Link
                    href={`/tournaments/${tournament.public_slug}`}
                    target="_blank"
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-border/40 bg-muted/10 hover:bg-muted/20 font-mono text-xs text-muted-foreground hover:text-foreground transition-colors group/link"
                  >
                    <span className="truncate">/tournaments/{tournament.public_slug}</span>
                    <ExternalLink className="size-3.5 text-muted-foreground group-hover/link:text-foreground shrink-0 transition-colors" />
                  </Link>
                </div>
              )}

              {/* Player Check-in URL */}
              {tournament.public_slug && (
                <div className="flex flex-col gap-2 py-3 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <QrCode className="size-4 text-muted-foreground shrink-0" />
                      <span>{tTourn('slugLabel')}</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleCopyLink}
                      className="h-7 px-2 text-[11px] gap-1 rounded-lg text-muted-foreground hover:text-foreground"
                    >
                      {copied ? (
                        <>
                          <Check className="size-3 text-emerald-400" />
                          <span className="text-emerald-400 font-semibold">{t('linkCopied')}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" />
                          <span>{t('copyLink')}</span>
                        </>
                      )}
                    </Button>
                  </div>
                  <Link
                    href={`/join/${tournament.public_slug}`}
                    target="_blank"
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-border/40 bg-muted/10 hover:bg-muted/20 font-mono text-xs text-muted-foreground hover:text-foreground transition-colors group/link"
                  >
                    <span className="truncate">/join/{tournament.public_slug}</span>
                    <ExternalLink className="size-3.5 text-muted-foreground group-hover/link:text-foreground shrink-0 transition-colors" />
                  </Link>
                </div>
              )}

              {/* Entry Password (if private and password set and showPassword is true) */}
              {showPassword && tournament.is_private && tournament.password && (
                <div className="flex items-center justify-between py-2.5 text-xs sm:text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Lock className="size-4 text-muted-foreground shrink-0" />
                    <span>{tTourn('passwordLabel')}</span>
                  </div>
                  <span className="font-mono font-bold text-foreground">
                    {tournament.password}
                  </span>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="pt-3.5 border-t border-border/40 flex items-center justify-between gap-3 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpen(false)}
                className="rounded-xl border-border/40 text-xs"
              >
                {t('close')}
              </Button>
              <div className="flex items-center gap-2">
                <CloneTournamentDialog
                  tournamentId={tournament.id}
                  tournamentName={tournament.name}
                  trigger={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-xl border-border/70 gap-1.5 text-xs font-semibold hover:bg-muted/40"
                    >
                      <Copy className="size-3.5 text-muted-foreground" />
                      <span>{tTourn('cloneBtn')}</span>
                    </Button>
                  }
                />
                <Button asChild size="sm" className="rounded-xl font-bold gap-1.5 shadow-xs text-xs enabled:active:scale-[0.96]">
                  <Link href={`/dashboard/tournaments/${tournament.id}`}>
                    <span>{t('manageBracket')}</span>
                    <ArrowRight className="size-3.5 rtl:-scale-x-100" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

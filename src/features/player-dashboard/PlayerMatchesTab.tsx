'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Flame, Target, Calendar, Eye, Spinner, Users, ArrowRight } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/EmptyState';
import type { PlayerMatchRecord } from '@/domain/player/stats';
import { useLocale, useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { MatchThrowsModal } from '@/features/match-details/MatchThrowsModal';

interface Props {
  matches: PlayerMatchRecord[];
  isOwner?: boolean;
}

export function PlayerMatchesTab({ matches, isOwner = true }: Props) {
  const t = useTranslations('PlayerDashboard');
  const locale = useLocale();
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

  if (matches.length === 0) {
    return (
      <EmptyState
        size="compact"
        icon={<Target />}
        title={isOwner ? t('matches.noMatches') : t('matches.noMatchesPublic')}
        action={
          isOwner ? (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-8 rounded-xl font-semibold text-xs border-border/60 hover:bg-muted/30 gap-1.5"
            >
              <Link href="/join">
                <span>{t('tournaments.findTournaments')}</span>
                <ArrowRight className="size-3.5 rtl:-scale-x-100" />
              </Link>
            </Button>
          ) : null
        }
      />
    );
  }

  return (
    <>
      <div className="w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] min-w-0 -mx-4 sm:w-full sm:max-w-full sm:mx-0 rounded-none sm:rounded-2xl border-x-0 sm:border-x border-y sm:border border-border/40 bg-card/10 overflow-hidden divide-y divide-border/40">
        {matches.map((m) => {
          const isAdHoc =
            m.tournamentId === 'adhoc' ||
            Boolean(m.tournamentSlug?.startsWith('adhoc')) ||
            m.tournamentName === 'Ad-Hoc Match';
          const tournamentHref = isAdHoc ? '/play' : `/tournaments/${m.tournamentSlug || m.tournamentId}`;
          const tournamentDisplayName = isAdHoc ? t('matches.adhocMatch') : m.tournamentName;

          return (
            <div
              key={m.id}
              onClick={() => setSelectedMatchId(m.id)}
              className="group flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 sm:p-5 transition-colors hover:bg-muted/15 cursor-pointer"
            >
              {/* Match Info & Opponent */}
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center justify-center rounded-lg px-2.5 py-1 text-[11px] font-black uppercase tracking-wider",
                    m.isWinner
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
                      : "bg-muted/40 text-muted-foreground border border-border/40"
                  )}
                >
                  {m.isWinner ? t('matches.won') : t('matches.lost')}
                </span>

                {m.opponentAvatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={m.opponentAvatarUrl}
                    alt={m.opponentName}
                    className="size-9 rounded-full object-cover border border-border/50 shrink-0"
                  />
                ) : (
                  <div className="size-9 rounded-full bg-muted/30 border border-border/50 flex items-center justify-center text-xs font-bold text-foreground font-mono shrink-0">
                    {m.opponentName.charAt(0).toUpperCase()}
                  </div>
                )}

                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-muted-foreground font-normal text-xs">{t('matches.vs')}</span>
                    {m.opponentUserId ? (
                      <Link
                        href={`/player/${m.opponentUserId}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-sm sm:text-base font-bold text-foreground truncate hover:underline hover:text-primary transition-colors"
                      >
                        {m.opponentName}
                      </Link>
                    ) : (
                      <span className="text-sm sm:text-base font-bold text-foreground truncate">
                        {m.opponentName}
                      </span>
                    )}
                  </div>
                  {m.teamFormat === 'doubles' && (
                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground truncate">
                      <Users className="size-3 text-primary shrink-0" />
                      <span className="font-semibold text-foreground/90 truncate">
                        {m.teamName || t('matches.doublesMatch')}
                      </span>
                      {m.partnerName && (
                        <>
                          <span className="text-border/60 select-none">•</span>
                          <span className="truncate">
                            {t('matches.partnerWith', { name: m.partnerName })}
                          </span>
                        </>
                      )}
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Link
                      href={tournamentHref}
                      onClick={(e) => e.stopPropagation()}
                      className="truncate hover:underline hover:text-primary transition-colors"
                    >
                      {tournamentDisplayName}
                    </Link>
                    <span>•</span>
                    <span className="flex items-center gap-1 shrink-0 text-[11px]">
                      <Calendar className="size-3.5" />
                      <span>{new Intl.DateTimeFormat(locale).format(new Date(m.createdAt))}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Performance Metrics & Score */}
              <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/20 shrink-0">
                {/* Stats (Avg, Checkout, 180s) */}
                <div className="flex items-center gap-2 sm:gap-3 font-mono tabular-nums text-xs">
                  {m.threeDartAvg > 0 && (
                    <span className="flex items-center gap-1 text-foreground" title={t('matches.average')}>
                      <Flame className="size-3.5 text-muted-foreground" />
                      <span className="font-bold">{m.threeDartAvg}</span>
                      <span className="text-[10px] font-sans text-muted-foreground uppercase">
                        {t('matches.avgShort')}
                      </span>
                    </span>
                  )}

                  {m.highestCheckout > 0 && (
                    <span className="flex items-center gap-1 text-foreground" title={t('matches.highCheckout')}>
                      <Target className="size-3.5 text-muted-foreground" />
                      <span className="font-bold">{m.highestCheckout}</span>
                      <span className="text-[10px] font-sans text-muted-foreground uppercase">
                        {t('matches.checkoutShort')}
                      </span>
                    </span>
                  )}

                  {m.count180 > 0 && (
                    <span className="inline-flex items-center rounded-md bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 text-[11px] font-black text-amber-800 dark:text-amber-400">
                      {m.count180}x 180
                    </span>
                  )}
                </div>

                {/* Leg Score */}
                <div className="flex items-center gap-1.5 font-mono tabular-nums text-base sm:text-lg font-black shrink-0 px-2.5 py-1 rounded-lg bg-background/50 border border-border/40">
                  <span className={m.isWinner ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground'}>
                    {m.playerScore}
                  </span>
                  <span className="text-muted-foreground/60">-</span>
                  <span className={!m.isWinner ? 'text-muted-foreground' : 'text-foreground'}>
                    {m.opponentScore}
                  </span>
                </div>

                {/* Action Button: Modal Inspect */}
                <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedMatchId(m.id)}
                    className="h-8 rounded-xl px-2.5 text-xs font-semibold gap-1.5 border-border/60 hover:bg-muted/30 shadow-xs"
                    title={t('matches.viewMatch')}
                  >
                    {selectedMatchId === m.id ? (
                      <Spinner className="size-3.5 motion-safe:animate-spin text-primary" />
                    ) : (
                      <Eye className="size-3.5 text-muted-foreground" />
                    )}
                    <span className="hidden sm:inline">{t('matches.viewMatch')}</span>
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Dynamic Match Details & Throws Modal */}
      <MatchThrowsModal
        isOpen={!!selectedMatchId}
        matchId={selectedMatchId}
        onClose={() => setSelectedMatchId(null)}
      />
    </>
  );
}

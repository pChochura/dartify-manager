'use client';

import Link from 'next/link';
import { Flame, Target, Calendar, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { PlayerMatchRecord } from '@/domain/player/stats';
import { useLocale, useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

interface Props {
  matches: PlayerMatchRecord[];
  isOwner?: boolean;
}

export function PlayerMatchesTab({ matches, isOwner = true }: Props) {
  const t = useTranslations('PlayerDashboard');
  const locale = useLocale();

  if (matches.length === 0) {
    return (
      <div className="rounded-xl border border-border/40 bg-card/10 p-8 text-center text-xs text-muted-foreground">
        {isOwner ? t('matches.noMatches') : t('matches.noMatchesPublic')}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border/40 bg-card/10 overflow-hidden divide-y divide-border/40">
      {matches.map((m) => (
        <div
          key={m.id}
          className="group flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 sm:p-5 transition-colors hover:bg-muted/15"
        >
          {/* Match Info & Opponent */}
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <span
              className={cn(
                "inline-flex shrink-0 items-center justify-center rounded-lg px-2.5 py-1 text-[11px] font-black uppercase tracking-wider",
                m.isWinner
                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                  : "bg-muted/40 text-muted-foreground border border-border/40"
              )}
            >
              {m.isWinner ? t('matches.won') : t('matches.lost')}
            </span>

            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-muted-foreground font-normal text-xs">{t('matches.vs')}</span>
                {m.opponentUserId || m.opponentId ? (
                  <Link
                    href={`/player/${m.opponentUserId || m.opponentId}`}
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
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="truncate">{m.tournamentName}</span>
                <span>•</span>
                <span className="flex items-center gap-1 shrink-0 text-[11px]">
                  <Calendar className="size-3" />
                  <span>{new Intl.DateTimeFormat(locale).format(new Date(m.createdAt))}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Performance Metrics & Score */}
          <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/20 shrink-0">
            {/* Stats (Avg, Checkout, 180s) */}
            <div className="flex items-center gap-3 font-mono tabular-nums text-xs">
              {m.threeDartAvg > 0 && (
                <span className="flex items-center gap-1 text-foreground" title={t('matches.average')}>
                  <Flame className="size-3.5 text-rose-500" />
                  <span className="font-bold">{m.threeDartAvg}</span>
                  <span className="text-[10px] font-sans text-muted-foreground uppercase">
                    {t('matches.avgShort')}
                  </span>
                </span>
              )}

              {m.highestCheckout > 0 && (
                <span className="flex items-center gap-1 text-foreground" title={t('matches.highCheckout')}>
                  <Target className="size-3.5 text-primary" />
                  <span className="font-bold">{m.highestCheckout}</span>
                  <span className="text-[10px] font-sans text-muted-foreground uppercase">
                    {t('matches.checkoutShort')}
                  </span>
                </span>
              )}

              {m.count180 > 0 && (
                <span className="inline-flex items-center rounded-md bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 text-[11px] font-black text-amber-400">
                  {m.count180}x 180
                </span>
              )}
            </div>

            {/* Leg Score */}
            <div className="flex items-center gap-1.5 font-mono tabular-nums text-base sm:text-lg font-black shrink-0 px-2.5 py-1 rounded-lg bg-background/50 border border-border/40">
              <span className={m.isWinner ? 'text-emerald-400' : 'text-foreground'}>
                {m.playerScore}
              </span>
              <span className="text-muted-foreground/60">-</span>
              <span className={!m.isWinner ? 'text-muted-foreground' : 'text-foreground'}>
                {m.opponentScore}
              </span>
            </div>

            {/* Open Scorer Button */}
            <Button
              asChild
              size="sm"
              variant="outline"
              className="h-8 rounded-xl px-2.5 text-xs font-semibold gap-1.5 border-border/60 hover:bg-muted/30 shadow-xs"
            >
              <Link href={`/match/${m.id}?from=/player`}>
                <span>{t('matches.openScorer')}</span>
                <ArrowRight className="size-3 rtl:-scale-x-100" />
              </Link>
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

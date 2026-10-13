'use client';

import { Flame, Target, Calendar } from 'lucide-react';
import type { PlayerMatchRecord } from '@/domain/player/stats';
import { useLocale, useTranslations } from 'next-intl';

interface Props {
  matches: PlayerMatchRecord[];
}

export function PlayerMatchesTab({ matches }: Props) {
  const t = useTranslations('PlayerDashboard');
  const locale = useLocale();

  if (matches.length === 0) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] p-8 text-center text-xs text-muted-foreground">
        {t('matches.noMatches')}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {matches.map((m) => (
        <div
          key={m.id}
          className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] p-4 transition-colors hover:bg-card/40"
        >
          {/* Header row: Status pill, opponent, score */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`inline-flex shrink-0 items-center justify-center rounded-lg px-2 py-0.5 text-[11px] font-black uppercase tracking-wider ${
                  m.isWinner
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'bg-muted/40 text-muted-foreground border border-border/40'
                }`}
              >
                {m.isWinner ? t('matches.won') : t('matches.lost')}
              </span>

              <div className="flex items-center gap-1.5 min-w-0 text-sm sm:text-base font-bold text-foreground">
                <span className="text-muted-foreground font-normal text-xs">{t('matches.vs')}</span>
                <span className="truncate">{m.opponentName}</span>
              </div>
            </div>

            {/* Final Leg Score */}
            <div className="flex items-center gap-1.5 font-mono tabular-nums text-base sm:text-lg font-black text-foreground shrink-0">
              <span className={m.isWinner ? 'text-emerald-400' : 'text-foreground'}>
                {m.playerScore}
              </span>
              <span className="text-muted-foreground/60">-</span>
              <span className={!m.isWinner ? 'text-muted-foreground' : 'text-foreground'}>
                {m.opponentScore}
              </span>
            </div>
          </div>

          {/* Sub-row: Tournament and Date info */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/20 pt-2.5 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground/80">{m.tournamentName}</span>
              <span>•</span>
              <span className="flex items-center gap-1 text-[11px]">
                <Calendar className="size-3" />
                <span>{new Intl.DateTimeFormat(locale).format(new Date(m.createdAt))}</span>
              </span>
            </div>

            {/* Match Stats Strip */}
            <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-xs">
              {m.threeDartAvg > 0 && (
                <span className="flex items-center gap-1 text-foreground" title={t('matches.average')}>
                  <Flame className="size-3 text-rose-500" />
                  <span className="font-bold">{m.threeDartAvg}</span>
                  <span className="text-[10px] font-sans text-muted-foreground uppercase">
                    {t('matches.avgShort')}
                  </span>
                </span>
              )}

              {m.highestCheckout > 0 && (
                <span className="flex items-center gap-1 text-foreground" title={t('matches.highCheckout')}>
                  <Target className="size-3 text-primary" />
                  <span className="font-bold">{m.highestCheckout}</span>
                  <span className="text-[10px] font-sans text-muted-foreground uppercase">
                    {t('matches.checkoutShort')}
                  </span>
                </span>
              )}

              {m.count180 > 0 && (
                <span className="inline-flex items-center rounded-md bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.2 text-[11px] font-black text-amber-400">
                  {m.count180}x 180
                </span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

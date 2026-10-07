'use client';

import { useTranslations } from 'next-intl';
import { Layers, ShieldCheck, Swords, Trophy } from 'lucide-react';

interface BracketPreviewProps {
  playerCount: number;
}

export function BracketPreview({ playerCount }: BracketPreviewProps) {
  const t = useTranslations('Tournament.bracketSimulation');

  if (playerCount < 2) {
    return (
      <div className="p-3.5 rounded-xl bg-muted/30 border border-border/50 text-xs text-muted-foreground">
        {t('minPlayersNotice')}
      </div>
    );
  }

  // Calculate closest power of 2 >= playerCount
  const bracketSize = Math.pow(2, Math.ceil(Math.log2(playerCount)));
  const byes = bracketSize - playerCount;
  const competingInR1 = playerCount - byes;
  const matchesInR1 = competingInR1 / 2;

  const isClean = byes === 0;

  return (
    <div className="p-4 rounded-2xl bg-muted/20 border border-border/70 flex flex-col gap-3 shadow-xs">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-primary" />
          {t('title')}
        </span>
        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
          isClean 
            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
            : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
        }`}>
          {isClean ? t('fullBracket') : t('byesBadge', { count: byes })}
        </span>
      </div>

      <p className="text-xs text-muted-foreground leading-relaxed">
        {isClean
          ? t('clean', { size: bracketSize, matches: matchesInR1 })
          : t('withByes', {
              size: bracketSize,
              byes,
              competing: competingInR1,
              matches: matchesInR1,
            })}
      </p>

      {/* Grid of Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-border/40 text-center">
        <div className="p-2.5 rounded-xl bg-card/50 border border-border/50 flex flex-col items-center">
          <span className="text-[10px] uppercase font-semibold text-muted-foreground">
            {t('metrics.players')}
          </span>
          <span className="font-mono font-bold text-sm text-foreground mt-0.5">{playerCount}</span>
        </div>

        <div className="p-2.5 rounded-xl bg-card/50 border border-border/50 flex flex-col items-center">
          <span className="text-[10px] uppercase font-semibold text-muted-foreground flex items-center gap-1">
            <Trophy className="w-3 h-3 text-primary" />
            {t('metrics.gridSize')}
          </span>
          <span className="font-mono font-bold text-sm text-foreground mt-0.5">{bracketSize}</span>
        </div>

        <div className="p-2.5 rounded-xl bg-card/50 border border-border/50 flex flex-col items-center">
          <span className="text-[10px] uppercase font-semibold text-muted-foreground flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-amber-500" />
            {t('metrics.byes')}
          </span>
          <span className={`font-mono font-bold text-sm mt-0.5 ${byes > 0 ? 'text-amber-400' : 'text-muted-foreground'}`}>
            {byes}
          </span>
        </div>

        <div className="p-2.5 rounded-xl bg-card/50 border border-border/50 flex flex-col items-center">
          <span className="text-[10px] uppercase font-semibold text-muted-foreground flex items-center gap-1">
            <Swords className="w-3 h-3 text-emerald-400" />
            {t('metrics.r1Matches')}
          </span>
          <span className="font-mono font-bold text-sm text-foreground mt-0.5">{matchesInR1}</span>
        </div>
      </div>

      <span className="text-[11px] text-muted-foreground/80 leading-normal italic">
        💡 {t('seedingNotice')}
      </span>
    </div>
  );
}

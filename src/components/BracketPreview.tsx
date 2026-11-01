'use client';

import { useTranslations, useLocale } from 'next-intl';
import { Clock, Info, Layers, ShieldCheck, Swords, Trophy } from '@/components/icons';
import { calculateStructurePreview } from '@/domain/tournament/structure-preview';
import { parseTournamentPhases, type TournamentPhase } from '@/domain/tournament/phases';
import { formatEstimatedTimeDisplay } from '@/domain/tournament/remaining-time';
import type { Json } from '@/types/database';

interface BracketPreviewProps {
  playerCount: number;
  boardsCount?: number;
  phases?: TournamentPhase[] | Json | null;
  gameMode?: string | null;
  legsToWin?: number | null;
}

export function BracketPreview({
  playerCount,
  boardsCount = 1,
  phases,
  gameMode = '501',
  legsToWin = 2,
}: BracketPreviewProps) {
  const t = useTranslations('Tournament.bracketSimulation');
  const locale = useLocale();

  if (playerCount < 2) {
    return (
      <div className="p-5 text-xs text-muted-foreground border-t border-border/40 bg-muted/5">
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

  // Calculate projected tournament pacing
  const parsedPhases = Array.isArray(phases) && phases.length > 0 && typeof phases[0] === 'object' && phases[0] !== null && 'format' in phases[0]
    ? (phases as TournamentPhase[])
    : parseTournamentPhases(phases as Json);
  const effectivePhases = parsedPhases.length > 0
    ? parsedPhases
    : [{
        id: 'default',
        name: 'Single Elimination',
        format: 'single_elimination' as const,
        gameMode: gameMode || '501',
        legsToWin: legsToWin || 2,
        groupCount: 1,
        qualifiersPerGroup: 1,
        hasGroupReferees: true,
      }];

  const structure = calculateStructurePreview({
    playerCount,
    boardsCount: Math.max(1, boardsCount),
    phases: effectivePhases,
    baseGameMode: gameMode || '501',
    baseLegsToWin: legsToWin || 2,
  });

  const estimatedTimeString = formatEstimatedTimeDisplay(structure.pacing.estimatedMinutes);

  const formatMatches = (count: number) => {
    if (locale === 'pl') {
      const mod10 = count % 10;
      const mod100 = count % 100;
      let form = 'meczów';
      if (count === 1) form = 'mecz';
      else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) form = 'mecze';
      return `${count} ${form}`;
    }
    return `${count} ${count === 1 ? 'match' : 'matches'}`;
  };

  return (
    <div className="border-t border-border/40 flex flex-col">
      {/* Header */}
      <div className="px-5 py-3.5 bg-muted/5 flex items-center justify-between gap-3 border-b border-border/40">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2 min-w-0">
          <Layers className="size-4 text-primary shrink-0" />
          <span className="truncate">{t('title')}</span>
        </span>
        <span
          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border font-mono shrink-0 whitespace-nowrap inline-flex items-center leading-normal ${
            isClean
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
              : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
          }`}
        >
          {isClean ? t('fullBracket') : t('byesBadge', { count: byes })}
        </span>
      </div>

      {/* Description */}
      <div className="px-5 py-3.5 text-xs text-muted-foreground leading-relaxed">
        {isClean
          ? t('clean', { size: bracketSize, matches: formatMatches(matchesInR1) })
          : t('withByes', {
              size: bracketSize,
              byes,
              competing: competingInR1,
              matches: formatMatches(matchesInR1),
            })}
      </div>

      {/* Grid of Metrics - Unified Divided Strip without nested boxes */}
      <div className="flex items-stretch divide-x divide-border/40 border-y border-border/40 bg-muted/[0.04] text-center overflow-x-auto stylized-scrollbar">
        <div className="flex-1 min-w-[110px] p-3 flex flex-col items-center justify-center gap-1">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
            {t('metrics.players')}
          </span>
          <span className="font-mono font-black text-base text-foreground">{playerCount}</span>
        </div>

        <div className="flex-1 min-w-[110px] p-3 flex flex-col items-center justify-center gap-1">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider flex items-center gap-1">
            <Trophy className="size-3 text-muted-foreground" />
            <span>{t('metrics.gridSize')}</span>
          </span>
          <span className="font-mono font-black text-base text-foreground">{bracketSize}</span>
        </div>

        <div className="flex-1 min-w-[110px] p-3 flex flex-col items-center justify-center gap-1">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider flex items-center gap-1">
            <ShieldCheck className="size-3 text-muted-foreground" />
            <span>{t('metrics.byes')}</span>
          </span>
          <span className="font-mono font-black text-base text-foreground">
            {byes}
          </span>
        </div>

        <div className="flex-1 min-w-[110px] p-3 flex flex-col items-center justify-center gap-1">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider flex items-center gap-1">
            <Swords className="size-3 text-muted-foreground" />
            <span>{t('metrics.r1Matches')}</span>
          </span>
          <span className="font-mono font-black text-base text-foreground">{matchesInR1}</span>
        </div>

        <div className="flex-1 min-w-[110px] p-3 flex flex-col items-center justify-center gap-1">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider flex items-center gap-1">
            <Clock className="size-3 text-primary" />
            <span>{t('metrics.time')}</span>
          </span>
          <span className="font-mono font-black text-base text-primary">
            {estimatedTimeString}
          </span>
        </div>
      </div>

      {/* Footnote Notice */}
      <div className="px-5 py-3 text-[11px] text-muted-foreground/80 leading-normal italic bg-muted/[0.02] flex items-center gap-1.5">
        <Info className="size-3.5 text-muted-foreground shrink-0" />
        <span>{t('seedingNotice')}</span>
      </div>
    </div>
  );
}

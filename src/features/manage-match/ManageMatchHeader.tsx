'use client';

import Link from 'next/link';
import { ArrowRight, Smartphone, Swords, X } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { Translator } from './model';
import type { MatchRow } from '@/types/rows';

export function ManageMatchHeader({
  tModal,
  match,
  isCompleted,
  onClose,
}: {
  tModal: Translator;
  match: MatchRow;
  isCompleted: boolean;
  onClose?: () => void;
}) {
  return (
    <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex items-center justify-between shrink-0">
      <div className="flex flex-col min-w-0 pr-2">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Swords className="size-5 text-muted-foreground shrink-0" />
            <h3 className="font-extrabold text-base sm:text-lg text-foreground tracking-tight truncate">
              {tModal('title')}
            </h3>
          </div>
          {isCompleted ? (
            <Badge variant="outline" className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 border-amber-500/30 bg-amber-500/10 px-2 py-0.5 shrink-0">
              {tModal('completedMatchBadge')}
            </Badge>
          ) : match.status === 'calling' ? (
            <Badge variant="outline" className="text-[10px] font-black uppercase text-amber-800 dark:text-amber-300 border-amber-500/40 bg-amber-500/15 px-2 py-0.5 shrink-0 motion-safe:animate-pulse">
              {tModal('callingMatchBadge')}
            </Badge>
          ) : match.status === 'in_progress' ? (
            <Badge variant="outline" className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 shrink-0">
              {match.status}
            </Badge>
          ) : null}
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground truncate mt-0.5">
          {tModal('subtitle', { round: match.round, order: match.match_order })}
        </p>
      </div>

      {onClose && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onClose}
          aria-label={tModal('close')}
          className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors shrink-0 flex items-center justify-center cursor-pointer border-0 shadow-none"
        >
          <X className="size-4" />
        </Button>
      )}
    </div>
  );
}

/** Deep link to the keypad scorer for this match. */
export function KeypadBanner({
  tModal,
  matchId,
  tournamentId,
}: {
  tModal: Translator;
  matchId: string;
  tournamentId?: string;
}) {
  const fromQuery = tournamentId ? `?from=/dashboard/tournaments/${tournamentId}` : '';
  return (
    <div className="px-5 py-3 bg-primary/5 border-b border-border/40 flex items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2.5 min-w-0">
        <Smartphone className="size-4 text-primary shrink-0" />
        <span className="font-semibold text-foreground truncate">
          {tModal('keypadBanner')}
        </span>
      </div>
      <Button
        asChild
        size="sm"
        variant="outline"
        className="h-8 px-3 rounded-lg text-xs font-semibold border-primary/30 text-primary hover:bg-primary/10 gap-1.5 shrink-0 enabled:active:scale-[0.96]"
      >
        <Link href={`/match/${matchId}${fromQuery}`} target="_blank">
          <span>{tModal('launchKeypad')}</span>
          <ArrowRight className="size-3.5" />
        </Link>
      </Button>
    </div>
  );
}

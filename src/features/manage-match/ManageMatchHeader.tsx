'use client';

import Link from 'next/link';
import { ArrowRight, Smartphone, Swords } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Database } from '@/types/database';
import type { Translator } from './model';

type MatchRow = Database['public']['Tables']['matches']['Row'];

export function ManageMatchHeader({ tModal, match, isCompleted }: { tModal: Translator; match: MatchRow; isCompleted: boolean }) {
  return (
    <>
        <DialogHeader className="p-4 sm:p-5 pb-3 border-b border-border/50 shrink-0 gap-1 min-w-0 pr-12">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <DialogTitle className="flex items-center gap-2 text-base font-bold min-w-0">
              <Swords className="w-4 h-4 text-primary shrink-0" />
              <span>{tModal('title')}</span>
            </DialogTitle>
            {isCompleted ? (
              <Badge variant="outline" className="text-[10px] font-semibold text-amber-400 border-amber-500/30 bg-amber-500/10 px-2 py-0.5 shrink-0">
                {tModal('completedMatchBadge')}
              </Badge>
            ) : match.status === 'calling' ? (
              <Badge variant="outline" className="text-[10px] font-black uppercase text-amber-300 border-amber-500/40 bg-amber-500/15 px-2 py-0.5 shrink-0 animate-pulse">
                {tModal('callingMatchBadge')}
              </Badge>
            ) : null}
          </div>
          <DialogDescription className="text-xs leading-relaxed text-muted-foreground truncate">
            {tModal('subtitle', { round: match.round, order: match.match_order })}
          </DialogDescription>
        </DialogHeader>
    </>
  );
}

/** Deep link to the keypad scorer for this match. */
export function KeypadBanner({ tModal, matchId }: { tModal: Translator; matchId: string }) {
  return (
      <div className="flex items-center justify-between p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <Smartphone className="w-4 h-4 text-rose-400 shrink-0" />
          <span className="font-semibold text-rose-300 truncate">
            {tModal('keypadBanner')}
          </span>
        </div>
        <Button
          asChild
          size="sm"
          className="h-9 sm:h-9.5 text-xs sm:text-sm rounded-xl font-bold bg-rose-600 hover:bg-rose-500 text-white shrink-0 px-3.5 sm:px-4 gap-1.5 shadow-xs"
        >
          <Link href={`/match/${matchId}`} target="_blank">
            <span>{tModal('launchKeypad')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Button>
      </div>
  );
}

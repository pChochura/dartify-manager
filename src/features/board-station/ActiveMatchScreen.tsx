'use client';

import { Loader2, Play } from 'lucide-react';
import { MatchScorerClient } from '@/features/match-scorer/MatchScorerClient';
import { Button } from '@/components/ui/button';
import type { Database } from '@/types/database';
import type { ThrowRow } from '@/app/match/actions';
import type { Translator } from './model';

type BoardRow = Database['public']['Tables']['boards']['Row'];
type MatchRow = Database['public']['Tables']['matches']['Row'];
type PlayerRow = Database['public']['Tables']['players']['Row'];
type TournamentRow = Database['public']['Tables']['tournaments']['Row'];

interface Props {
  t: Translator;
  board: BoardRow;
  tournament: TournamentRow;
  match: MatchRow;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  throws: ThrowRow[];
  isStartingMatch: boolean;
  onStartMatch: () => void;
  onMatchFinalized: () => void;
}

/** Embedded scorer, with a banner to start the match while it is still being called. */
export function ActiveMatchScreen({
  t,
  board,
  tournament,
  match: currentMatch,
  player1,
  player2,
  throws,
  isStartingMatch,
  onStartMatch: handleStartMatch,
  onMatchFinalized,
}: Props) {
  const isCalling = currentMatch.status === 'calling';

  return (
    <div className="relative min-h-[100dvh] flex flex-col bg-background text-foreground">
      {/* Calling Top Banner if match was called and not yet started */}
      {isCalling && (
        <div className="bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent border-b border-amber-500/30 px-4 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
            <span className="font-bold text-amber-300">
              {t('callingBanner', {
                p1: player1?.nickname || t('playerFallback1'),
                p2: player2?.nickname || t('playerFallback2'),
              })}
            </span>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={handleStartMatch}
            disabled={isStartingMatch}
            className="h-8 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs gap-1.5 shadow-xs"
          >
            {isStartingMatch ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            <span>{t('startMatch')}</span>
          </Button>
        </div>
      )}

      {/* Render standard MatchScorerClient embedded with back to this station */}
      <div className="flex-1">
        <MatchScorerClient
          initialMatch={currentMatch}
          tournament={tournament}
          player1={player1}
          player2={player2}
          board={board}
          initialThrows={throws}
          backHref={`/board/${board.id}`}
          returnHref={`/board/${board.id}`}
          onMatchFinalized={onMatchFinalized}
        />
      </div>
    </div>
  );
}

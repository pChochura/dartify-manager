'use client';

import { Loader2, Play } from '@/components/icons';
import { MatchScorerClient } from '@/features/match-scorer/MatchScorerClient';
import { Button } from '@/components/ui/button';
import type { ThrowRow } from '@/app/match/actions';
import type { Translator } from './model';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';

interface Props {
  t: Translator;
  board: BoardRow;
  tournament: TournamentRow;
  match: MatchRow;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  referee?: PlayerRow | null;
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
  referee,
  throws,
  isStartingMatch,
  onStartMatch: handleStartMatch,
  onMatchFinalized,
}: Props) {
  const isCalling = currentMatch.status === 'calling';

  return (
    <div className="relative min-h-[100dvh] flex flex-col bg-transparent text-foreground z-10">
      {/* Calling Top Banner if match was called and not yet started */}
      {isCalling && (
        <div className="bg-gradient-to-r from-primary/20 via-primary/10 to-transparent border-b border-primary/30 px-4 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-primary motion-safe:animate-pulse" />
            <span className="font-bold text-foreground">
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
            className="h-8 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-xs gap-1.5 shadow-xs enabled:active:scale-[0.96] transition-all"
          >
            {isStartingMatch ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Play className="size-3.5 fill-current" />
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
          referee={referee}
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

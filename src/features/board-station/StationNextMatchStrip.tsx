'use client';

import React, { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Clock, Play } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { resolveNextStationMatch } from '@/domain/board/station-queue';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { resolveDispatchMode, type BoardDispatchMode } from '@/domain/tournament/board-allocation';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';

interface StationNextMatchStripProps {
  board?: BoardRow | null;
  currentMatchId?: string | null;
  allMatches?: MatchRow[];
  tournamentPlayers?: PlayerRow[];
  dispatchMode?: BoardDispatchMode;
  totalBoardsCount?: number;
  allBoardNumbers?: number[];
  customGroupAssignments?: Record<number, number>;
  isCalling?: boolean;
  isStartingMatch?: boolean;
  onStartMatch?: () => void;
  onOpenGroupStandings?: () => void;
  className?: string;
}

export function StationNextMatchStrip({
  board,
  currentMatchId,
  allMatches = [],
  tournamentPlayers = [],
  dispatchMode = 'dynamic',
  totalBoardsCount,
  allBoardNumbers,
  customGroupAssignments,
  isCalling = false,
  isStartingMatch = false,
  onStartMatch,
  onOpenGroupStandings,
  className = '',
}: StationNextMatchStripProps) {
  const t = useTranslations('Tournament.boardPanel');
  const tBracket = useTranslations('Tournament.bracket');

  const playerMap = useMemo(() => {
    const map = new Map<string, PlayerRow>();
    for (const p of tournamentPlayers) {
      map.set(p.id, p);
    }
    return map;
  }, [tournamentPlayers]);

  const nextMatch = useMemo(() => {
    if (!board || allMatches.length === 0) return null;
    return resolveNextStationMatch(board, currentMatchId, allMatches, playerMap, {
      dispatchMode: resolveDispatchMode(dispatchMode),
      totalBoardsCount,
      allBoardNumbers,
      customGroupAssignments,
    });
  }, [board, currentMatchId, allMatches, playerMap, dispatchMode, totalBoardsCount, allBoardNumbers, customGroupAssignments]);

  const boardNumber = board?.board_number;

  return (
    <div
      className={`h-8 min-h-[2rem] max-h-8 shrink-0 w-full border-b border-border/40 bg-card/40 backdrop-blur-xs px-3 sm:px-6 flex items-center justify-between text-xs text-muted-foreground select-none overflow-hidden gap-2 ${className}`}
      role="region"
      aria-label={t('nextMatch')}
    >
      {/* Left: Station & Context */}
      <div className="flex items-center gap-2 min-w-0 shrink-0">
        <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-foreground">
          <Clock className="size-3 text-muted-foreground shrink-0" />
          {boardNumber != null ? (
            <span className="text-primary font-black">
              #{boardNumber}
            </span>
          ) : (
            <span className="text-primary font-black">{t('refereeStation')}</span>
          )}
        </div>
        <span className="text-[10px] text-muted-foreground/50 hidden md:inline">•</span>
        <span className="text-[11px] font-medium hidden md:inline truncate">
          {boardNumber != null ? t('nextOnBoard', { number: boardNumber }) : t('nextMatch')}
        </span>
      </div>

      {/* Center: Next Pair Pairing */}
      <div className="flex items-center gap-2 min-w-0 justify-center flex-1 truncate">
        {nextMatch ? (
          <div className="flex items-center gap-1.5 truncate max-w-full">
            {nextMatch.groupNumber != null && (
              onOpenGroupStandings ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenGroupStandings}
                  className="font-mono text-[9px] px-1.5 py-0 h-4 border-border/60 bg-muted/20 hover:bg-muted/40 text-muted-foreground hover:text-foreground rounded shrink-0 transition-colors cursor-pointer"
                >
                  {`Gr. ${formatGroupLetter(nextMatch.groupNumber)}`}
                </Button>
              ) : (
                <Badge
                  variant="outline"
                  className="font-mono text-[9px] px-1.5 py-0 h-4 border-border/60 bg-muted/20 text-muted-foreground shrink-0"
                >
                  {`Gr. ${formatGroupLetter(nextMatch.groupNumber)}`}
                </Badge>
              )
            )}
            <span className="font-bold text-foreground text-xs truncate">
              {nextMatch.player1Name || tBracket('tbd')}
            </span>
            <span className="font-mono text-[10px] text-muted-foreground/60 shrink-0">vs</span>
            <span className="font-bold text-foreground text-xs truncate">
              {nextMatch.player2Name || tBracket('tbd')}
            </span>
            {nextMatch.refereeName && (
              <span className="text-[10px] text-muted-foreground font-mono hidden md:inline shrink-0">
                ({t('refereeShort')}: {nextMatch.refereeName})
              </span>
            )}
          </div>
        ) : (
          <span className="text-[11px] text-muted-foreground/70 truncate">
            {t('noUpcomingMatches')}
          </span>
        )}
      </div>

      {/* Right: State / Calling action */}
      <div className="flex items-center gap-2 shrink-0">
        {isCalling && onStartMatch ? (
          <Button
            type="button"
            size="sm"
            onClick={onStartMatch}
            disabled={isStartingMatch}
            className="h-6 px-2.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-[10px] gap-1 cursor-pointer enabled:active:scale-95"
          >
            <Play className="size-2.5 fill-current" />
            <span>{t('startMatch')}</span>
          </Button>
        ) : nextMatch ? (
          <Badge
            variant="outline"
            className="font-mono text-[9px] px-1.5 py-0 h-4 rounded-full border-border/60 bg-muted/30 text-muted-foreground shrink-0"
          >
            {t('onDeck')}
          </Badge>
        ) : null}
      </div>
    </div>
  );
}

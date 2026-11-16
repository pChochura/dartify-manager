'use client';

import React, { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import type { Translator } from './model';
import { IdleHeader } from './IdleHeader';
import { IdleMatchHero, type NextMatchInfo } from './IdleMatchHero';
import { IdleGroupStandings } from './IdleGroupStandings';

interface Props {
  t: Translator;
  board?: BoardRow | null;
  tournament: TournamentRow;
  currentMatch: MatchRow | null;
  tournamentMatches?: MatchRow[];
  tournamentPlayers?: PlayerRow[];
  tournamentBoards?: BoardRow[];
  isStartingMatch?: boolean;
  onStartMatch?: (matchId: string) => void;
  onOpenBoardSwitcher?: () => void;
  onLock?: () => void;
  backHref?: string;
}

/**
 * Minimalist, high-contrast idle screen for board stations.
 * - On web/landscape: Giant typography legible from 3m+.
 * - On mobile/portrait: Thumb-reach friendly, flat, zero nested boxes.
 * Displays ONLY who is playing and group standings whenever available.
 */
export function IdleStationScreen({
  t,
  board,
  tournament,
  currentMatch,
  tournamentMatches = [],
  tournamentPlayers = [],
  isStartingMatch = false,
  onStartMatch,
  onOpenBoardSwitcher,
  backHref,
}: Props) {
  const tBracket = useTranslations('Tournament.bracket');

  // Fast player lookup
  const playerMap = useMemo(() => {
    const map = new Map<string, PlayerRow>();
    for (const p of tournamentPlayers) {
      map.set(p.id, p);
    }
    return map;
  }, [tournamentPlayers]);

  // Target match for this board: explicit currentMatch or match assigned to this board
  const assignedMatch = useMemo(() => {
    if (currentMatch && (currentMatch.status === 'pending' || currentMatch.status === 'calling')) {
      return currentMatch;
    }
    if (!board) return currentMatch;
    // Search for match assigned to this board in tournamentMatches
    return (
      tournamentMatches.find(
        (m) =>
          m.board_id === board.id &&
          (m.status === 'pending' || m.status === 'calling' || m.status === 'in_progress')
      ) ?? null
    );
  }, [currentMatch, tournamentMatches, board]);

  // Construct target match presentation info
  const targetMatch = useMemo<NextMatchInfo | null>(() => {
    if (!assignedMatch) return null;

    // Check if either player is currently busy on another board
    const activePlayingPlayerIds = new Set<string>();
    for (const m of tournamentMatches) {
      if ((m.status === 'in_progress' || m.status === 'calling') && m.board_id && m.id !== assignedMatch.id) {
        if (m.player1_id) activePlayingPlayerIds.add(m.player1_id);
        if (m.player2_id) activePlayingPlayerIds.add(m.player2_id);
      }
    }

    const isP1Busy = Boolean(assignedMatch.player1_id && activePlayingPlayerIds.has(assignedMatch.player1_id));
    const isP2Busy = Boolean(assignedMatch.player2_id && activePlayingPlayerIds.has(assignedMatch.player2_id));
    const p1 = playerMap.get(assignedMatch.player1_id ?? '');
    const p2 = playerMap.get(assignedMatch.player2_id ?? '');
    const ref = playerMap.get(assignedMatch.referee_id ?? '');

    return {
      matchId: assignedMatch.id,
      round: assignedMatch.round,
      matchOrder: assignedMatch.match_order,
      groupNumber: assignedMatch.group_number,
      stage: 'winners' as const,
      player1Name: p1?.nickname ?? tBracket('tbd'),
      player2Name: p2?.nickname ?? tBracket('tbd'),
      player1Id: assignedMatch.player1_id,
      player2Id: assignedMatch.player2_id,
      refereeName: ref?.nickname ?? null,
      refereeId: assignedMatch.referee_id ?? null,
      status: assignedMatch.status,
      isPinnedToBoard: true,
      isPlayerBusy: isP1Busy || isP2Busy,
      busyPlayerName: isP1Busy ? p1?.nickname : isP2Busy ? p2?.nickname : null,
    };
  }, [assignedMatch, tournamentMatches, playerMap, tBracket]);

  const highlightPlayerIds = useMemo(() => {
    const ids: string[] = [];
    if (targetMatch?.player1Id) ids.push(targetMatch.player1Id);
    if (targetMatch?.player2Id) ids.push(targetMatch.player2Id);
    return ids;
  }, [targetMatch]);

  const isGroupStageFinished = useMemo(() => {
    const groupMatches = tournamentMatches.filter((m) => m.group_number != null);
    if (groupMatches.length === 0) return true;
    const allGroupMatchesSettled = groupMatches.every(
      (m) => m.status === 'completed' || m.status === 'walkover' || m.status === 'cancelled'
    );
    const hasKnockoutMatches = tournamentMatches.some(
      (m) => (m.phase_index ?? 0) > 0 || (m.group_number == null && m.round != null)
    );
    return hasKnockoutMatches || (allGroupMatchesSettled && targetMatch?.groupNumber == null);
  }, [tournamentMatches, targetMatch?.groupNumber]);

  return (
    <div className="min-h-[100dvh] bg-background/80 backdrop-blur-[1px] text-foreground flex flex-col justify-between selection:bg-primary/20 select-none overflow-x-hidden">
      {/* 1. Standardized Top Bar */}
      <IdleHeader
        boardNumber={board?.board_number ?? null}
        tournamentName={tournament.name}
        onOpenBoardSwitcher={onOpenBoardSwitcher}
        backHref={backHref}
        t={t}
      />

      {/* 2. Main Body: Hero Section (Who is playing) + Group Standings */}
      <main className="flex-1 flex flex-col justify-center items-center px-4 sm:px-6 py-6 sm:py-10 max-w-5xl mx-auto w-full gap-8 sm:gap-12">
        {/* Match Hero Display */}
        <IdleMatchHero
          match={targetMatch}
          isStartingMatch={isStartingMatch}
          onStartMatch={onStartMatch}
          t={t}
          tBracket={(key, vals) => tBracket(key as unknown as Parameters<typeof tBracket>[0], vals)}
        />

        {/* Group Standings (displayed only when group stage is still active) */}
        {!isGroupStageFinished && (
          <IdleGroupStandings
            tournamentMatches={tournamentMatches}
            tournamentPlayers={tournamentPlayers}
            tournamentPhases={tournament.phases}
            targetGroupNumber={targetMatch?.groupNumber ?? null}
            highlightPlayerIds={highlightPlayerIds}
          />
        )}
      </main>
    </div>
  );
}

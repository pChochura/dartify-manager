'use client';

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { useNotificationInbox } from '@/hooks/useNotificationInbox';
import { useNotificationSettings } from '@/hooks/useNotificationSettings';
import type { BoardRow, MatchRow, TournamentRow } from '@/types/rows';

interface UseTournamentNotificationsProps {
  tournament: TournamentRow;
  matches: MatchRow[];
  boards: BoardRow[];
  playerId?: string | null;
  isOrganizer?: boolean;
}

/**
 * Listens to realtime match and board state transitions and triggers
 * appropriate player or organizer notifications with sensory alerts.
 */
export function useTournamentNotifications({
  tournament,
  matches,
  boards,
  playerId,
  isOrganizer = false,
}: UseTournamentNotificationsProps) {
  const { addNotification } = useNotificationInbox();
  const { settings } = useNotificationSettings();
  const tPlay = useTranslations('PlayerInPlay');
  const tTourn = useTranslations('Tournament');

  const prevMatchesRef = useRef<Map<string, MatchRow>>(new Map());
  const prevBoardsRef = useRef<Map<string, BoardRow>>(new Map());
  const isInitialMountRef = useRef(true);

  useEffect(() => {
    // Skip initial mount to prevent alerting for historical matches already in progress
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      prevMatchesRef.current = new Map(matches.map((m) => [m.id, m]));
      prevBoardsRef.current = new Map(boards.map((b) => [b.id, b]));
      return;
    }

    const boardMap = new Map(boards.map((b) => [b.id, b]));
    const prevMatches = prevMatchesRef.current;

    // 1. PLAYER-SPECIFIC NOTIFICATIONS
    if (playerId) {
      for (const match of matches) {
        const isPlayerInMatch = match.player1_id === playerId || match.player2_id === playerId;
        const prevMatch = prevMatches.get(match.id);

        if (isPlayerInMatch) {
          const boardNumber = match.board_id ? boardMap.get(match.board_id)?.board_number : undefined;

          // Case A: Called to board (status changed to calling or in_progress with board)
          const justAssignedBoard =
            (match.status === 'calling' || match.status === 'in_progress') &&
            Boolean(match.board_id) &&
            (!prevMatch || prevMatch.board_id !== match.board_id || prevMatch.status === 'pending');

          if (justAssignedBoard && boardNumber && settings.notifyMatchCall) {
            addNotification({
              type: 'match_call',
              title: tPlay('calledToBoard'),
              message: tPlay('boardBadge', { number: boardNumber }),
              boardNumber,
              matchId: match.id,
              tournamentId: tournament.id,
              actionUrl: `/match/${match.id}`,
              actionLabel: tPlay('boardBadge', { number: boardNumber }),
            });
          }

          // Case B: Board reassigned
          const boardChanged =
            prevMatch &&
            prevMatch.board_id &&
            match.board_id &&
            prevMatch.board_id !== match.board_id;

          if (boardChanged && boardNumber && settings.notifyBoardChange) {
            addNotification({
              type: 'board_change',
              title: tTourn('notifications.boardChangeTitle'),
              message: tTourn('notifications.boardChangeDesc', { number: boardNumber }),
              boardNumber,
              matchId: match.id,
              tournamentId: tournament.id,
              actionUrl: `/match/${match.id}`,
            });
          }
        }

        // Case C: Referee Duty Assignment
        const isReferee = match.referee_id === playerId;
        const prevReferee = prevMatch?.referee_id;
        const refereeJustAssigned =
          isReferee &&
          (prevReferee !== playerId || prevMatch?.status === 'pending') &&
          (match.status === 'calling' || match.status === 'in_progress');

        if (refereeJustAssigned && settings.notifyRefereeDuty) {
          const boardNumber = match.board_id ? boardMap.get(match.board_id)?.board_number : undefined;
          addNotification({
            type: 'referee_duty',
            title: tPlay('refereeDutyBadge'),
            message: boardNumber ? tPlay('boardBadge', { number: boardNumber }) : tPlay('refereeDuty'),
            boardNumber,
            matchId: match.id,
            tournamentId: tournament.id,
            actionUrl: `/match/${match.id}`,
            actionLabel: tPlay('refereeDuty'),
          });
        }
      }
    }

    // 2. ORGANIZER-SPECIFIC NOTIFICATIONS
    if (isOrganizer) {
      // Check if group stage finished (all matches in phase 0 completed)
      const groupMatches = matches.filter((m) => m.phase_index === 0);
      const prevGroupMatches = Array.from(prevMatches.values()).filter((m) => m.phase_index === 0);

      if (groupMatches.length > 0 && prevGroupMatches.length > 0) {
        const allCompletedNow = groupMatches.every((m) => m.status === 'completed' || m.status === 'walkover');
        const notAllCompletedBefore = prevGroupMatches.some((m) => m.status !== 'completed' && m.status !== 'walkover');

        if (allCompletedNow && notAllCompletedBefore && settings.notifyPhaseComplete) {
          addNotification({
            type: 'advancement',
            title: tTourn('notifications.groupsCompleteTitle'),
            message: tTourn('notifications.groupsCompleteDesc'),
            tournamentId: tournament.id,
            actionUrl: `/dashboard/tournaments/${tournament.id}`,
          });
        }
      }
    }

    prevMatchesRef.current = new Map(matches.map((m) => [m.id, m]));
    prevBoardsRef.current = new Map(boards.map((b) => [b.id, b]));
  }, [matches, boards, playerId, isOrganizer, tournament.id, settings, addNotification, tPlay, tTourn]);
}

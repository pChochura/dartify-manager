'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Target,
  Trophy,
  Radio,
  Swords,
  TrendingUp,
  Play,
  Download,
  Loader2,
} from '@/components/icons';
import { Dialog, DialogContent, DialogHeader, DialogBody, DialogFooter } from '@/components/ui/dialog';
import { EmptyState } from '@/components/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PlayerNameLink } from '@/components/PlayerNameLink';
import { getMatchThrowsAction, getMatchDetailsAction, fetchOnDemandMatchThrowsAction, type MatchDetailsData } from '@/app/match/actions';
import { subscribeToMatch } from '@/lib/supabase/realtime';
import { calculateMatchLiveStats } from '@/domain/match/stats';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { resolveMatchGameMode, resolveMatchLegsToWin } from '@/domain/tournament/bracket-utils';
import { loadAdHocMatch } from '@/lib/browser/adhoc-match-storage';
import { sessionStateToMatchRow, sessionThrowToRow } from '@/domain/match/session-engine';
import { useUserAccess } from '@/hooks/useUserAccess';
import { useActiveTournamentSession } from '@/hooks/useActiveTournamentSession';
import type { BoardRow, MatchRow, PlayerRow, ThrowRow, TournamentRow } from '@/types/rows';

export interface MatchThrowsModalProps {
  match?: MatchRow | null;
  matchId?: string | null;
  isOpen: boolean;
  onClose: () => void;
  players?: PlayerRow[];
  boards?: BoardRow[];
  legsToWin?: number;
  gameMode?: string;
}

export function MatchThrowsModal({
  match,
  matchId,
  isOpen,
  onClose,
  players = [],
  boards = [],
  legsToWin,
  gameMode,
}: MatchThrowsModalProps) {
  const t = useTranslations('MatchDetails');
  const tScorer = useTranslations('MatchScorer');
  const tBracket = useTranslations('Tournament.bracket');

  const [liveMatch, setLiveMatch] = useState<MatchRow | null>(match || null);
  const [fetchedData, setFetchedData] = useState<MatchDetailsData | null>(null);
  const [throws, setThrows] = useState<ThrowRow[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [selectedLeg, setSelectedLeg] = useState<number>(1);
  const [isSyncingNakka, setIsSyncingNakka] = useState<boolean>(false);

  const handleManualSyncNakka = async () => {
    if (!liveMatch?.id) return;
    setIsSyncingNakka(true);
    try {
      const fresh = await fetchOnDemandMatchThrowsAction(liveMatch.id, {
        activeStationName: liveMatch.active_station_name,
        player1Id: liveMatch.player1_id,
        player2Id: liveMatch.player2_id,
      });
      if (fresh && fresh.length > 0) {
        setThrows(fresh);
        const maxLeg = Math.max(1, ...fresh.map((th) => th.leg_number || 1));
        setSelectedLeg(maxLeg);
      }
    } catch (e) {
      console.error('Failed to sync throws manually from Nakka:', e);
    } finally {
      setIsSyncingNakka(false);
    }
  };

  // Sync state whenever open or match/matchId changes
  useEffect(() => {
    const effectiveMatchId = match?.id || matchId;
    if (!effectiveMatchId || !isOpen) {
      setThrows([]);
      setFetchedData(null);
      setLiveMatch(null);
      return;
    }

    let isMounted = true;
    setLoading(true);

    const applyAdHocFallback = () => {
      const adhoc = loadAdHocMatch(effectiveMatchId);
      if (!adhoc || !isMounted) return;

      const adhocMatch = sessionStateToMatchRow(adhoc.session);
      const adhocThrows = adhoc.session.throws.map(sessionThrowToRow);
      const p1Id = adhoc.session.player1Id || adhocMatch.player1_id || adhoc.config.player1.id;
      const p2Id = adhoc.session.player2Id || adhocMatch.player2_id || adhoc.config.player2.id;
      adhocMatch.player1_id = p1Id;
      adhocMatch.player2_id = p2Id;

      const p1Row: PlayerRow = {
        id: p1Id,
        nickname: adhoc.config.player1.name,
        tournament_id: adhoc.session.tournamentId || 'adhoc',
        check_in_status: 'checked_in',
        checked_in: true,
        checked_in_at: adhoc.session.lastModifiedAt,
        created_at: adhoc.session.lastModifiedAt,
        deleted_at: null,
        fee_paid: true,
        registration_data: null,
        seed_number: null,
        user_id: adhoc.config.player1.registeredUserId ?? null,
      };
      const p2Row: PlayerRow = {
        id: p2Id,
        nickname: adhoc.config.player2.name,
        tournament_id: adhoc.session.tournamentId || 'adhoc',
        check_in_status: 'checked_in',
        checked_in: true,
        checked_in_at: adhoc.session.lastModifiedAt,
        created_at: adhoc.session.lastModifiedAt,
        deleted_at: null,
        fee_paid: true,
        registration_data: null,
        seed_number: null,
        user_id: adhoc.config.player2.registeredUserId ?? null,
      };
      const tournRow: TournamentRow = {
        id: adhoc.session.tournamentId || 'adhoc',
        name: t('adhocMatchTitle'),
        public_slug: 'adhoc',
        organizer_id: '',
        status: adhoc.session.status,
        game_mode: adhoc.session.gameMode || '501',
        legs_to_win: adhoc.session.legsToWin,
        bracket_type: 'adhoc',
        auto_assign_boards: false,
        board_dispatch_mode: 'manual',
        board_group_assignments: null,
        boards_count: 0,
        created_at: adhoc.session.lastModifiedAt,
        deleted_at: null,
        has_group_referees: false,
        is_private: true,
        max_players: 2,
        password: null,
        phases: null,
        registration_fields: null,
        updated_at: adhoc.session.lastModifiedAt,
        parent_tournament_id: null,
        division_name: null,
        is_consolation: false,
        consolation_source_id: null,
        assigned_boards: null,
        starts_at: null,
        check_in_deadline: null,
        allow_late_registration: false,
        require_password_for_registration: false,
        requires_fee: false,
        entry_fee_amount: null,
        max_turns_per_leg: null,
        who_starts_resolver: false,
        league_season_id: null,
        club_id: null,
        round_number: null,
        team_format: 'singles',
        doubles_registration_mode: 'individual',
        doubles_rotation_mode: 'leg_reset',
        cloned_from_id: null,
        is_draft: false,
      };

      setFetchedData({
        match: adhocMatch,
        player1: p1Row,
        player2: p2Row,
        referee: null,
        board: null,
        tournament: tournRow,
        throws: adhocThrows,
      });
      setLiveMatch(adhocMatch);
      setThrows(adhocThrows);
      const maxLeg = Math.max(1, ...adhocThrows.map((th) => th.leg_number || 1));
      setSelectedLeg(maxLeg);
    };

    if (match) {
      setLiveMatch(match);
      const initialLeg = match.current_leg || 1;
      setSelectedLeg(initialLeg);

      // Fetch throws on-demand (downloads from Nakka if not yet stored or if ephemeral)
      fetchOnDemandMatchThrowsAction(match.id, {
        activeStationName: match.active_station_name,
        player1Id: match.player1_id,
        player2Id: match.player2_id,
      })
        .then((data) => {
          if (isMounted) {
            const safeData = data ?? [];
            if (safeData.length > 0) {
              setThrows(safeData);
              const available = Array.from(new Set(safeData.map((th) => th.leg_number || 1))).sort((a, b) => a - b);
              const targetLeg =
                match.status === 'completed' || match.status === 'walkover'
                  ? available[available.length - 1]
                  : match.current_leg && available.includes(match.current_leg)
                  ? match.current_leg
                  : available[available.length - 1] || 1;
              setSelectedLeg(targetLeg);
            } else {
              applyAdHocFallback();
            }
          }
        })
        .catch(() => {
          if (isMounted) applyAdHocFallback();
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });
    } else if (matchId) {
      getMatchDetailsAction(matchId)
        .then(async (details) => {
          if (isMounted && details) {
            setFetchedData(details);
            setLiveMatch(details.match);
            let safeThrows = details.throws ?? [];
            if (safeThrows.length === 0) {
              const onDemand = await fetchOnDemandMatchThrowsAction(details.match.id, {
                activeStationName: details.match.active_station_name,
                player1Id: details.match.player1_id,
                player2Id: details.match.player2_id,
              });
              if (onDemand && onDemand.length > 0) {
                safeThrows = onDemand;
              }
            }
            setThrows(safeThrows);
            const m = details.match;
            const available = Array.from(new Set(safeThrows.map((th: ThrowRow) => th.leg_number || 1))).sort((a, b) => a - b);
            if (m.status === 'completed' || m.status === 'walkover') {
              const maxLeg = available.length > 0 ? available[available.length - 1] : 1;
              setSelectedLeg(maxLeg);
            } else {
              const targetLeg = m.current_leg && available.includes(m.current_leg) ? m.current_leg : (available[available.length - 1] || 1);
              setSelectedLeg(targetLeg);
            }
          } else if (isMounted) {
            applyAdHocFallback();
          }
        })
        .catch(() => {
          if (isMounted) applyAdHocFallback();
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });
    }

    return () => {
      isMounted = false;
    };
  }, [match, matchId, isOpen, t]);

  const effectiveMatchId = match?.id || matchId;
  const currentMatch = liveMatch || match || fetchedData?.match || null;
  const isAdHoc = Boolean(
    currentMatch?.tournament_id === 'adhoc' ||
    currentMatch?.id.startsWith('adhoc') ||
    fetchedData?.tournament?.bracket_type === 'adhoc' ||
    fetchedData?.tournament?.name === 'Ad-Hoc Match' ||
    fetchedData?.tournament?.public_slug?.startsWith('adhoc')
  );

  // Realtime subscription for match and throw changes
  useEffect(() => {
    const isUuid = effectiveMatchId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(effectiveMatchId);
    if (!effectiveMatchId || !isOpen || !isUuid) return;

    const unsubscribe = subscribeToMatch(effectiveMatchId, {
      onMatchUpdate: (updatedMatch) => {
        setLiveMatch(updatedMatch);
        if (updatedMatch.current_leg) {
          setSelectedLeg((curr) => Math.max(curr, updatedMatch.current_leg));
        }
        void getMatchThrowsAction(updatedMatch.id).then((data) => {
          if (data) {
            setThrows(data);
          }
        });
      },
      onThrowInserted: (newThrow) => {
        setThrows((prev) => {
          const index = prev.findIndex((th) => th.id === newThrow.id);
          if (index >= 0) {
            const next = [...prev];
            next[index] = newThrow;
            return next;
          }
          return [...prev, newThrow];
        });
        if (newThrow.leg_number) {
          setSelectedLeg((curr) => Math.max(curr, newThrow.leg_number));
        }
      },
      onThrowUpdated: (updatedThrow) => {
        setThrows((prev) => prev.map((th) => (th.id === updatedThrow.id ? updatedThrow : th)));
      },
      onThrowDeleted: (throwId) => {
        setThrows((prev) => prev.filter((th) => th.id !== throwId));
      },
    });

    return () => {
      unsubscribe();
    };
  }, [effectiveMatchId, isOpen]);

  // Auto-sync Nakka match data every 20s while modal is open
  useEffect(() => {
    if (!isOpen || !effectiveMatchId || !liveMatch?.active_station_name?.startsWith('nakka:')) {
      return;
    }

    if (liveMatch.status === 'completed' && throws.length > 0) {
      return;
    }

    const interval = setInterval(async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      try {
        const fresh = await fetchOnDemandMatchThrowsAction(effectiveMatchId, {
          activeStationName: liveMatch.active_station_name,
          player1Id: liveMatch.player1_id,
          player2Id: liveMatch.player2_id,
        });
        if (fresh && fresh.length > 0) {
          setThrows(fresh);
        }
      } catch (err) {
        console.error('[MatchThrowsModal] Auto 20s match sync error:', err);
      }
    }, 20_000);

    return () => clearInterval(interval);
  }, [
    isOpen,
    effectiveMatchId,
    liveMatch?.active_station_name,
    liveMatch?.status,
    liveMatch?.player1_id,
    liveMatch?.player2_id,
    throws.length,
  ]);

  const effectivePlayers = useMemo(() => {
    if (players && players.length > 0) return players;
    const list: PlayerRow[] = [];
    if (fetchedData?.player1) list.push(fetchedData.player1);
    if (fetchedData?.player2) list.push(fetchedData.player2);
    if (fetchedData?.referee) list.push(fetchedData.referee);
    return list;
  }, [players, fetchedData]);

  const effectiveBoards = useMemo(() => {
    if (boards && boards.length > 0) return boards;
    if (fetchedData?.board) return [fetchedData.board];
    return [];
  }, [boards, fetchedData]);

  const playerMap = useMemo(() => new Map(effectivePlayers.map((p) => [p.id, p])), [effectivePlayers]);
  const boardMap = useMemo(() => new Map(effectiveBoards.map((b) => [b.id, b])), [effectiveBoards]);

  const effectiveLegsToWin = resolveMatchLegsToWin({
    match: currentMatch,
    tournament: fetchedData?.tournament,
    overrideLegsToWin: legsToWin,
  });
  const effectiveGameMode = resolveMatchGameMode({
    match: currentMatch,
    tournament: fetchedData?.tournament,
    throws,
    overrideGameMode: gameMode,
  });

  const p1 = useMemo(() => {
    if (!currentMatch?.player1_id) return fetchedData?.player1 || null;
    return (
      playerMap.get(currentMatch.player1_id) ||
      fetchedData?.player1 ||
      (effectivePlayers.find((p) => p.id === currentMatch.player1_id) ?? null) ||
      ({ id: currentMatch.player1_id, nickname: 'Player 1' } as PlayerRow)
    );
  }, [currentMatch?.player1_id, playerMap, fetchedData?.player1, effectivePlayers]);

  const p2 = useMemo(() => {
    if (!currentMatch?.player2_id) return fetchedData?.player2 || null;
    return (
      playerMap.get(currentMatch.player2_id) ||
      fetchedData?.player2 ||
      (effectivePlayers.find((p) => p.id === currentMatch.player2_id) ?? null) ||
      ({ id: currentMatch.player2_id, nickname: 'Player 2' } as PlayerRow)
    );
  }, [currentMatch?.player2_id, playerMap, fetchedData?.player2, effectivePlayers]);
  const p1Id = p1?.id || currentMatch?.player1_id;
  const p2Id = p2?.id || currentMatch?.player2_id;
  const referee = currentMatch?.referee_id ? playerMap.get(currentMatch.referee_id) : null;
  const board = currentMatch?.board_id ? boardMap.get(currentMatch.board_id) : null;

  const isInProgress = currentMatch?.status === 'in_progress';
  const isCalling = currentMatch?.status === 'calling';
  const isCompleted = currentMatch?.status === 'completed' || currentMatch?.status === 'walkover';

  const userAccess = useUserAccess();
  const { activeSessions } = useActiveTournamentSession();

  const isViewerPlaying = useMemo(() => {
    if (!currentMatch) return false;
    if (isAdHoc) return true;

    const currentUserId = userAccess.userId;
    const activePlayerIds = new Set(
      activeSessions
        .filter((s) => s.tournamentId === currentMatch.tournament_id || !currentMatch.tournament_id)
        .map((s) => s.playerId)
    );

    if (typeof window !== 'undefined' && currentMatch.tournament_id) {
      const storedLocalPlayerId = window.localStorage.getItem(`dartify_player_id_${currentMatch.tournament_id}`);
      if (storedLocalPlayerId) activePlayerIds.add(storedLocalPlayerId);
    }

    if (p1Id && activePlayerIds.has(p1Id)) return true;
    if (p2Id && activePlayerIds.has(p2Id)) return true;

    if (currentUserId) {
      const p1User = p1?.user_id || (p1?.registration_data as Record<string, unknown> | null)?.user_id;
      const p2User = p2?.user_id || (p2?.registration_data as Record<string, unknown> | null)?.user_id;

      if (p1User === currentUserId || p2User === currentUserId) return true;

      const p1Doubles1 = (p1 as unknown as Record<string, unknown>)?.team_player1_user_id;
      const p1Doubles2 = (p1 as unknown as Record<string, unknown>)?.team_player2_user_id;
      const p2Doubles1 = (p2 as unknown as Record<string, unknown>)?.team_player1_user_id;
      const p2Doubles2 = (p2 as unknown as Record<string, unknown>)?.team_player2_user_id;

      if (
        p1Doubles1 === currentUserId ||
        p1Doubles2 === currentUserId ||
        p2Doubles1 === currentUserId ||
        p2Doubles2 === currentUserId
      ) {
        return true;
      }
    }

    return false;
  }, [currentMatch, isAdHoc, userAccess.userId, activeSessions, p1Id, p2Id, p1, p2]);

  // Overall match live stats
  const { player1: p1Stats, player2: p2Stats } = useMemo(
    () => calculateMatchLiveStats(p1Id, p2Id, throws, selectedLeg),
    [p1Id, p2Id, throws, selectedLeg]
  );

  // Available legs
  const availableLegs = useMemo(() => {
    const safeThrows = throws ?? [];
    const recordedLegs = safeThrows.map((th) => th.leg_number || 1);
    const maxLeg = Math.max(1, currentMatch?.current_leg || 1, ...recordedLegs);
    return Array.from({ length: maxLeg }, (_, i) => i + 1);
  }, [throws, currentMatch?.current_leg]);

  // Turn-by-turn visits for the selected leg
  const roundRows = useMemo(() => {
    const safeThrows = throws ?? [];
    const p1Throws = safeThrows
      .filter(
        (th) =>
          th.leg_number === selectedLeg &&
          (th.thrower_slot === 1 ||
            th.player_id === p1Id ||
            th.player_id === 'p1' ||
            (p1?.user_id && th.player_id === p1.user_id))
      )
      .sort((a, b) => {
        if (a.round_number !== b.round_number) return a.round_number - b.round_number;
        const aT = a.created_at ? new Date(a.created_at).getTime() : 0;
        const bT = b.created_at ? new Date(b.created_at).getTime() : 0;
        return aT - bT;
      });

    const p2Throws = safeThrows
      .filter(
        (th) =>
          th.leg_number === selectedLeg &&
          (th.thrower_slot === 2 ||
            th.player_id === p2Id ||
            th.player_id === 'p2' ||
            (p2?.user_id && th.player_id === p2.user_id))
      )
      .sort((a, b) => {
        if (a.round_number !== b.round_number) return a.round_number - b.round_number;
        const aT = a.created_at ? new Date(a.created_at).getTime() : 0;
        const bT = b.created_at ? new Date(b.created_at).getTime() : 0;
        return aT - bT;
      });

    const roundNumbers = Array.from(
      new Set([
        ...p1Throws.map((t) => t.round_number || 1),
        ...p2Throws.map((t) => t.round_number || 1),
      ])
    ).sort((a, b) => a - b);

    if (roundNumbers.length === 0 && (p1Throws.length > 0 || p2Throws.length > 0)) {
      const maxLen = Math.max(p1Throws.length, p2Throws.length);
      for (let i = 0; i < maxLen; i++) roundNumbers.push(i + 1);
    }

    return roundNumbers.map((r, idx) => ({
      roundNumber: r,
      p1Throw: p1Throws.find((t) => (t.round_number || idx + 1) === r) || p1Throws[idx] || null,
      p2Throw: p2Throws.find((t) => (t.round_number || idx + 1) === r) || p2Throws[idx] || null,
    }));
  }, [throws, selectedLeg, p1Id, p2Id, p1?.user_id, p2?.user_id]);

  if (!isOpen) return null;

  if (!currentMatch) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent size="lg">
          {/* Top Bar Skeleton */}
          <DialogHeader
            icon={<Swords className="size-5 text-muted-foreground shrink-0" />}
            title={<div className="h-5 w-44 bg-muted/30 rounded-lg animate-pulse" />}
            onClose={onClose}
          />

          {/* Skeleton Body */}
          <DialogBody className="p-0 gap-0 divide-y divide-border/40 min-w-0 max-w-full overflow-x-hidden">
            {/* Hero Skeleton */}
            <div className="p-3 sm:p-5 bg-gradient-to-b from-muted/20 via-transparent to-transparent flex flex-col gap-4 animate-pulse min-w-0 max-w-full overflow-hidden">
              <div className="grid grid-cols-[1fr_auto_1fr] sm:grid-cols-7 items-center gap-1.5 sm:gap-2 w-full min-w-0">
                <div className="col-span-1 sm:col-span-3 rounded-2xl p-3 sm:p-4 border border-border/40 bg-card/30 flex flex-col gap-3 min-w-0">
                  <div className="h-5 w-20 sm:w-28 bg-muted/30 rounded" />
                  <div className="flex justify-between items-baseline pt-2 border-t border-border/20">
                    <div className="h-7 sm:h-8 w-12 sm:w-16 bg-muted/25 rounded" />
                    <div className="h-5 sm:h-6 w-6 sm:w-8 bg-muted/20 rounded" />
                  </div>
                </div>
                <div className="col-span-1 flex flex-col items-center justify-center text-center gap-1.5 px-1 shrink-0">
                  <span className="font-mono text-xs sm:text-base font-black text-muted-foreground/40">VS</span>
                  <div className="h-3.5 sm:h-4 w-10 sm:w-12 bg-muted/20 rounded" />
                </div>
                <div className="col-span-1 sm:col-span-3 rounded-2xl p-3 sm:p-4 border border-border/40 bg-card/30 flex flex-col gap-3 min-w-0">
                  <div className="h-5 w-20 sm:w-28 bg-muted/30 rounded" />
                  <div className="flex justify-between items-baseline pt-2 border-t border-border/20">
                    <div className="h-7 sm:h-8 w-12 sm:w-16 bg-muted/25 rounded" />
                    <div className="h-5 sm:h-6 w-6 sm:w-8 bg-muted/20 rounded" />
                  </div>
                </div>
              </div>
            </div>

            {/* Stats Comparison Skeleton */}
            <div className="p-4 sm:p-5 flex flex-col gap-3 animate-pulse">
              <div className="h-4 w-32 bg-muted/25 rounded" />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="rounded-xl border border-border/40 bg-card/25 p-2.5 flex flex-col items-center gap-2">
                    <div className="h-3 w-16 bg-muted/20 rounded" />
                    <div className="h-5 w-14 bg-muted/25 rounded" />
                  </div>
                ))}
              </div>
            </div>

            {/* Centered Loading Indicator */}
            <div className="py-16 flex flex-col items-center justify-center text-center gap-3">
              <div className="size-7 border-2 border-primary border-t-transparent rounded-full motion-safe:animate-spin" />
              <p className="text-xs font-semibold text-muted-foreground">{t('loadingMatchDetails')}</p>
            </div>
          </DialogBody>
        </DialogContent>
      </Dialog>
    );
  }

  const p1IsThrowing = isInProgress && currentMatch.current_turn_player_id === p1?.id;
  const p2IsThrowing = isInProgress && currentMatch.current_turn_player_id === p2?.id;

  const p1IsWinner = currentMatch.winner_id === p1?.id;
  const p2IsWinner = currentMatch.winner_id === p2?.id;

  const renderPointsBadge = (points: number, isBust: boolean | null, scoreAfter: number) => {
    if (isBust) {
      return (
        <span className="font-mono text-xs font-semibold text-muted-foreground uppercase">
          {t('bust')}
        </span>
      );
    }
    if (scoreAfter === 0) {
      return (
        <span className="font-mono text-xs font-bold text-foreground">
          {points}{' '}
          <span className="text-[10px] font-semibold text-muted-foreground uppercase">
            ({t('checkoutBadge')})
          </span>
        </span>
      );
    }
    if (points === 180) {
      return (
        <span className="font-mono text-xs font-black text-foreground">
          180!
        </span>
      );
    }
    return (
      <span className="font-mono text-xs font-semibold text-foreground">
        {points}
      </span>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="lg">
        {/* 1. Top Bar */}
        <DialogHeader
          icon={<Swords className="size-5 text-muted-foreground shrink-0" />}
          title={
            currentMatch.group_number
              ? `${tBracket('groupLetter', { letter: formatGroupLetter(currentMatch.group_number) })} • ${tBracket('match', { order: currentMatch.match_order })}`
              : isAdHoc
              ? t('adhocMatchTitle')
              : `${tBracket('round', { round: currentMatch.round })} • ${tBracket('match', { order: currentMatch.match_order })}`
          }
          description={
            <span className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              {board && (
                <Badge
                  variant="outline"
                  className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md border-border/60 bg-muted/20 gap-1 text-muted-foreground shrink-0 inline-flex items-center whitespace-nowrap"
                >
                  <Target className="size-3 text-muted-foreground shrink-0" />
                  <span>T{board.board_number}</span>
                </Badge>
              )}
              {isInProgress ? (
                <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-[10px] font-extrabold uppercase px-1.5 sm:px-2 py-0.5 gap-1 shadow-xs shrink-0 inline-flex items-center whitespace-nowrap">
                  <Radio className="size-2.5 shrink-0" />
                  <span>{t('liveMatchBadge')}</span>
                </Badge>
              ) : isCalling ? (
                <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[10px] font-extrabold uppercase px-1.5 sm:px-2 py-0.5 gap-1 shrink-0">
                  <span>{t('callingMatchBadge')}</span>
                </Badge>
              ) : isCompleted ? (
                <Badge variant="outline" className="text-amber-700 dark:text-amber-400 border-amber-500/30 bg-amber-500/10 text-[10px] font-semibold px-1.5 sm:px-2 py-0.5 shrink-0">
                  {t('completedMatchBadge')}
                </Badge>
              ) : (
                <Badge variant="outline" className="text-muted-foreground border-border/40 text-[10px] font-semibold px-1.5 sm:px-2 py-0.5 shrink-0">
                  {t('pendingMatchBadge')}
                </Badge>
              )}
            </span>
          }
          onClose={onClose}
        />

        {/* Scrollable Container */}
        <DialogBody className="p-0 gap-0 divide-y divide-border/40 min-w-0 max-w-full overflow-x-hidden">
          {/* 2. Scoreboard Hero */}
          <div className="p-3 sm:p-5 bg-gradient-to-b from-muted/20 via-transparent to-transparent flex flex-col gap-3 sm:gap-4 min-w-0 max-w-full overflow-hidden">
            <div className="grid grid-cols-[1fr_auto_1fr] sm:grid-cols-7 items-center gap-1.5 sm:gap-2 w-full min-w-0">
              {/* Player 1 Card */}
              <div
                className={`col-span-1 sm:col-span-3 rounded-2xl p-2.5 sm:p-4 border transition-all flex flex-col gap-1.5 sm:gap-2 min-w-0 overflow-hidden ${
                  p1IsWinner
                    ? 'border-amber-500/50 bg-amber-500/[0.08] ring-1 ring-amber-500/30'
                    : p1IsThrowing
                    ? 'border-primary/50 bg-primary/10'
                    : 'border-border/40 bg-card/30'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <div className="flex items-center gap-1 min-w-0 flex-1">
                    {p1IsWinner && <Trophy className="size-3.5 sm:size-4 text-amber-500 dark:text-amber-400 shrink-0" />}
                    {p1 ? (
                      <PlayerNameLink
                        name={p1.nickname}
                        fallbackId={p1.user_id || ((p1.registration_data as Record<string, unknown> | null)?.user_id as string | null)}
                        teamPlayer1Name={p1.team_player1_name}
                        teamPlayer2Name={p1.team_player2_name}
                        teamPlayer1Id={p1.team_player1_user_id}
                        teamPlayer2Id={p1.team_player2_user_id}
                        className="font-bold text-xs sm:text-base text-foreground min-w-0"
                        linkClassName="font-bold text-xs sm:text-base text-foreground hover:underline hover:text-primary truncate transition-colors min-w-0 block"
                      />
                    ) : (
                      <span className="font-semibold text-xs sm:text-sm text-muted-foreground italic truncate">
                        {tBracket('tbd')}
                      </span>
                    )}
                  </div>
                  {p1IsWinner ? (
                    <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[8px] sm:text-[9px] font-black uppercase px-1 sm:px-1.5 py-0 shadow-xs shrink-0">
                      {tBracket('winner')}
                    </Badge>
                  ) : p1IsThrowing ? (
                    <Badge className="bg-primary text-primary-foreground text-[8px] sm:text-[9px] font-extrabold uppercase px-1 sm:px-1.5 py-0 shadow-xs shrink-0">
                      {t('throwing')}
                    </Badge>
                  ) : null}
                </div>

                <div className="flex items-baseline justify-between gap-1.5 pt-1 border-t border-border/20 min-w-0">
                  <div className="flex flex-col min-w-0">
                    <span className="font-mono text-xl sm:text-3xl font-black tracking-tight text-foreground truncate">
                      {isInProgress ? currentMatch.player1_score : p1Stats.highestCheckout > 0 && isCompleted ? 0 : currentMatch.player1_score}
                    </span>
                    <span className="text-[9px] sm:text-[10px] text-muted-foreground uppercase font-semibold truncate">
                      {t('ptsRemaining')}
                    </span>
                  </div>

                  <div className="flex flex-col items-end shrink-0">
                    <span className="font-mono text-base sm:text-xl font-bold text-primary">
                      {currentMatch.player1_legs_won}
                    </span>
                    <span className="text-[9px] sm:text-[10px] text-muted-foreground uppercase font-semibold">
                      {t('legScore')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Center Match Status / Legs To Win */}
              <div className="col-span-1 flex flex-col items-center justify-center text-center gap-1 px-1 shrink-0 min-w-[50px] max-w-[70px] sm:max-w-none">
                <span className="font-mono text-sm sm:text-lg font-black text-muted-foreground tracking-widest">
                  VS
                </span>
                <Badge
                  variant="outline"
                  className="text-[9px] sm:text-[10px] font-mono px-1 sm:px-1.5 py-0.5 rounded-md border-border/50 text-muted-foreground text-center leading-tight whitespace-nowrap"
                >
                  {effectiveGameMode}
                </Badge>
                <span className="text-[8px] sm:text-[9px] text-muted-foreground text-center leading-tight line-clamp-2">
                  {t('firstToLegs', { count: effectiveLegsToWin })}
                </span>
              </div>

              {/* Player 2 Card */}
              <div
                className={`col-span-1 sm:col-span-3 rounded-2xl p-2.5 sm:p-4 border transition-all flex flex-col gap-1.5 sm:gap-2 min-w-0 overflow-hidden ${
                  p2IsWinner
                    ? 'border-amber-500/50 bg-amber-500/[0.08] ring-1 ring-amber-500/30'
                    : p2IsThrowing
                    ? 'border-primary/50 bg-primary/10'
                    : 'border-border/40 bg-card/30'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <div className="flex items-center gap-1 min-w-0 flex-1">
                    {p2IsWinner && <Trophy className="size-3.5 sm:size-4 text-amber-500 dark:text-amber-400 shrink-0" />}
                    {p2 ? (
                      <PlayerNameLink
                        name={p2.nickname}
                        fallbackId={p2.user_id || ((p2.registration_data as Record<string, unknown> | null)?.user_id as string | null)}
                        teamPlayer1Name={p2.team_player1_name}
                        teamPlayer2Name={p2.team_player2_name}
                        teamPlayer1Id={p2.team_player1_user_id}
                        teamPlayer2Id={p2.team_player2_user_id}
                        className="font-bold text-xs sm:text-base text-foreground min-w-0"
                        linkClassName="font-bold text-xs sm:text-base text-foreground hover:underline hover:text-primary truncate transition-colors min-w-0 block"
                      />
                    ) : (
                      <span className="font-semibold text-xs sm:text-sm text-muted-foreground italic truncate">
                        {tBracket('tbd')}
                      </span>
                    )}
                  </div>
                  {p2IsWinner ? (
                    <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[8px] sm:text-[9px] font-black uppercase px-1 sm:px-1.5 py-0 shadow-xs shrink-0">
                      {tBracket('winner')}
                    </Badge>
                  ) : p2IsThrowing ? (
                    <Badge className="bg-primary text-primary-foreground text-[8px] sm:text-[9px] font-extrabold uppercase px-1 sm:px-1.5 py-0 shadow-xs shrink-0">
                      {t('throwing')}
                    </Badge>
                  ) : null}
                </div>

                <div className="flex items-baseline justify-between gap-1.5 pt-1 border-t border-border/20 min-w-0">
                  <div className="flex flex-col min-w-0">
                    <span className="font-mono text-xl sm:text-3xl font-black tracking-tight text-foreground truncate">
                      {isInProgress ? currentMatch.player2_score : p2Stats.highestCheckout > 0 && isCompleted ? 0 : currentMatch.player2_score}
                    </span>
                    <span className="text-[9px] sm:text-[10px] text-muted-foreground uppercase font-semibold truncate">
                      {t('ptsRemaining')}
                    </span>
                  </div>

                  <div className="flex flex-col items-end shrink-0">
                    <span className="font-mono text-base sm:text-xl font-bold text-primary">
                      {currentMatch.player2_legs_won}
                    </span>
                    <span className="text-[9px] sm:text-[10px] text-muted-foreground uppercase font-semibold">
                      {t('legScore')}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {referee && (
              <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <span>{tScorer('referee', { name: referee.nickname })}</span>
              </div>
            )}
          </div>

          {/* 3. Match Statistics Comparison Strip */}
          <div className="p-3.5 sm:p-5 flex flex-col gap-3 min-w-0 max-w-full overflow-hidden">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary shrink-0" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
                {t('statsComparison')}
              </h4>
            </div>

            {/* Unified Divided Metric Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px rounded-2xl border border-border/40 bg-border/40 overflow-hidden">
              {/* 1. 3-Dart Average */}
              <div className="bg-card/90 p-2.5 sm:py-3.5 flex flex-col items-center text-center justify-center min-w-0">
                <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider text-center truncate max-w-full">
                  {t('threeDartAvg')}
                </span>
                {loading ? (
                  <div className="h-5 w-16 bg-muted/25 rounded animate-pulse mt-1" />
                ) : (
                  <div className="flex items-center justify-center gap-1.5 font-mono text-xs sm:text-sm font-black text-foreground mt-1 truncate max-w-full">
                    <span className={p1Stats.threeDartAvg > p2Stats.threeDartAvg ? 'text-primary' : ''}>
                      {p1Stats.threeDartAvg.toFixed(1)}
                    </span>
                    <span className="opacity-30 text-xs">/</span>
                    <span className={p2Stats.threeDartAvg > p1Stats.threeDartAvg ? 'text-primary' : ''}>
                      {p2Stats.threeDartAvg.toFixed(1)}
                    </span>
                  </div>
                )}
              </div>

              {/* 2. Double % (Checkout Accuracy) */}
              <div className="bg-card/90 p-2.5 sm:py-3.5 flex flex-col items-center text-center justify-center min-w-0">
                <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider text-center truncate max-w-full">
                  {t('doublePct')}
                </span>
                {loading ? (
                  <div className="h-5 w-16 bg-muted/25 rounded animate-pulse mt-1" />
                ) : (
                  <>
                    <div className="flex items-center justify-center gap-1.5 font-mono text-xs sm:text-sm font-black text-foreground mt-1 truncate max-w-full">
                      <span className={p1Stats.doublePercentage !== null && (p2Stats.doublePercentage === null || p1Stats.doublePercentage > p2Stats.doublePercentage) ? 'text-primary' : ''}>
                        {p1Stats.doublePercentage !== null ? `${p1Stats.doublePercentage}%` : '—'}
                      </span>
                      <span className="opacity-30 text-xs">/</span>
                      <span className={p2Stats.doublePercentage !== null && (p1Stats.doublePercentage === null || p2Stats.doublePercentage > p1Stats.doublePercentage) ? 'text-primary' : ''}>
                        {p2Stats.doublePercentage !== null ? `${p2Stats.doublePercentage}%` : '—'}
                      </span>
                    </div>
                    <span className="text-[9px] font-mono text-muted-foreground/75 mt-0.5 whitespace-nowrap">
                      {p1Stats.doublesHit}/{p1Stats.doublesAttempts} vs {p2Stats.doublesHit}/{p2Stats.doublesAttempts}
                    </span>
                  </>
                )}
              </div>

              {/* 3. Highest Checkout */}
              <div className="bg-card/90 p-2.5 sm:py-3.5 flex flex-col items-center text-center justify-center min-w-0">
                <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider text-center truncate max-w-full">
                  {t('highestCheckout')}
                </span>
                {loading ? (
                  <div className="h-5 w-14 bg-muted/25 rounded animate-pulse mt-1" />
                ) : (
                  <div className="flex items-center justify-center gap-1.5 font-mono text-xs sm:text-sm font-black text-foreground mt-1 truncate max-w-full">
                    <span className={p1Stats.highestCheckout > p2Stats.highestCheckout ? 'text-primary' : ''}>
                      {p1Stats.highestCheckout > 0 ? p1Stats.highestCheckout : t('noCheckout')}
                    </span>
                    <span className="opacity-30 text-xs">/</span>
                    <span className={p2Stats.highestCheckout > p1Stats.highestCheckout ? 'text-primary' : ''}>
                      {p2Stats.highestCheckout > 0 ? p2Stats.highestCheckout : t('noCheckout')}
                    </span>
                  </div>
                )}
              </div>

              {/* 4. Darts Thrown */}
              <div className="bg-card/90 p-2.5 sm:py-3.5 flex flex-col items-center text-center justify-center min-w-0">
                <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider text-center truncate max-w-full">
                  {t('dartsThrown')}
                </span>
                {loading ? (
                  <div className="h-5 w-12 bg-muted/25 rounded animate-pulse mt-1" />
                ) : (
                  <div className="flex items-center justify-center gap-1.5 font-mono text-xs sm:text-sm font-black text-foreground mt-1 truncate max-w-full">
                    <span>{p1Stats.dartsThrown}</span>
                    <span className="opacity-30 text-xs">/</span>
                    <span>{p2Stats.dartsThrown}</span>
                  </div>
                )}
              </div>

              {/* 5. Milestones: 100+ • 140+ • 180 */}
              <div className="bg-card/90 p-2.5 sm:py-3.5 flex flex-col items-center text-center justify-center min-w-0">
                <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider text-center truncate max-w-full">
                  100+ • 140+ • 180
                </span>
                {loading ? (
                  <div className="h-5 w-20 bg-muted/25 rounded animate-pulse mt-1" />
                ) : (
                  <>
                    <div className="flex items-center justify-center gap-1 font-mono text-xs sm:text-sm font-black text-foreground mt-1 truncate max-w-full">
                      <span>{p1Stats.tons + p1Stats.highTons + p1Stats.maxes}</span>
                      <span className="opacity-30 text-xs">/</span>
                      <span>{p2Stats.tons + p2Stats.highTons + p2Stats.maxes}</span>
                    </div>
                    <span className="text-[9px] font-mono text-muted-foreground/75 mt-0.5 whitespace-nowrap">
                      {`${p1Stats.tons}/${p1Stats.highTons}/${p1Stats.maxes}`} vs {`${p2Stats.tons}/${p2Stats.highTons}/${p2Stats.maxes}`}
                    </span>
                  </>
                )}
              </div>

              {/* 6. High Finishes (100+) */}
              <div className="bg-card/90 p-2.5 sm:py-3.5 flex flex-col items-center text-center justify-center min-w-0">
                <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider text-center truncate max-w-full">
                  {t('highFinishes')}
                </span>
                {loading ? (
                  <div className="h-5 w-14 bg-muted/25 rounded animate-pulse mt-1" />
                ) : (
                  <>
                    <div className="flex items-center justify-center gap-1.5 font-mono text-xs sm:text-sm font-black text-foreground mt-1 truncate max-w-full">
                      <span className={p1Stats.highFinishes.length > p2Stats.highFinishes.length ? 'text-primary' : ''}>
                        {p1Stats.highFinishes.length}
                      </span>
                      <span className="opacity-30 text-xs">/</span>
                      <span className={p2Stats.highFinishes.length > p1Stats.highFinishes.length ? 'text-primary' : ''}>
                        {p2Stats.highFinishes.length}
                      </span>
                    </div>
                    <span className="text-[9px] font-mono text-muted-foreground/75 mt-0.5 truncate max-w-full">
                      {p1Stats.highFinishes.length > 0 || p2Stats.highFinishes.length > 0
                        ? `${p1Stats.highFinishes.length > 0 ? p1Stats.highFinishes.join(',') : '—'} vs ${p2Stats.highFinishes.length > 0 ? p2Stats.highFinishes.join(',') : '—'}`
                        : '—'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* 4. Leg Tabs & Turn-by-Turn History */}
          <div className="p-3.5 sm:p-5 flex flex-col gap-3 sm:gap-4 min-w-0 max-w-full overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground shrink-0">
                {t('throwsHistory')}
              </h4>

              {/* Unboxed Leg Selector Tabs */}
              {availableLegs.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto stylized-scrollbar py-0.5 min-w-0 max-w-full">
                  {availableLegs.map((leg) => {
                    const isSelected = selectedLeg === leg;
                    return (
                      <Button
                        key={leg}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedLeg(leg)}
                        className={`h-8 px-3 rounded-control text-xs transition-all font-mono ${
                          isSelected
                            ? 'bg-card text-foreground font-bold border border-border/60'
                            : 'border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                        }`}
                      >
                        {t('legTab', { number: leg })}
                      </Button>
                    );
                  })}
                </div>
              )}
            </div>

            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center text-center gap-2">
                <div className="size-6 border-2 border-primary border-t-transparent rounded-full motion-safe:animate-spin" />
                <p className="text-xs text-muted-foreground">{t('loadingThrows')}</p>
              </div>
            ) : roundRows.length === 0 ? (
              <EmptyState
                size="compact"
                icon={<Target />}
                title={t('noThrowsYetTitle')}
                description={t('noThrowsYetDesc')}
                action={
                  liveMatch?.active_station_name?.startsWith('nakka:') ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={isSyncingNakka}
                      onClick={handleManualSyncNakka}
                    >
                      {isSyncingNakka ? (
                        <Loader2 className="size-3.5 mr-1.5 motion-safe:animate-spin" />
                      ) : (
                        <Download className="size-3.5 mr-1.5" />
                      )}
                      {isSyncingNakka ? t('syncingNakkaThrows') : t('syncNakkaThrows')}
                    </Button>
                  ) : null
                }
              />
            ) : (
              <div className="flex flex-col gap-2.5 w-full min-w-0">
                {/* Selected Leg Stats Strip */}
                <div className="flex items-center justify-between px-3 py-2 rounded-control border border-border/40 bg-card/20 text-xs font-mono">
                  <span className="text-[11px] text-muted-foreground font-sans font-semibold">
                    {t('legAverageLabel', { number: selectedLeg })}
                  </span>
                  <div className="flex items-center gap-3 font-bold text-foreground">
                    <div className="flex items-center gap-1">
                      <span className="text-muted-foreground text-[11px] font-sans truncate max-w-[90px]">
                        {p1?.nickname || 'P1'}:
                      </span>
                      <span
                        className={
                          p1Stats.legAverages[selectedLeg] !== undefined &&
                          p2Stats.legAverages[selectedLeg] !== undefined &&
                          p1Stats.legAverages[selectedLeg] > p2Stats.legAverages[selectedLeg]
                            ? 'text-primary'
                            : ''
                        }
                      >
                        {p1Stats.legAverages[selectedLeg] !== undefined
                          ? p1Stats.legAverages[selectedLeg].toFixed(1)
                          : '—'}
                      </span>
                    </div>
                    <span className="text-muted-foreground/30">•</span>
                    <div className="flex items-center gap-1">
                      <span className="text-muted-foreground text-[11px] font-sans truncate max-w-[90px]">
                        {p2?.nickname || 'P2'}:
                      </span>
                      <span
                        className={
                          p1Stats.legAverages[selectedLeg] !== undefined &&
                          p2Stats.legAverages[selectedLeg] !== undefined &&
                          p2Stats.legAverages[selectedLeg] > p1Stats.legAverages[selectedLeg]
                            ? 'text-primary'
                            : ''
                        }
                      >
                        {p2Stats.legAverages[selectedLeg] !== undefined
                          ? p2Stats.legAverages[selectedLeg].toFixed(1)
                          : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="w-full max-w-full min-w-0 rounded-control border border-border/40 overflow-x-auto bg-card/15">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border/40 bg-muted/10 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                      <th className="py-2.5 px-3 text-center w-12">{t('turnHeader')}</th>
                      <th className="py-2.5 px-3 text-left min-w-[90px] sm:min-w-[120px] truncate">
                        {p1?.nickname || 'Player 1'}
                      </th>
                      <th className="py-2.5 px-3 text-right w-16">{t('remainingHeader')}</th>
                      <th className="py-2.5 px-3 text-left min-w-[90px] sm:min-w-[120px] border-l border-border/30 truncate">
                        {p2?.nickname || 'Player 2'}
                      </th>
                      <th className="py-2.5 px-3 text-right w-16">{t('remainingHeader')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/20 font-mono">
                    {roundRows.map(({ roundNumber, p1Throw, p2Throw }) => (
                      <tr
                        key={roundNumber}
                        className="hover:bg-muted/10 transition-colors"
                      >
                        {/* Round # */}
                        <td className="py-2 px-3 text-center text-[11px] text-muted-foreground/70 font-semibold">
                          #{roundNumber}
                        </td>

                        {/* Player 1 visit */}
                        <td className="py-2 px-3">
                          {p1Throw ? (
                            <div className="flex items-center gap-2">
                              {renderPointsBadge(
                                p1Throw.points_scored,
                                p1Throw.is_bust,
                                p1Throw.score_after
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground/30">—</span>
                          )}
                        </td>

                        {/* Player 1 remaining */}
                        <td className="py-2 px-3 text-right font-bold text-foreground">
                          {p1Throw ? p1Throw.score_after : '—'}
                        </td>

                        {/* Player 2 visit */}
                        <td className="py-2 px-3 border-l border-border/30">
                          {p2Throw ? (
                            <div className="flex items-center gap-2">
                              {renderPointsBadge(
                                p2Throw.points_scored,
                                p2Throw.is_bust,
                                p2Throw.score_after
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground/30">—</span>
                          )}
                        </td>

                        {/* Player 2 remaining */}
                        <td className="py-2 px-3 text-right font-bold text-foreground">
                          {p2Throw ? p2Throw.score_after : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          </div>
        </DialogBody>

        {isInProgress && isViewerPlaying && (
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="h-9 px-4 rounded-xl"
            >
              {t('close')}
            </Button>
            <Button
              asChild
              size="sm"
              className="h-9 px-4 rounded-xl font-bold bg-primary-solid text-primary-foreground hover:bg-primary-solid/90 gap-1.5 shadow-sm"
            >
              <Link href={isAdHoc ? `/play/${currentMatch.id}` : `/scorer?match=${currentMatch.id}`}>
                <Play className="size-3.5" />
                <span>{t('openScorer')}</span>
              </Link>
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

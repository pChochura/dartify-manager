'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  X,
  Target,
  Trophy,
  Radio,
  Swords,
  TrendingUp,
  ExternalLink,
} from '@/components/icons';
import { Dialog, DialogContent, DialogHeader, DialogBody } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getMatchThrowsAction, getMatchDetailsAction, type MatchDetailsData } from '@/app/match/actions';
import { subscribeToMatch } from '@/lib/supabase/realtime';
import { calculateMatchLiveStats } from '@/domain/match/stats';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { resolveMatchGameMode, resolveMatchLegsToWin } from '@/domain/tournament/bracket-utils';
import type { BoardRow, MatchRow, PlayerRow, ThrowRow } from '@/types/rows';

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

    if (match) {
      setLiveMatch(match);
      const initialLeg = match.current_leg || 1;
      setSelectedLeg(initialLeg);

      getMatchThrowsAction(match.id)
        .then((data) => {
          if (isMounted) {
            setThrows(data);
            if (match.status === 'completed' || match.status === 'walkover') {
              const maxLeg = Math.max(1, ...data.map((th) => th.leg_number || 1));
              setSelectedLeg(maxLeg);
            }
          }
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });
    } else if (matchId) {
      getMatchDetailsAction(matchId)
        .then((details) => {
          if (isMounted && details) {
            setFetchedData(details);
            setLiveMatch(details.match);
            setThrows(details.throws);
            const m = details.match;
            if (m.status === 'completed' || m.status === 'walkover') {
              const maxLeg = Math.max(1, ...details.throws.map((th) => th.leg_number || 1));
              setSelectedLeg(maxLeg);
            } else {
              setSelectedLeg(m.current_leg || 1);
            }
          }
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });
    }

    return () => {
      isMounted = false;
    };
  }, [match, matchId, isOpen]);

  const currentMatch = liveMatch || match || fetchedData?.match || null;

  // Realtime subscription for in-progress or calling matches
  useEffect(() => {
    if (!currentMatch || !isOpen) return;
    if (currentMatch.status !== 'in_progress' && currentMatch.status !== 'calling') return;

    const unsubscribe = subscribeToMatch(currentMatch.id, {
      onMatchUpdate: (updatedMatch) => {
        setLiveMatch(updatedMatch);
        if (updatedMatch.current_leg) {
          setSelectedLeg((curr) => Math.max(curr, updatedMatch.current_leg));
        }
      },
      onThrowInserted: (newThrow) => {
        setThrows((prev) => {
          if (prev.some((th) => th.id === newThrow.id)) return prev;
          return [...prev, newThrow];
        });
        if (newThrow.leg_number) {
          setSelectedLeg((curr) => Math.max(curr, newThrow.leg_number));
        }
      },
      onThrowDeleted: (throwId) => {
        setThrows((prev) => prev.filter((th) => th.id !== throwId));
      },
    });

    return () => {
      unsubscribe();
    };
  }, [currentMatch, isOpen]);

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

  const p1 = currentMatch?.player1_id ? playerMap.get(currentMatch.player1_id) : null;
  const p2 = currentMatch?.player2_id ? playerMap.get(currentMatch.player2_id) : null;
  const referee = currentMatch?.referee_id ? playerMap.get(currentMatch.referee_id) : null;
  const board = currentMatch?.board_id ? boardMap.get(currentMatch.board_id) : null;

  const isInProgress = currentMatch?.status === 'in_progress';
  const isCalling = currentMatch?.status === 'calling';
  const isCompleted = currentMatch?.status === 'completed' || currentMatch?.status === 'walkover';

  // Overall match live stats
  const { player1: p1Stats, player2: p2Stats } = useMemo(
    () => calculateMatchLiveStats(p1?.id, p2?.id, throws, selectedLeg),
    [p1?.id, p2?.id, throws, selectedLeg]
  );

  // Available legs
  const availableLegs = useMemo(() => {
    const recordedLegs = throws.map((th) => th.leg_number || 1);
    const maxLeg = Math.max(1, currentMatch?.current_leg || 1, ...recordedLegs);
    return Array.from({ length: maxLeg }, (_, i) => i + 1);
  }, [throws, currentMatch?.current_leg]);

  // Turn-by-turn visits for the selected leg
  const roundRows = useMemo(() => {
    const p1Throws = throws
      .filter((th) => th.leg_number === selectedLeg && th.player_id === p1?.id)
      .sort((a, b) => {
        if (a.round_number !== b.round_number) return a.round_number - b.round_number;
        const aT = a.created_at ? new Date(a.created_at).getTime() : 0;
        const bT = b.created_at ? new Date(b.created_at).getTime() : 0;
        return aT - bT;
      });

    const p2Throws = throws
      .filter((th) => th.leg_number === selectedLeg && th.player_id === p2?.id)
      .sort((a, b) => {
        if (a.round_number !== b.round_number) return a.round_number - b.round_number;
        const aT = a.created_at ? new Date(a.created_at).getTime() : 0;
        const bT = b.created_at ? new Date(b.created_at).getTime() : 0;
        return aT - bT;
      });

    const maxRounds = Math.max(p1Throws.length, p2Throws.length);
    const rows = [];

    for (let i = 0; i < maxRounds; i++) {
      const t1 = p1Throws[i] || null;
      const t2 = p2Throws[i] || null;

      rows.push({
        roundNumber: i + 1,
        p1Throw: t1,
        p2Throw: t2,
      });
    }

    return rows;
  }, [throws, selectedLeg, p1?.id, p2?.id]);

  if (!isOpen) return null;

  if (!currentMatch) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="w-full max-w-[calc(100vw-2rem)] sm:max-w-3xl overflow-hidden">
          {/* Top Bar Skeleton */}
          <DialogHeader onClose={onClose}>
            <div className="flex items-center gap-2.5 min-w-0">
              <Swords className="size-5 text-muted-foreground shrink-0" />
              <div className="h-5 w-44 bg-muted/30 rounded-lg animate-pulse" />
            </div>
          </DialogHeader>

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
      <DialogContent className="w-full max-w-[calc(100vw-2rem)] sm:max-w-3xl overflow-hidden">
        {/* 1. Top Bar */}
        <DialogHeader showCloseButton={false}>
          <div className="flex items-center justify-between gap-2 w-full min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Swords className="size-4.5 text-muted-foreground shrink-0" />
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-wrap">
                <span className="text-xs sm:text-sm font-bold text-foreground truncate max-w-[160px] sm:max-w-none">
                  {currentMatch.group_number
                    ? `${tBracket('groupLetter', { letter: formatGroupLetter(currentMatch.group_number) })} • ${tBracket('match', { order: currentMatch.match_order })}`
                    : `${tBracket('round', { round: currentMatch.round })} • ${tBracket('match', { order: currentMatch.match_order })}`}
                </span>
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
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {currentMatch && (
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 shrink-0 border-0 shadow-none"
                  title={t('viewPublicPage')}
                >
                  <Link href={`/match/${currentMatch.id}`}>
                    <ExternalLink className="size-4" />
                    <span className="sr-only">{t('viewPublicPage')}</span>
                  </Link>
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors shrink-0 flex items-center justify-center cursor-pointer border-0 shadow-none"
                aria-label={t('close')}
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>
        </DialogHeader>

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
                      <Link
                        href={`/player/${p1.user_id || p1.id}`}
                        className="font-bold text-xs sm:text-base text-foreground hover:underline hover:text-primary truncate transition-colors min-w-0 block"
                        title={p1.nickname}
                      >
                        {p1.nickname}
                      </Link>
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
                      <Link
                        href={`/player/${p2.user_id || p2.id}`}
                        className="font-bold text-xs sm:text-base text-foreground hover:underline hover:text-primary truncate transition-colors min-w-0 block"
                        title={p2.nickname}
                      >
                        {p2.nickname}
                      </Link>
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

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-2.5 min-w-0">
              {/* 3-Dart Average */}
              <div className="rounded-xl border border-border/40 bg-card/25 p-2 sm:p-2.5 flex flex-col items-center text-center min-w-0 overflow-hidden">
                <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider truncate max-w-full">
                  {t('threeDartAvg')}
                </span>
                {loading ? (
                  <div className="h-5 w-16 bg-muted/25 rounded animate-pulse mt-1" />
                ) : (
                  <div className="flex items-center justify-center gap-2 sm:gap-3 font-mono text-xs sm:text-sm font-black text-foreground mt-1 truncate max-w-full">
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

              {/* Darts Thrown */}
              <div className="rounded-xl border border-border/40 bg-card/25 p-2 sm:p-2.5 flex flex-col items-center text-center min-w-0 overflow-hidden">
                <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider truncate max-w-full">
                  {t('dartsThrown')}
                </span>
                {loading ? (
                  <div className="h-5 w-12 bg-muted/25 rounded animate-pulse mt-1" />
                ) : (
                  <div className="flex items-center justify-center gap-2 sm:gap-3 font-mono text-xs sm:text-sm font-black text-foreground mt-1 truncate max-w-full">
                    <span>{p1Stats.dartsThrown}</span>
                    <span className="opacity-30 text-xs">/</span>
                    <span>{p2Stats.dartsThrown}</span>
                  </div>
                )}
              </div>

              {/* Milestones: 100+ / 140+ / 180 */}
              <div className="rounded-xl border border-border/40 bg-card/25 p-2 sm:p-2.5 flex flex-col items-center text-center min-w-0 overflow-hidden">
                <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider truncate max-w-full">
                  100+ • 140+ • 180
                </span>
                {loading ? (
                  <div className="h-5 w-20 bg-muted/25 rounded animate-pulse mt-1" />
                ) : (
                  <div className="flex items-center justify-center gap-1 font-mono text-[11px] sm:text-xs font-bold text-foreground mt-1 truncate max-w-full">
                    <span>{`${p1Stats.tons}/${p1Stats.highTons}/${p1Stats.maxes}`}</span>
                    <span className="opacity-30 text-xs px-0.5">vs</span>
                    <span>{`${p2Stats.tons}/${p2Stats.highTons}/${p2Stats.maxes}`}</span>
                  </div>
                )}
              </div>

              {/* Highest Checkout */}
              <div className="rounded-xl border border-border/40 bg-card/25 p-2 sm:p-2.5 flex flex-col items-center text-center min-w-0 overflow-hidden">
                <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider truncate max-w-full">
                  {t('highestCheckout')}
                </span>
                {loading ? (
                  <div className="h-5 w-14 bg-muted/25 rounded animate-pulse mt-1" />
                ) : (
                  <div className="flex items-center justify-center gap-2 sm:gap-3 font-mono text-xs sm:text-sm font-black text-foreground mt-1 truncate max-w-full">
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

              {/* High Finishes (100+) */}
              <div className="rounded-xl border border-border/40 bg-card/25 p-2 sm:p-2.5 flex flex-col items-center text-center min-w-0 overflow-hidden col-span-2 sm:col-span-1">
                <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider truncate max-w-full">
                  {t('highFinishes')}
                </span>
                {loading ? (
                  <div className="h-5 w-14 bg-muted/25 rounded animate-pulse mt-1" />
                ) : (
                  <div className="flex items-center justify-center gap-1 font-mono text-[11px] sm:text-xs font-bold text-foreground mt-1 truncate max-w-full">
                    <span className={p1Stats.highFinishes.length > 0 ? 'text-primary' : 'text-muted-foreground/60'}>
                      {p1Stats.highFinishes.length > 0 ? p1Stats.highFinishes.join(', ') : '—'}
                    </span>
                    <span className="opacity-30 text-xs px-0.5">vs</span>
                    <span className={p2Stats.highFinishes.length > 0 ? 'text-primary' : 'text-muted-foreground/60'}>
                      {p2Stats.highFinishes.length > 0 ? p2Stats.highFinishes.join(', ') : '—'}
                    </span>
                  </div>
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
                      <button
                        key={leg}
                        type="button"
                        onClick={() => setSelectedLeg(leg)}
                        className={`h-8 px-3 rounded-xl text-xs transition-all font-mono ${
                          isSelected
                            ? 'bg-card text-foreground font-bold shadow-xs border border-border/60'
                            : 'border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                        }`}
                      >
                        {t('legTab', { number: leg })}
                      </button>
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
              <div className="p-8 rounded-2xl border border-dashed border-border/50 bg-muted/5 flex flex-col items-center justify-center text-center gap-2.5">
                <Target className="size-8 text-muted-foreground mb-1" />
                <div className="flex flex-col gap-1 max-w-sm">
                  <span className="font-bold text-sm text-foreground">
                    {t('noThrowsYetTitle')}
                  </span>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {t('noThrowsYetDesc')}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 w-full min-w-0">
                {/* Selected Leg Stats Strip */}
                <div className="flex items-center justify-between px-3 py-2 rounded-xl border border-border/40 bg-card/20 text-xs font-mono">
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

                <div className="w-full max-w-full min-w-0 rounded-xl border border-border/40 overflow-x-auto bg-card/15">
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
      </DialogContent>
    </Dialog>
  );
}

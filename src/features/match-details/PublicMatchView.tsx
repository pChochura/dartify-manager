'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import {
  Trophy,
  Target,
  ArrowLeft,
  Calendar,
  TrendingUp,
  Share2,
  Check,
  Pencil,
  Loader2,
} from '@/components/icons';
import { InlineNotice } from '@/components/InlineNotice';
import { syncNakkaMatchThrowsAction } from '@/app/actions/nakka';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/EmptyState';
import { calculateMatchLiveStats } from '@/domain/match/stats';
import { PlayerNameLink } from '@/components/PlayerNameLink';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { resolveMatchGameMode, resolveMatchLegsToWin } from '@/domain/tournament/bracket-utils';
import { getEffectiveMatchLegs } from '@/domain/tournament/match-resolution';
import { extractPlayerPhotoUrl } from '@/domain/tournament/podium';
import { deriveScoreFromThrows } from '@/domain/integrations/nakka/score-derivation';
import { subscribeToMatch } from '@/lib/supabase/realtime';
import { getMatchThrowsAction } from '@/app/match/actions';
import { cn } from '@/lib/utils';
import type { BoardRow, MatchRow, PlayerRow, ThrowRow, TournamentRow } from '@/types/rows';

export interface PublicMatchViewProps {
  match: MatchRow;
  tournament: TournamentRow;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  referee?: PlayerRow | null;
  board?: BoardRow | null;
  throws: ThrowRow[];
  backHref?: string;
}

export function PublicMatchView({
  match: initialMatch,
  tournament,
  player1,
  player2,
  referee,
  board,
  throws: initialThrows,
  backHref,
}: PublicMatchViewProps) {
  const t = useTranslations('MatchDetails');
  const tScorer = useTranslations('MatchScorer');
  const tBracket = useTranslations('Tournament.bracket');
  const locale = useLocale();

  const [match, setMatch] = useState<MatchRow>(initialMatch);
  const [throws, setThrows] = useState<ThrowRow[]>(initialThrows ?? []);

  useEffect(() => {
    setMatch(initialMatch);
  }, [initialMatch]);

  useEffect(() => {
    setThrows(initialThrows ?? []);
  }, [initialThrows]);

  useEffect(() => {
    return subscribeToMatch(initialMatch.id, {
      onMatchUpdate: (updatedMatch) => {
        setMatch(updatedMatch);
        void getMatchThrowsAction(updatedMatch.id).then((fresh) => {
          if (fresh) setThrows(fresh);
        });
      },
      onThrowInserted: (newThrow) => {
        setThrows((prev) => {
          const idx = prev.findIndex((th) => th.id === newThrow.id);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = newThrow;
            return next;
          }
          return [...prev, newThrow];
        });
      },
      onThrowUpdated: (updatedThrow) => {
        setThrows((prev) => prev.map((th) => (th.id === updatedThrow.id ? updatedThrow : th)));
      },
      onThrowDeleted: (throwId) => {
        setThrows((prev) => prev.filter((th) => th.id !== throwId));
      },
    });
  }, [initialMatch.id]);

  // Auto-sync Nakka match data every 20s while viewing
  useEffect(() => {
    if (!match.active_station_name?.startsWith('nakka:') || match.status === 'completed') {
      return;
    }

    const interval = setInterval(async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      try {
        setIsSyncingNakka(true);
        await syncNakkaMatchThrowsAction(match.id);
        const fresh = await getMatchThrowsAction(match.id);
        if (fresh && fresh.length > 0) {
          setThrows(fresh);
        }
      } catch (err) {
        console.error('[PublicMatchView] Auto 20s match sync error:', err);
      } finally {
        setIsSyncingNakka(false);
      }
    }, 20_000);

    return () => clearInterval(interval);
  }, [match.id, match.active_station_name, match.status]);

  const [copied, setCopied] = useState(false);
  const [isSyncingNakka, setIsSyncingNakka] = useState(false);
  const [syncNotice] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  // Available legs
  const availableLegs = useMemo(() => {
    const recordedLegs = throws.map((th) => th.leg_number || 1);
    const maxLeg = Math.max(1, match.current_leg || 1, ...recordedLegs);
    return Array.from({ length: maxLeg }, (_, i) => i + 1);
  }, [throws, match.current_leg]);

  const [selectedLeg, setSelectedLeg] = useState<number>(() => {
    if (throws.length > 0) {
      return Math.max(1, ...throws.map((th) => th.leg_number || 1));
    }
    return match.current_leg || 1;
  });

  const effectiveGameMode = useMemo(
    () => resolveMatchGameMode({ match, tournament, throws }),
    [match, tournament, throws]
  );

  const effectiveLegsToWin = useMemo(
    () => resolveMatchLegsToWin({ match, tournament }),
    [match, tournament]
  );

  const { player1Legs: baseP1Legs, player2Legs: baseP2Legs, isWalkover } = getEffectiveMatchLegs(match);

  const derivedScore = useMemo(() => {
    return deriveScoreFromThrows(throws, {
      player1Id: player1?.id,
      player2Id: player2?.id,
      legsToWin: effectiveLegsToWin,
      knownP1Legs: baseP1Legs,
      knownP2Legs: baseP2Legs,
    });
  }, [throws, player1?.id, player2?.id, effectiveLegsToWin, baseP1Legs, baseP2Legs]);

  const player1Legs = derivedScore.player1Legs;
  const player2Legs = derivedScore.player2Legs;
  const p1IsWinner = match.winner_id === player1?.id || derivedScore.winnerId === player1?.id;
  const p2IsWinner = match.winner_id === player2?.id || derivedScore.winnerId === player2?.id;
  const isMatchLive = match.status !== 'completed' && !derivedScore.isComplete && !isWalkover;

  // Overall match stats
  const { player1: p1Stats, player2: p2Stats } = useMemo(
    () => calculateMatchLiveStats(player1?.id, player2?.id, throws, selectedLeg),
    [player1?.id, player2?.id, throws, selectedLeg]
  );

  // Turn-by-turn visits for the selected leg
  const roundRows = useMemo(() => {
    const p1Throws = throws
      .filter((th) => th.leg_number === selectedLeg && th.player_id === player1?.id)
      .sort((a, b) => {
        if (a.round_number !== b.round_number) return a.round_number - b.round_number;
        const aT = a.created_at ? new Date(a.created_at).getTime() : 0;
        const bT = b.created_at ? new Date(b.created_at).getTime() : 0;
        return aT - bT;
      });

    const p2Throws = throws
      .filter((th) => th.leg_number === selectedLeg && th.player_id === player2?.id)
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
  }, [throws, selectedLeg, player1?.id, player2?.id]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard error
    }
  };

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

  const defaultBackUrl = `/tournaments/${tournament.public_slug || tournament.id}`;
  const effectiveBackUrl = backHref || defaultBackUrl;

  const p1AvatarUrl = extractPlayerPhotoUrl(player1);
  const p2AvatarUrl = extractPlayerPhotoUrl(player2);

  const roundOrGroupTitle = match.group_number
    ? `${tBracket('groupLetter', { letter: formatGroupLetter(match.group_number) })} • ${tBracket('match', { order: match.match_order })}`
    : `${tBracket('round', { round: match.round })} • ${tBracket('match', { order: match.match_order })}`;

  return (
    <AppFrame>
      <AppHeader
        context={tournament.name}
        backHref={effectiveBackUrl}
        backLabel={t('back')}
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleCopyLink}
          className="h-9 rounded-xl px-2.5 text-xs font-semibold gap-1.5 border-border/50 hover:bg-muted/30 shadow-xs"
          title={t('shareMatch')}
        >
          {copied ? <Check className="size-3.5 text-primary" /> : <Share2 className="size-3.5" />}
          <span className="hidden sm:inline">{copied ? t('linkCopied') : t('shareMatch')}</span>
        </Button>
      </AppHeader>

      <PageContainer className="gap-6 sm:gap-8 py-6 sm:py-8">
        {/* Unboxed Editorial Context Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Link
                href={effectiveBackUrl}
                className="text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 font-semibold"
              >
                <ArrowLeft className="size-3.5 rtl:-scale-x-100" />
                <span>{tournament.name}</span>
              </Link>
              <span>•</span>
              <span className="truncate">{roundOrGroupTitle}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Calendar className="size-3.5 text-muted-foreground/70" />
                <span>
                  {match.updated_at
                    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(match.updated_at))
                    : '—'}
                </span>
              </span>
              {referee && (
                <>
                  <span className="text-muted-foreground/40">•</span>
                  <span>{tScorer('referee', { name: referee.nickname })}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {board && (
              <Badge
                variant="outline"
                className="font-mono text-xs font-semibold px-2.5 py-1 rounded-xl border-border/50 bg-muted/20 gap-1.5 text-muted-foreground inline-flex items-center shrink-0 whitespace-nowrap"
              >
                <Target className="size-3.5 text-muted-foreground shrink-0" />
                <span className="whitespace-nowrap">{t('board', { number: board.board_number })}</span>
              </Badge>
            )}
            <Badge
              variant="outline"
              className={cn(
                "text-xs font-semibold px-2.5 py-1 rounded-xl",
                isWalkover
                  ? "text-amber-800 dark:text-amber-300 border-amber-500/30 bg-amber-500/10"
                  : "text-emerald-700 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
              )}
            >
              {isWalkover
                ? t('walkoverMatchBadge')
                : match.status === 'completed'
                ? t('completedMatchBadge')
                : t('liveMatchBadge')}
            </Badge>
            {match.active_station_name?.startsWith('nakka:') && isSyncingNakka && (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono px-2.5 py-1 rounded-xl bg-muted/20 border border-border/40">
                <Loader2 className="size-3.5 animate-spin text-primary" />
                <span className="hidden sm:inline">{t('syncingNakkaThrows')}</span>
              </span>
            )}
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 rounded-xl px-3 text-xs font-semibold gap-1.5 border-border/50 hover:bg-muted/30 shadow-xs"
            >
              <Link href={`/match/${match.id}?scorer=true`}>
                <Pencil className="size-3.5 text-muted-foreground" />
                <span className="hidden sm:inline">{t('openScorer')}</span>
              </Link>
            </Button>
          </div>
        </div>

        {syncNotice && (
          <InlineNotice tone={syncNotice.tone}>
            {syncNotice.message}
          </InlineNotice>
        )}

        {/* Scoreboard Hero: Unified Card with Hairline Divider */}
        <div className="w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] min-w-0 -mx-4 sm:w-full sm:max-w-full sm:mx-0 rounded-none sm:rounded-2xl border-x-0 sm:border-x border-y sm:border border-border/50 bg-card/25 backdrop-blur-[2px] overflow-hidden shadow-xs">
          {/* Format Strip */}
          <div className="px-4 py-2 sm:px-5 sm:py-2.5 bg-muted/15 dark:bg-muted/5 border-b border-border/40 flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground uppercase tracking-wider text-[11px]">
                {effectiveGameMode}
              </span>
              <span>•</span>
              <span>{t('firstToLegs', { count: effectiveLegsToWin })}</span>
            </div>
            <span className="text-[11px] font-medium text-muted-foreground">
              {t('matchResult')}
            </span>
          </div>

          {/* Two Player Halves */}
          <div className="flex flex-col sm:flex-row divide-y sm:divide-y-0 sm:divide-x divide-border/40">
            {/* Player 1 */}
            <div
              className={`p-4 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5 transition-colors ${
                p1IsWinner ? 'bg-amber-500/[0.03]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2.5 min-w-0">
                <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
                  {p1AvatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p1AvatarUrl}
                      alt={player1?.nickname || 'Player 1'}
                      className="size-10 sm:size-12 rounded-full object-cover border border-primary/30 shrink-0 shadow-inner"
                    />
                  ) : player1 ? (
                    <div className="size-10 sm:size-12 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/30 flex items-center justify-center text-base sm:text-lg font-black text-primary font-mono shrink-0 shadow-inner">
                      {player1.nickname.charAt(0).toUpperCase()}
                    </div>
                  ) : null}

                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      {p1IsWinner && <Trophy className="size-4.5 text-amber-500 dark:text-amber-400 shrink-0" />}
                      {player1 ? (
                        <PlayerNameLink
                          name={player1.nickname}
                          fallbackId={player1.user_id}
                          teamPlayer1Name={player1.team_player1_name}
                          teamPlayer2Name={player1.team_player2_name}
                          teamPlayer1Id={player1.team_player1_user_id}
                          teamPlayer2Id={player1.team_player2_user_id}
                          className="font-bold text-base sm:text-xl text-foreground"
                          linkClassName="font-bold text-base sm:text-xl text-foreground hover:underline hover:text-primary truncate transition-colors"
                        />
                      ) : (
                        <span className="font-semibold text-sm sm:text-base text-muted-foreground italic truncate">
                          {tBracket('tbd')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {p1IsWinner && (
                  <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[10px] font-black uppercase px-2 py-0.5 rounded-lg shrink-0">
                    {tBracket('winner')}
                  </Badge>
                )}
              </div>

              <div className="flex items-end justify-between gap-2 sm:gap-4">
                <div className="flex flex-col">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-4xl sm:text-6xl font-black text-foreground tracking-tight leading-none">
                      {player1Legs}
                    </span>
                    {isMatchLive && (
                      <span className="font-mono text-xs sm:text-sm font-bold text-primary">
                        ({derivedScore.currentLegScoreP1})
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mt-1 sm:mt-1.5">
                    {t('legScore')}
                  </span>
                </div>

                <div className="flex items-center gap-3 sm:gap-4 text-right">
                  <div className="flex flex-col items-end">
                    <span className="font-mono text-sm sm:text-lg font-bold text-foreground">
                      {p1Stats.threeDartAvg.toFixed(1)}
                    </span>
                    <span className="text-[9px] sm:text-[10px] text-muted-foreground uppercase font-medium">
                      {t('threeDartAvg')}
                    </span>
                  </div>

                  {p1Stats.highestCheckout > 0 && (
                    <div className="flex flex-col items-end">
                      <span className="font-mono text-sm sm:text-lg font-bold text-emerald-600 dark:text-emerald-400">
                        {p1Stats.highestCheckout}
                      </span>
                      <span className="text-[9px] sm:text-[10px] text-muted-foreground uppercase font-medium">
                        {t('highestCheckout')}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Player 2 */}
            <div
              className={`p-4 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5 transition-colors ${
                p2IsWinner ? 'bg-amber-500/[0.03]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2.5 min-w-0">
                <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
                  {p2AvatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p2AvatarUrl}
                      alt={player2?.nickname || 'Player 2'}
                      className="size-10 sm:size-12 rounded-full object-cover border border-primary/30 shrink-0 shadow-inner"
                    />
                  ) : player2 ? (
                    <div className="size-10 sm:size-12 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/30 flex items-center justify-center text-base sm:text-lg font-black text-primary font-mono shrink-0 shadow-inner">
                      {player2.nickname.charAt(0).toUpperCase()}
                    </div>
                  ) : null}

                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      {p2IsWinner && <Trophy className="size-4.5 text-amber-500 dark:text-amber-400 shrink-0" />}
                      {player2 ? (
                        <PlayerNameLink
                          name={player2.nickname}
                          fallbackId={player2.user_id}
                          teamPlayer1Name={player2.team_player1_name}
                          teamPlayer2Name={player2.team_player2_name}
                          teamPlayer1Id={player2.team_player1_user_id}
                          teamPlayer2Id={player2.team_player2_user_id}
                          className="font-bold text-base sm:text-xl text-foreground"
                          linkClassName="font-bold text-base sm:text-xl text-foreground hover:underline hover:text-primary truncate transition-colors"
                        />
                      ) : (
                        <span className="font-semibold text-sm sm:text-base text-muted-foreground italic truncate">
                          {tBracket('tbd')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {p2IsWinner && (
                  <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[10px] font-black uppercase px-2 py-0.5 rounded-lg shrink-0">
                    {tBracket('winner')}
                  </Badge>
                )}
              </div>

              <div className="flex items-end justify-between gap-2 sm:gap-4">
                <div className="flex flex-col">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-4xl sm:text-6xl font-black text-foreground tracking-tight leading-none">
                      {player2Legs}
                    </span>
                    {isMatchLive && (
                      <span className="font-mono text-xs sm:text-sm font-bold text-primary">
                        ({derivedScore.currentLegScoreP2})
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mt-1 sm:mt-1.5">
                    {t('legScore')}
                  </span>
                </div>

                <div className="flex items-center gap-3 sm:gap-4 text-right">
                  <div className="flex flex-col items-end">
                    <span className="font-mono text-sm sm:text-lg font-bold text-foreground">
                      {p2Stats.threeDartAvg.toFixed(1)}
                    </span>
                    <span className="text-[9px] sm:text-[10px] text-muted-foreground uppercase font-medium">
                      {t('threeDartAvg')}
                    </span>
                  </div>

                  {p2Stats.highestCheckout > 0 && (
                    <div className="flex flex-col items-end">
                      <span className="font-mono text-sm sm:text-lg font-bold text-emerald-600 dark:text-emerald-400">
                        {p2Stats.highestCheckout}
                      </span>
                      <span className="text-[9px] sm:text-[10px] text-muted-foreground uppercase font-medium">
                        {t('highestCheckout')}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Match Statistics Strip: Unboxed Header + Unified Divided Grid */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 px-1">
            <TrendingUp className="size-4 text-muted-foreground" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('statsComparison')}
            </h3>
          </div>

          <div className="w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] min-w-0 -mx-4 sm:w-full sm:max-w-full sm:mx-0 rounded-none sm:rounded-2xl border-x-0 sm:border-x border-y sm:border border-border/50 bg-card/20 overflow-hidden shadow-xs grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
            {/* 3-Dart Average */}
            <div className="p-3.5 sm:p-4 flex flex-col items-center text-center border-r border-b sm:border-b-0 border-border/40">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                {t('threeDartAvg')}
              </span>
              <div className="flex items-center justify-center gap-2 font-mono text-base sm:text-lg font-bold text-foreground mt-1">
                <span className={p1Stats.threeDartAvg > p2Stats.threeDartAvg ? 'text-primary' : ''}>
                  {p1Stats.threeDartAvg.toFixed(1)}
                </span>
                <span className="opacity-30 text-xs">/</span>
                <span className={p2Stats.threeDartAvg > p1Stats.threeDartAvg ? 'text-primary' : ''}>
                  {p2Stats.threeDartAvg.toFixed(1)}
                </span>
              </div>
              <span className="text-[10px] text-muted-foreground/80 mt-1 whitespace-nowrap leading-tight">
                {p1Stats.firstNineAvg || p2Stats.firstNineAvg
                  ? `F9: ${p1Stats.firstNineAvg ?? '—'} / ${p2Stats.firstNineAvg ?? '—'}`
                  : `${player1?.nickname || 'P1'} vs ${player2?.nickname || 'P2'}`}
              </span>
            </div>

            {/* Darts Thrown */}
            <div className="p-3.5 sm:p-4 flex flex-col items-center text-center border-b sm:border-b-0 sm:border-r border-border/40">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                {t('dartsThrown')}
              </span>
              <div className="flex items-center justify-center gap-2 font-mono text-base sm:text-lg font-bold text-foreground mt-1">
                <span>{p1Stats.dartsThrown}</span>
                <span className="opacity-30 text-xs">/</span>
                <span>{p2Stats.dartsThrown}</span>
              </div>
              <span className="text-[10px] text-muted-foreground/80 mt-1 whitespace-nowrap leading-tight">
                {p1Stats.bestLegDarts || p2Stats.bestLegDarts
                  ? `${t('bestLeg')}: ${p1Stats.bestLegDarts ? p1Stats.bestLegDarts + 'd' : '—'} / ${p2Stats.bestLegDarts ? p2Stats.bestLegDarts + 'd' : '—'}`
                  : t('totalDartsThrown', { count: p1Stats.dartsThrown + p2Stats.dartsThrown })}
              </span>
            </div>

            {/* Milestones: 100+ / 140+ / 180 */}
            <div className="p-3.5 sm:p-4 flex flex-col items-center text-center border-r border-border/40">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                100+ • 140+ • 180
              </span>
              <div className="flex items-center justify-center gap-1 font-mono text-xs font-bold text-foreground mt-2">
                <span>{`${p1Stats.tons}/${p1Stats.highTons}/${p1Stats.maxes}`}</span>
                <span className="opacity-30 text-xs px-1">vs</span>
                <span>{`${p2Stats.tons}/${p2Stats.highTons}/${p2Stats.maxes}`}</span>
              </div>
              <span className="text-[10px] text-muted-foreground/80 mt-1 whitespace-nowrap leading-tight">
                {player1?.nickname || 'P1'} vs {player2?.nickname || 'P2'}
              </span>
            </div>

            {/* Highest Checkout */}
            <div className="p-3.5 sm:p-4 flex flex-col items-center text-center border-r border-border/40">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                {t('highestCheckout')}
              </span>
              <div className="flex items-center justify-center gap-2 font-mono text-base sm:text-lg font-bold text-foreground mt-1">
                <span className={p1Stats.highestCheckout > p2Stats.highestCheckout ? 'text-primary' : ''}>
                  {p1Stats.highestCheckout > 0 ? p1Stats.highestCheckout : t('noCheckout')}
                </span>
                <span className="opacity-30 text-xs">/</span>
                <span className={p2Stats.highestCheckout > p1Stats.highestCheckout ? 'text-primary' : ''}>
                  {p2Stats.highestCheckout > 0 ? p2Stats.highestCheckout : t('noCheckout')}
                </span>
              </div>
              <span className="text-[10px] text-muted-foreground/80 mt-1 whitespace-nowrap leading-tight">
                {player1?.nickname || 'P1'} vs {player2?.nickname || 'P2'}
              </span>
            </div>

            {/* High Finishes (100+) */}
            <div className="p-3.5 sm:p-4 flex flex-col items-center text-center col-span-2 sm:col-span-1">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                {t('highFinishes')}
              </span>
              <div className="flex flex-wrap items-center justify-center gap-1.5 font-mono text-xs font-bold text-foreground mt-1.5">
                <div className="flex flex-wrap items-center justify-center gap-1">
                  {p1Stats.highCheckoutDetails && p1Stats.highCheckoutDetails.length > 0 ? (
                    p1Stats.highCheckoutDetails.map((det, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-muted/20 text-foreground border border-border/60 shadow-2xs"
                      >
                        <span className="text-primary">{det.finish}</span>
                        <span className="text-[9px] opacity-70">L{det.legNumber}</span>
                      </span>
                    ))
                  ) : p1Stats.highFinishes.length > 0 ? (
                    p1Stats.highFinishes.map((pts, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-muted/20 text-foreground border border-border/60 shadow-2xs"
                      >
                        <span className="text-primary">{pts}</span>
                      </span>
                    ))
                  ) : (
                    <span className="text-muted-foreground/60">—</span>
                  )}
                </div>
                <span className="opacity-30 text-xs px-0.5">vs</span>
                <div className="flex flex-wrap items-center justify-center gap-1">
                  {p2Stats.highCheckoutDetails && p2Stats.highCheckoutDetails.length > 0 ? (
                    p2Stats.highCheckoutDetails.map((det, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-muted/20 text-foreground border border-border/60 shadow-2xs"
                      >
                        <span className="text-primary">{det.finish}</span>
                        <span className="text-[9px] opacity-70">L{det.legNumber}</span>
                      </span>
                    ))
                  ) : p2Stats.highFinishes.length > 0 ? (
                    p2Stats.highFinishes.map((pts, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-muted/20 text-foreground border border-border/60 shadow-2xs"
                      >
                        <span className="text-primary">{pts}</span>
                      </span>
                    ))
                  ) : (
                    <span className="text-muted-foreground/60">—</span>
                  )}
                </div>
              </div>
              <span className="text-[10px] text-muted-foreground/80 mt-1 whitespace-nowrap leading-tight">
                {player1?.nickname || 'P1'} vs {player2?.nickname || 'P2'}
              </span>
            </div>
          </div>
        </div>

        {/* Turn-by-Turn History Section: Unboxed Header with Tabs + Single Table Card */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2">
              <Target className="size-4 text-muted-foreground" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('throwsHistory')}
              </h3>
            </div>

            {availableLegs.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto stylized-scrollbar py-0.5">
                {availableLegs.map((leg) => {
                  const isSelected = selectedLeg === leg;
                  return (
                    <Button
                      key={leg}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedLeg(leg)}
                      className={`h-8 px-3 rounded-xl text-xs transition-all font-mono ${
                        isSelected
                          ? 'bg-card text-foreground font-bold shadow-xs border border-border/60'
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

          {/* Selected Leg Stats Strip */}
          <div className="flex items-center justify-between px-3.5 py-2 rounded-xl border border-border/40 bg-card/20 text-xs font-mono">
            <span className="text-[11px] text-muted-foreground font-sans font-semibold">
              {t('legAverageLabel', { number: selectedLeg })}
            </span>
            <div className="flex items-center gap-3 font-bold text-foreground">
              <div className="flex items-center gap-1">
                <span className="text-muted-foreground text-[11px] font-sans truncate max-w-[100px]">
                  {player1?.nickname || 'P1'}:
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
                <span className="text-muted-foreground text-[11px] font-sans truncate max-w-[100px]">
                  {player2?.nickname || 'P2'}:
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

          {roundRows.length === 0 ? (
            <EmptyState
              size="compact"
              icon={<Target />}
              title={t('noThrowsYetTitle')}
              description={t('noThrowsYetDesc')}
            />
          ) : (
            <div className="w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] min-w-0 -mx-4 sm:w-full sm:max-w-full sm:mx-0 rounded-none sm:rounded-2xl border-x-0 sm:border-x border-y sm:border border-border/50 overflow-hidden bg-card/20 shadow-xs">
              <div className="w-full max-w-full min-w-0 overflow-x-auto stylized-scrollbar">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border/40 bg-muted/15 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                      <th className="py-2.5 px-3 text-center w-12">{t('turnHeader')}</th>
                      <th className="py-2.5 px-3 text-left min-w-[120px]">
                        {player1?.nickname || 'Player 1'}
                      </th>
                      <th className="py-2.5 px-3 text-right w-16">{t('remainingHeader')}</th>
                      <th className="py-2.5 px-3 text-left min-w-[120px] border-l border-border/30">
                        {player2?.nickname || 'Player 2'}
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
                        <td className="py-2 px-3 text-center text-[11px] text-muted-foreground/70 font-semibold">
                          #{roundNumber}
                        </td>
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
                        <td className="py-2 px-3 text-right font-bold text-foreground">
                          {p1Throw ? p1Throw.score_after : '—'}
                        </td>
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
      </PageContainer>
    </AppFrame>
  );
}

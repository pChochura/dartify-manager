'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import {
  Trophy,
  Target,
  Flame,
  ArrowLeft,
  Calendar,
  TrendingUp,
  Share2,
  Check,
  Edit3,
} from 'lucide-react';
import { AppFrame, AppHeader } from '@/components/AppLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { calculateMatchLiveStats } from '@/domain/match/stats';
import { resolveMatchGameMode, resolveMatchLegsToWin } from '@/domain/tournament/bracket-utils';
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
  match,
  tournament,
  player1,
  player2,
  referee,
  board,
  throws,
  backHref,
}: PublicMatchViewProps) {
  const t = useTranslations('MatchDetails');
  const tScorer = useTranslations('MatchScorer');
  const tBracket = useTranslations('Tournament.bracket');
  const locale = useLocale();

  const [copied, setCopied] = useState(false);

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

  const p1IsWinner = match.winner_id === player1?.id;
  const p2IsWinner = match.winner_id === player2?.id;

  const effectiveGameMode = useMemo(
    () => resolveMatchGameMode({ match, tournament, throws }),
    [match, tournament, throws]
  );

  const effectiveLegsToWin = useMemo(
    () => resolveMatchLegsToWin({ match, tournament }),
    [match, tournament]
  );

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
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30">
          {t('bust')}
        </span>
      );
    }
    if (scoreAfter === 0) {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/40 font-mono">
          <Flame className="w-2.5 h-2.5" />
          {points} ({t('checkoutBadge')})
        </span>
      );
    }
    if (points === 180) {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/40 font-mono">
          180!
        </span>
      );
    }
    if (points >= 140) {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border border-cyan-500/30 font-mono">
          {points}
        </span>
      );
    }
    if (points >= 100) {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-blue-500/15 text-blue-800 dark:text-blue-300 border border-blue-500/30 font-mono">
          {points}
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

  const roundOrGroupTitle = match.group_number
    ? `${tBracket('groupNumber', { number: match.group_number })} • ${tBracket('match', { order: match.match_order })}`
    : `${tBracket('round', { round: match.round })} • ${tBracket('match', { order: match.match_order })}`;

  return (
    <AppFrame>
      <AppHeader
        context={t('title')}
        backHref={effectiveBackUrl}
        backLabel={t('back')}
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleCopyLink}
          className="h-9 rounded-xl px-2.5 text-xs font-semibold gap-1.5 border-border/60 hover:bg-muted/30 shadow-xs"
          title={t('shareMatch')}
        >
          {copied ? <Check className="size-3.5 text-emerald-400" /> : <Share2 className="size-3.5" />}
          <span className="hidden sm:inline">{copied ? t('linkCopied') : t('shareMatch')}</span>
        </Button>
      </AppHeader>

      <main className="flex-1 w-full max-w-4xl mx-auto p-4 sm:p-6 lg:p-8 flex flex-col gap-6">
        {/* Navigation Breadcrumb / Back Link */}
        <div className="flex items-center justify-between gap-4">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-9 px-3 rounded-xl gap-2 text-muted-foreground hover:text-foreground -ml-2"
          >
            <Link href={effectiveBackUrl}>
              <ArrowLeft className="size-4 rtl:-scale-x-100" />
              <span className="text-xs font-semibold">{t('back')}</span>
            </Link>
          </Button>

          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 rounded-xl px-3 text-xs font-semibold gap-1.5 border-border/60 hover:bg-muted/30 shadow-xs"
          >
            <Link href={`/match/${match.id}?scorer=true`}>
              <Edit3 className="size-3.5 text-muted-foreground" />
              <span>{t('openScorer')}</span>
            </Link>
          </Button>
        </div>

        {/* Tournament Meta Card */}
        <div className="rounded-2xl border border-border/40 bg-card/20 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Link
                href={`/tournaments/${tournament.public_slug || tournament.id}`}
                className="font-bold text-foreground hover:underline hover:text-primary transition-colors truncate"
              >
                {tournament.name}
              </Link>
              <span>•</span>
              <span className="truncate">{roundOrGroupTitle}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Calendar className="size-3" />
                <span>
                  {match.updated_at
                    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(match.updated_at))
                    : '—'}
                </span>
              </span>
              {referee && (
                <>
                  <span>•</span>
                  <span>{tScorer('referee', { name: referee.nickname })}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {board && (
              <Badge
                variant="outline"
                className="font-mono text-xs font-bold px-2 py-1 rounded-lg border-border/60 bg-muted/20 gap-1 text-muted-foreground"
              >
                <Target className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{t('board', { number: board.board_number })}</span>
              </Badge>
            )}
            <Badge variant="outline" className="text-xs font-bold px-2 py-1 rounded-lg text-emerald-700 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10">
              {match.status === 'completed' || match.status === 'walkover'
                ? t('completedMatchBadge')
                : t('liveMatchBadge')}
            </Badge>
          </div>
        </div>

        {/* Scoreboard Hero Card */}
        <div className="rounded-3xl border border-border/40 bg-card/20 p-4 sm:p-6 shadow-none">
          <div className="grid grid-cols-7 items-center gap-2 sm:gap-4">
            {/* Player 1 Card */}
            <div
              className={`col-span-3 rounded-2xl p-4 sm:p-5 border transition-all flex flex-col gap-3 ${
                p1IsWinner
                  ? 'border-amber-500/50 bg-amber-500/[0.08] ring-1 ring-amber-500/30'
                  : 'border-border/40 bg-card/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  {p1IsWinner && <Trophy className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />}
                  {player1 ? (
                    <Link
                      href={`/player/${player1.user_id || player1.id}`}
                      className="font-black text-base sm:text-xl text-foreground hover:underline hover:text-primary truncate transition-colors"
                    >
                      {player1.nickname}
                    </Link>
                  ) : (
                    <span className="font-semibold text-sm sm:text-base text-muted-foreground italic truncate">
                      {tBracket('tbd')}
                    </span>
                  )}
                </div>
                {p1IsWinner && (
                  <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[10px] font-black uppercase px-2 py-0.5 shrink-0">
                    {tBracket('winner')}
                  </Badge>
                )}
              </div>

              <div className="flex items-baseline justify-between gap-2 pt-2 border-t border-border/20">
                <div className="flex flex-col">
                  <span className="font-mono text-3xl sm:text-4xl font-black text-primary tracking-tight">
                    {match.player1_legs_won}
                  </span>
                  <span className="text-[10px] text-muted-foreground uppercase font-semibold">
                    {t('legScore')}
                  </span>
                </div>

                {p1Stats.highestCheckout > 0 && (
                  <div className="flex flex-col items-end">
                    <span className="font-mono text-sm sm:text-base font-bold text-emerald-600 dark:text-emerald-400">
                      {p1Stats.highestCheckout}
                    </span>
                    <span className="text-[9px] text-muted-foreground uppercase font-semibold">
                      {t('highestCheckout')}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Center Match Status */}
            <div className="col-span-1 flex flex-col items-center justify-center text-center gap-1.5">
              <span className="font-mono text-lg sm:text-xl font-black text-muted-foreground/60 tracking-widest">
                VS
              </span>
              <Badge
                variant="outline"
                className="text-xs font-mono px-2 py-0.5 rounded-lg border-border/50 text-muted-foreground text-center"
              >
                {effectiveGameMode}
              </Badge>
              <span className="text-[10px] text-muted-foreground text-center leading-tight">
                {t('firstToLegs', { count: effectiveLegsToWin })}
              </span>
            </div>

            {/* Player 2 Card */}
            <div
              className={`col-span-3 rounded-2xl p-4 sm:p-5 border transition-all flex flex-col gap-3 ${
                p2IsWinner
                  ? 'border-amber-500/50 bg-amber-500/[0.08] ring-1 ring-amber-500/30'
                  : 'border-border/40 bg-card/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  {p2IsWinner && <Trophy className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />}
                  {player2 ? (
                    <Link
                      href={`/player/${player2.user_id || player2.id}`}
                      className="font-black text-base sm:text-xl text-foreground hover:underline hover:text-primary truncate transition-colors"
                    >
                      {player2.nickname}
                    </Link>
                  ) : (
                    <span className="font-semibold text-sm sm:text-base text-muted-foreground italic truncate">
                      {tBracket('tbd')}
                    </span>
                  )}
                </div>
                {p2IsWinner && (
                  <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[10px] font-black uppercase px-2 py-0.5 shrink-0">
                    {tBracket('winner')}
                  </Badge>
                )}
              </div>

              <div className="flex items-baseline justify-between gap-2 pt-2 border-t border-border/20">
                <div className="flex flex-col">
                  <span className="font-mono text-3xl sm:text-4xl font-black text-primary tracking-tight">
                    {match.player2_legs_won}
                  </span>
                  <span className="text-[10px] text-muted-foreground uppercase font-semibold">
                    {t('legScore')}
                  </span>
                </div>

                {p2Stats.highestCheckout > 0 && (
                  <div className="flex flex-col items-end">
                    <span className="font-mono text-sm sm:text-base font-bold text-emerald-600 dark:text-emerald-400">
                      {p2Stats.highestCheckout}
                    </span>
                    <span className="text-[9px] text-muted-foreground uppercase font-semibold">
                      {t('highestCheckout')}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Match Statistics Strip */}
        <div className="rounded-2xl border border-border/40 bg-card/20 p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('statsComparison')}
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {/* 3-Dart Average */}
            <div className="rounded-xl border border-border/40 bg-card/30 p-3 flex flex-col items-center text-center">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                {t('threeDartAvg')}
              </span>
              <div className="flex items-center justify-center gap-2 font-mono text-base font-black text-foreground mt-1">
                <span className={p1Stats.threeDartAvg > p2Stats.threeDartAvg ? 'text-primary' : ''}>
                  {p1Stats.threeDartAvg.toFixed(1)}
                </span>
                <span className="opacity-30 text-xs">/</span>
                <span className={p2Stats.threeDartAvg > p1Stats.threeDartAvg ? 'text-primary' : ''}>
                  {p2Stats.threeDartAvg.toFixed(1)}
                </span>
              </div>
            </div>

            {/* Darts Thrown */}
            <div className="rounded-xl border border-border/40 bg-card/30 p-3 flex flex-col items-center text-center">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                {t('dartsThrown')}
              </span>
              <div className="flex items-center justify-center gap-2 font-mono text-base font-black text-foreground mt-1">
                <span>{p1Stats.dartsThrown}</span>
                <span className="opacity-30 text-xs">/</span>
                <span>{p2Stats.dartsThrown}</span>
              </div>
            </div>

            {/* Milestones: 100+ / 140+ / 180 */}
            <div className="rounded-xl border border-border/40 bg-card/30 p-3 flex flex-col items-center text-center">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                100+ • 140+ • 180
              </span>
              <div className="flex items-center justify-center gap-1 font-mono text-xs font-bold text-foreground mt-1.5">
                <span>{`${p1Stats.tons}/${p1Stats.highTons}/${p1Stats.maxes}`}</span>
                <span className="opacity-30 text-xs px-1">vs</span>
                <span>{`${p2Stats.tons}/${p2Stats.highTons}/${p2Stats.maxes}`}</span>
              </div>
            </div>

            {/* Highest Checkout */}
            <div className="rounded-xl border border-border/40 bg-card/30 p-3 flex flex-col items-center text-center">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                {t('highestCheckout')}
              </span>
              <div className="flex items-center justify-center gap-2 font-mono text-base font-black text-foreground mt-1">
                <span className={p1Stats.highestCheckout > p2Stats.highestCheckout ? 'text-emerald-400' : ''}>
                  {p1Stats.highestCheckout > 0 ? p1Stats.highestCheckout : t('noCheckout')}
                </span>
                <span className="opacity-30 text-xs">/</span>
                <span className={p2Stats.highestCheckout > p1Stats.highestCheckout ? 'text-emerald-400' : ''}>
                  {p2Stats.highestCheckout > 0 ? p2Stats.highestCheckout : t('noCheckout')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Turn-by-Turn History Section */}
        <div className="rounded-2xl border border-border/40 bg-card/20 p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('throwsHistory')}
            </h3>

            {/* Unboxed Leg Selector Tabs */}
            {availableLegs.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto stylized-scrollbar py-0.5">
                {availableLegs.map((leg) => {
                  const isSelected = selectedLeg === leg;
                  return (
                    <button
                      key={leg}
                      type="button"
                      onClick={() => setSelectedLeg(leg)}
                      className={`h-8 px-3 rounded-xl text-xs transition-all font-mono ${
                        isSelected
                          ? 'bg-card text-foreground font-bold shadow-xs border border-border/50'
                          : 'border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                      }`}
                    >
                      {t('legTab', { number: leg })}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {roundRows.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-border/50 bg-muted/5 flex flex-col items-center justify-center text-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-muted/20 border border-border/40 flex items-center justify-center text-muted-foreground">
                <Target className="w-5 h-5" />
              </div>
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
            <div className="rounded-xl border border-border/40 overflow-hidden bg-card/20">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border/40 bg-muted/10 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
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
          )}
        </div>
      </main>
    </AppFrame>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Target,
  Tv,
  ArrowRight,
  BarChart2,
  Trophy,
  Clock,
  CheckCircle2,
  Users,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { GroupStandingsDialog } from '@/features/group-stage/GroupStandingsDialog';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { buildBracketView } from '@/domain/tournament/bracket-view';
import { derivePlayerInPlayState } from '@/domain/tournament/player-in-play';
import { parseTournamentPhases, createDefaultTournamentPhases } from '@/domain/tournament/phases';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import type { StoredPlayer } from './usePlayerLobby';

interface PlayerInPlayViewProps {
  tournament: TournamentRow;
  players: PlayerRow[];
  boards: BoardRow[];
  matches: MatchRow[];
  storedPlayer: StoredPlayer;
  currentUser?: { id: string; nickname?: string | null } | null;
}

export function PlayerInPlayView({
  tournament,
  players,
  boards,
  matches,
  storedPlayer,
  currentUser,
}: PlayerInPlayViewProps) {
  const tPlay = useTranslations('PlayerInPlay');
  const tGroup = useTranslations('GroupStage');
  const [showStandingsDialog, setShowStandingsDialog] = useState(false);

  const phases = (() => {
    const stored = parseTournamentPhases(tournament.phases);
    return stored.length ? stored : createDefaultTournamentPhases('single_elimination', tournament.max_players);
  })();

  const inPlayState = derivePlayerInPlayState(
    storedPlayer.id,
    tournament,
    matches,
    players,
    boards,
    phases
  );

  const championId = buildBracketView(matches, players, phases).championId;
  const isChampion = championId === storedPlayer.id;
  const champion = championId ? players.find((p) => p.id === championId) ?? null : null;

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const boardMap = new Map(boards.map((b) => [b.id, b]));

  if (!inPlayState) {
    return null;
  }

  const {
    activeMatch,
    activeRefereeDuty,
    nextMatch,
    upcomingRefereeDuty,
    completedMatches,
    groupContext,
    allGroups,
    stats,
  } = inPlayState;

  return (
    <div className="flex flex-col gap-6 w-full max-w-full min-w-0">
      {/* 1. HERO PERSPECTIVE CARD: Active Match OR Active Referee OR Next Match */}
      {isChampion ? (
        <div className="rounded-2xl border-2 border-amber-500/50 bg-gradient-to-b from-amber-500/15 via-card/30 to-card/20 backdrop-blur-md p-6 sm:p-8 shadow-lg flex flex-col items-center text-center gap-3">
          <div className="size-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
            <Trophy className="size-8 text-amber-400" />
          </div>
          <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
            {tPlay('championBadge')}
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-foreground break-words max-w-full">
            {tPlay('championTitle')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {tPlay('championDesc', { name: tournament.name })}
          </p>
        </div>
      ) : champion ? (
        <div className="rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] p-6 text-center flex flex-col items-center gap-2 shadow-xs">
          <Trophy className="size-8 text-amber-400" />
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {tPlay('tournamentFinished')}
          </span>
          <h3 className="text-lg font-bold text-foreground break-words max-w-full">
            {tPlay('championIs', { name: champion.nickname })}
          </h3>
        </div>
      ) : activeMatch ? (
        <div className="rounded-2xl border-2 border-primary/40 bg-gradient-to-b from-primary/10 via-card/30 to-card/20 backdrop-blur-md p-4 sm:p-6 shadow-lg flex flex-col gap-4 sm:gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-primary shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                {activeMatch.status === 'calling' ? tPlay('calledToBoard') : tPlay('matchInProgress')}
              </span>
            </div>

            {activeMatch.boardNumber ? (
              <Badge className="bg-primary text-primary-foreground font-mono font-bold px-2.5 py-0.5 sm:px-3 sm:py-1 text-xs sm:text-sm rounded-xl gap-1.5 shadow-sm shrink-0 inline-flex items-center whitespace-nowrap">
                <Tv className="size-3.5 shrink-0" />
                <span className="whitespace-nowrap">{tPlay('boardBadge', { number: activeMatch.boardNumber })}</span>
              </Badge>
            ) : (
              <Badge variant="outline" className="border-border/60 text-muted-foreground font-mono text-xs shrink-0">
                {tPlay('waitingForBoard')}
              </Badge>
            )}
          </div>

          {/* Versus Header */}
          <div className="flex items-center justify-between gap-2 sm:gap-4 py-2">
            {/* Player (Me) */}
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-[11px] sm:text-xs text-muted-foreground">{tPlay('you')}</span>
              <span className="text-base sm:text-2xl font-extrabold text-foreground truncate">
                {storedPlayer.nickname}
              </span>
              <span className="text-xs sm:text-sm font-mono text-primary font-bold mt-0.5 sm:mt-1">
                {activeMatch.myScore} {tPlay('pts')}
              </span>
            </div>

            {/* Score */}
            <div className="flex flex-col items-center justify-center shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl bg-card/60 border border-border/40 shadow-xs">
              <span className="text-xl sm:text-3xl font-black font-mono tracking-tight text-foreground">
                {activeMatch.myLegsWon} : {activeMatch.opponentLegsWon}
              </span>
              <span className="text-[9px] sm:text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                {tPlay('legsToWin', { count: activeMatch.legsToWin })}
              </span>
            </div>

            {/* Opponent */}
            <div className="flex flex-col items-end min-w-0 flex-1 text-right">
              <span className="text-[11px] sm:text-xs text-muted-foreground">{tPlay('opponent')}</span>
              <span className="text-base sm:text-2xl font-extrabold text-foreground truncate">
                {activeMatch.opponent ? (
                  <Link
                    href={`/player/${activeMatch.opponent.user_id || activeMatch.opponent.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline hover:text-primary transition-colors"
                  >
                    {activeMatch.opponent.nickname}
                  </Link>
                ) : (
                  'TBD'
                )}
              </span>
              <span className="text-xs sm:text-sm font-mono text-muted-foreground font-semibold mt-0.5 sm:mt-1">
                {activeMatch.opponentScore} {tPlay('pts')}
              </span>
            </div>
          </div>

          {/* Turn and Referee Info */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/40 text-xs">
            <div className="flex items-center gap-2">
              {activeMatch.isMyTurn ? (
                <span className="inline-flex items-center gap-1.5 font-bold text-primary">
                  <Target className="size-3.5" />
                  <span>{tPlay('yourTurn')}</span>
                </span>
              ) : (
                <span className="text-muted-foreground">
                  {tPlay('opponentTurn', { name: activeMatch.opponent?.nickname || 'Opponent' })}
                </span>
              )}
            </div>

            {activeMatch.referee && (
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <span>{tPlay('referee', { name: activeMatch.referee.nickname })}</span>
              </div>
            )}
          </div>

          {/* Scoring CTA */}
          <Button
            asChild
            size="lg"
            className="w-full h-11 sm:h-12 rounded-xl text-sm font-extrabold gap-2 shadow-md bg-primary text-primary-foreground hover:bg-primary/90 mt-1"
          >
            <Link href={`/match/${activeMatch.id}?from=/join/${encodeURIComponent(tournament.public_slug)}`}>
              <Target className="size-4" />
              <span>{tPlay('enterMatchScorer')}</span>
              <ArrowRight className="size-4 ml-auto rtl:-scale-x-100" />
            </Link>
          </Button>
        </div>
      ) : activeRefereeDuty ? (
        <div className="rounded-2xl border-2 border-amber-500/40 bg-gradient-to-b from-amber-500/10 via-card/30 to-card/20 backdrop-blur-md p-4 sm:p-6 shadow-lg flex flex-col gap-4 sm:gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                {tPlay('refereeDutyActive')}
              </span>
            </div>

            {activeRefereeDuty.boardNumber && (
              <Badge className="bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30 font-mono font-bold px-2.5 py-0.5 sm:px-3 sm:py-1 text-xs sm:text-sm rounded-xl gap-1.5 shrink-0 inline-flex items-center whitespace-nowrap">
                <Tv className="size-3.5 shrink-0" />
                <span className="whitespace-nowrap">{tPlay('boardBadge', { number: activeRefereeDuty.boardNumber })}</span>
              </Badge>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 sm:gap-4 py-2">
            <span className="text-base sm:text-xl font-bold text-foreground truncate min-w-0 flex-1">
              {activeRefereeDuty.player1 ? (
                <Link
                  href={`/player/${activeRefereeDuty.player1.user_id || activeRefereeDuty.player1.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline hover:text-primary transition-colors"
                >
                  {activeRefereeDuty.player1.nickname}
                </Link>
              ) : (
                'TBD'
              )}
            </span>
            <div className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-card/60 border border-border/40 font-mono font-bold text-base sm:text-lg shrink-0">
              {activeRefereeDuty.player1LegsWon} : {activeRefereeDuty.player2LegsWon}
            </div>
            <span className="text-base sm:text-xl font-bold text-foreground truncate min-w-0 flex-1 text-right">
              {activeRefereeDuty.player2 ? (
                <Link
                  href={`/player/${activeRefereeDuty.player2.user_id || activeRefereeDuty.player2.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline hover:text-primary transition-colors"
                >
                  {activeRefereeDuty.player2.nickname}
                </Link>
              ) : (
                'TBD'
              )}
            </span>
          </div>

          <Button
            asChild
            size="lg"
            className="w-full h-11 sm:h-12 rounded-xl text-sm font-extrabold gap-2 shadow-md bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Link href={`/match/${activeRefereeDuty.id}?from=/join/${encodeURIComponent(tournament.public_slug)}`}>
              <span>{tPlay('refereeScorerBtn')}</span>
              <ArrowRight className="size-4 ml-auto rtl:-scale-x-100" />
            </Link>
          </Button>
        </div>
      ) : nextMatch ? (
        <div className="rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] p-4 sm:p-6 shadow-xs flex flex-col gap-3.5 sm:gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-muted-foreground" />
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {tPlay('nextMatch')}
              </span>
            </div>
            <span className="text-xs font-mono font-semibold text-muted-foreground">
              {tPlay('round', { round: nextMatch.round })}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 sm:gap-4 py-1">
            <span className="text-base sm:text-xl font-bold text-foreground truncate min-w-0 flex-1">
              {storedPlayer.nickname}
            </span>
            <span className="text-xs font-bold text-muted-foreground px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-lg bg-muted/20 border border-border/40 shrink-0">
              vs
            </span>
            <span className="text-base sm:text-xl font-bold text-foreground truncate min-w-0 flex-1 text-right">
              {nextMatch.opponent ? (
                <Link
                  href={`/player/${nextMatch.opponent.user_id || nextMatch.opponent.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline hover:text-primary transition-colors"
                >
                  {nextMatch.opponent.nickname}
                </Link>
              ) : (
                'TBD'
              )}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/30 text-xs text-muted-foreground">
            <span className="truncate">
              {nextMatch.boardNumber
                ? tPlay('assignedToBoard', { number: nextMatch.boardNumber })
                : tPlay('waitingForBoardAssignment')}
            </span>
            <span className="shrink-0">{tPlay('firstToLegs', { count: nextMatch.legsToWin })}</span>
          </div>
        </div>
      ) : upcomingRefereeDuty ? (
        <div className="rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] p-6 shadow-xs flex flex-col gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <span>{tPlay('upcomingRefereeDuty')}</span>
          </div>
          <p className="text-sm text-foreground">
            {tPlay('refereeMatchUpcoming', {
              p1: upcomingRefereeDuty.player1?.nickname || 'TBD',
              p2: upcomingRefereeDuty.player2?.nickname || 'TBD',
              round: upcomingRefereeDuty.round,
            })}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] p-6 text-center flex flex-col items-center gap-2 shadow-xs">
          <CheckCircle2 className="size-8 text-emerald-400" />
          <h3 className="text-base font-bold text-foreground">{tPlay('allMatchesDoneTitle')}</h3>
          <p className="text-xs text-muted-foreground">{tPlay('allMatchesDoneDesc')}</p>
        </div>
      )}

      {/* 2. GROUP STANDINGS HERO CARD & DIALOG TRIGGER */}
      {groupContext && (
        <div className="rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] p-4 sm:p-6 shadow-xs flex flex-col gap-4 sm:gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Users className="size-5 text-muted-foreground shrink-0" />
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-foreground truncate">
                  {tGroup('groupTitle', { letter: formatGroupLetter(groupContext.groupNumber) })}
                </h3>
                <p className="text-xs text-muted-foreground truncate">{groupContext.phaseName}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Badge
                variant="outline"
                className={`font-semibold text-xs px-2.5 py-1 rounded-lg shrink-0 ${
                  groupContext.isQualifying
                    ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10'
                    : 'border-destructive/30 text-destructive bg-destructive/10'
                }`}
              >
                {groupContext.isQualifying
                  ? tGroup('advancingRankBadge', { rank: groupContext.rank })
                  : tGroup('nonAdvancingRankBadge', { rank: groupContext.rank })}
              </Badge>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {tournament.public_slug && (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="h-8 rounded-xl text-xs gap-1.5 font-semibold px-2.5 sm:px-3"
                  >
                    <Link href={`/tournaments/${tournament.public_slug}`} target="_blank">
                      <Trophy className="size-3.5 text-muted-foreground" />
                      <span className="hidden xs:inline sm:inline">{tPlay('bracketView')}</span>
                    </Link>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowStandingsDialog(true)}
                  className="h-8 rounded-xl text-xs gap-1.5 font-semibold px-2.5 sm:px-3"
                >
                  <BarChart2 className="size-3.5" />
                  <span>{tGroup('viewStandingsBtn')}</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Quick Group Standings Preview List - Full Width on Mobile */}
          <div className="w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] min-w-0 -mx-4 sm:w-full sm:max-w-full sm:mx-0 rounded-none sm:rounded-xl border-x-0 sm:border-x border-y sm:border border-border/40 bg-card/10 overflow-hidden divide-y divide-border/30">
            {groupContext.standings.map((standing, index) => {
              const rank = index + 1;
              const isQualifying = rank <= groupContext.qualifiersPerGroup;
              const isWildcard = !isQualifying && Boolean(groupContext.wildcardPlayerIds?.includes(standing.player.id));
              const isMe = standing.player.id === storedPlayer.id;

              return (
                <div
                  key={standing.player.id}
                  className={`px-3.5 py-2.5 flex items-center justify-between text-xs transition-colors ${
                    isMe
                      ? 'bg-primary/15 font-bold'
                      : isQualifying
                      ? 'bg-emerald-500/[0.02]'
                      : isWildcard
                      ? 'bg-amber-500/[0.04]'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1 mr-2">
                    <span
                      className={`font-mono text-[11px] size-5 rounded-full flex items-center justify-center shrink-0 ${
                        isQualifying
                          ? 'bg-emerald-500/15 text-emerald-400 font-bold'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {rank}
                    </span>
                    <span className={`truncate min-w-0 flex-1 ${isMe ? 'text-primary font-bold' : 'text-foreground'}`}>
                      <Link
                        href={`/player/${standing.player.user_id || standing.player.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline hover:text-primary transition-colors font-medium"
                      >
                        {standing.player.nickname}
                      </Link>
                    </span>
                    {isMe && (
                      <span className="text-[10px] text-primary shrink-0 font-bold">({tGroup('youBadge')})</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3 font-mono text-xs shrink-0">
                    <span className="text-muted-foreground" title={tGroup('played')}>
                      {standing.played} {tGroup('playedShort')}
                    </span>
                    <span className="font-bold text-foreground" title={tGroup('won')}>
                      {standing.wins} {tGroup('wonShort')}
                    </span>
                    <span className="text-muted-foreground" title={tGroup('legDiff')}>
                      {standing.legsFor - standing.legsAgainst > 0 ? '+' : ''}
                      {standing.legsFor - standing.legsAgainst}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. PLAYER STATS STRIP & RECENT MATCHES */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Left (md:col-span-5): Tournament Performance Stats */}
        <div className="md:col-span-5 rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] p-6 shadow-xs flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between pb-2 border-b border-border/40">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Trophy className="size-3.5 text-muted-foreground" />
              <span>{tPlay('tournamentStats')}</span>
            </h4>
          </div>

          <div className="grid grid-cols-3 gap-2 py-1">
            {/* Matches */}
            <div className="flex flex-col items-center justify-center p-3 rounded-xl bg-card/40 border border-border/30 text-center">
              <span className="text-xl sm:text-2xl font-extrabold font-mono text-foreground">
                {stats.matchesWon} / {stats.matchesPlayed}
              </span>
              <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mt-1">
                {tPlay('matchesWon')}
              </span>
            </div>

            {/* Legs */}
            <div className="flex flex-col items-center justify-center p-3 rounded-xl bg-card/40 border border-border/30 text-center">
              <span className="text-xl sm:text-2xl font-extrabold font-mono text-foreground">
                {stats.legsWon} - {stats.legsLost}
              </span>
              <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mt-1">
                {tPlay('legsWonLost')}
              </span>
            </div>

            {/* Leg Difference */}
            <div className="flex flex-col items-center justify-center p-3 rounded-xl bg-card/40 border border-border/30 text-center">
              <span
                className={`text-xl sm:text-2xl font-extrabold font-mono ${
                  stats.legsWon - stats.legsLost > 0
                    ? 'text-emerald-400'
                    : stats.legsWon - stats.legsLost < 0
                    ? 'text-destructive'
                    : 'text-muted-foreground'
                }`}
              >
                {stats.legsWon - stats.legsLost > 0 ? `+${stats.legsWon - stats.legsLost}` : stats.legsWon - stats.legsLost}
              </span>
              <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mt-1">
                {tPlay('legDiff')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm" className="h-9 rounded-xl text-xs gap-1.5 flex-1">
              <Link href={`/tv/${tournament.id}`} target="_blank">
                <Tv className="size-3.5 text-muted-foreground" />
                <span>{tPlay('openTvScoreboard')}</span>
              </Link>
            </Button>
            {currentUser && (
              <Button asChild variant="outline" size="sm" className="h-9 rounded-xl text-xs gap-1.5 flex-1">
                <Link href="/player">
                  <Trophy className="size-3.5 text-muted-foreground" />
                  <span>{tPlay('playerDashboard')}</span>
                </Link>
              </Button>
            )}
          </div>
        </div>

        {/* Right (md:col-span-7): Completed Matches History */}
        <div className="md:col-span-7 rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] p-6 shadow-xs flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between pb-2 border-b border-border/40">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Target className="size-3.5 text-muted-foreground" />
              <span>{tPlay('myCompletedMatches')} ({completedMatches.length})</span>
            </h4>
          </div>

          {completedMatches.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              {tPlay('noCompletedMatches')}
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-border/30 max-h-[220px] overflow-y-auto stylized-scrollbar">
              {completedMatches.map((m) => (
                <div key={m.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-bold px-1.5 py-0 rounded ${
                        m.isWinner
                          ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10'
                          : 'border-destructive/30 text-destructive bg-destructive/10'
                      }`}
                    >
                      {m.isWinner ? tPlay('winBadge') : tPlay('lossBadge')}
                    </Badge>
                    <span className="text-muted-foreground">vs</span>
                    <span className="font-semibold text-foreground truncate">
                      {m.opponent?.nickname || 'TBD'}
                    </span>
                  </div>

                  <div className="font-mono font-bold text-xs flex items-center gap-1">
                    <span className={m.isWinner ? 'text-foreground' : 'text-muted-foreground'}>
                      {m.myLegsWon}
                    </span>
                    <span className="text-muted-foreground/40">:</span>
                    <span className={!m.isWinner ? 'text-foreground' : 'text-muted-foreground'}>
                      {m.opponentLegsWon}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 4. MODAL DIALOG FOR FULL GROUP STANDINGS & FIXTURES */}
      <GroupStandingsDialog
        open={showStandingsDialog}
        onOpenChange={setShowStandingsDialog}
        groups={allGroups}
        qualifiersPerGroup={groupContext?.qualifiersPerGroup ?? 2}
        highlightPlayerId={storedPlayer.id}
        defaultGroupNumber={groupContext?.groupNumber ?? 1}
        playerMap={playerMap}
        boardMap={boardMap}
      />
    </div>
  );
}

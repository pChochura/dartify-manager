'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Target,
  Tv,
  ArrowRight,
  Trophy,
  Clock,
  CheckCircle2,
  Banknote,
  Flame,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PlayerNameLink } from '@/components/PlayerNameLink';
import type { PlayerInPlayState } from '@/domain/tournament/player-in-play';
import { resolveDivisionSemanticKey } from '@/domain/tournament/divisions';
import { joinTournamentBySlugAction } from '@/app/join/actions';
import type { PlayerRow, TournamentRow } from '@/types/rows';
import type { StoredPlayer } from './usePlayerLobby';
import type { SiblingDivisionItem } from './PlayerJoinClient';

interface MissionControlHeroProps {
  inPlayState: PlayerInPlayState;
  tournament: TournamentRow;
  storedPlayer: StoredPlayer;
  champion: PlayerRow | null;
  isChampion: boolean;
  divisions?: SiblingDivisionItem[];
}

export function MissionControlHero({
  inPlayState,
  tournament,
  storedPlayer,
  champion,
  isChampion,
  divisions,
}: MissionControlHeroProps) {
  const router = useRouter();
  const tPlay = useTranslations('PlayerInPlay');
  const [isJoining, setIsJoining] = useState(false);

  const {
    activeMatch,
    activeRefereeDuty,
    nextMatch,
    upcomingRefereeDuty,
  } = inPlayState;

  // 1. PRIORITY 1: ACTIVE MATCH OR CALLED TO BOARD
  if (activeMatch) {
    const isCalling = activeMatch.status === 'calling';
    const opponentName = activeMatch.opponent?.nickname || tPlay('defaultOpponent');

    return (
      <div className="rounded-2xl border border-border/60 bg-card/40 p-4 sm:p-5 flex flex-col gap-3.5">
        {/* Status Header: Board Badge + Live State */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-primary shrink-0 animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider text-foreground">
              {isCalling ? tPlay('calledToBoard') : tPlay('matchInProgress')}
            </span>
          </div>

          {activeMatch.boardNumber ? (
            <Badge
              variant="outline"
              className="border-primary/40 text-primary font-mono font-bold px-2.5 py-0.5 text-xs rounded-lg gap-1.5 inline-flex items-center"
            >
              <Tv className="size-3" />
              <span>{tPlay('boardBadge', { number: activeMatch.boardNumber })}</span>
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="border-border/50 text-muted-foreground font-mono text-xs"
            >
              {tPlay('waitingForBoard')}
            </Badge>
          )}
        </div>

        {/* Versus Matchup Section */}
        <div className="flex items-center justify-between gap-3 py-1 w-full min-w-0">
          {/* Player (Me) */}
          <div className="flex flex-col min-w-0 flex-1 overflow-hidden">
            <span className="text-base sm:text-xl font-bold text-foreground truncate block">
              {storedPlayer.nickname}
            </span>
            <span className="text-xs font-mono text-primary font-medium mt-0.5 truncate block max-w-full">
              {activeMatch.myScore} {tPlay('pts')}
            </span>
          </div>

          {/* Legs Score */}
          <div className="flex flex-col items-center justify-center shrink-0 px-3.5 py-1.5 rounded-xl bg-muted/20 border border-border/40 min-w-[72px]">
            <span className="text-xl sm:text-2xl font-black font-mono tracking-tight text-foreground whitespace-nowrap">
              {activeMatch.myLegsWon} : {activeMatch.opponentLegsWon}
            </span>
            <span className="text-[9px] uppercase font-semibold text-muted-foreground tracking-wider whitespace-nowrap">
              {tPlay('legsToWin', { count: activeMatch.legsToWin })}
            </span>
          </div>

          {/* Opponent */}
          <div className="flex flex-col items-end min-w-0 flex-1 text-right overflow-hidden">
            <div className="w-full min-w-0 truncate text-right">
              {activeMatch.opponent ? (
                <PlayerNameLink
                  name={opponentName}
                  fallbackId={activeMatch.opponent.user_id}
                  teamPlayer1Name={activeMatch.opponent.team_player1_name}
                  teamPlayer2Name={activeMatch.opponent.team_player2_name}
                  teamPlayer1Id={activeMatch.opponent.team_player1_user_id}
                  teamPlayer2Id={activeMatch.opponent.team_player2_user_id}
                  className="text-base sm:text-xl font-bold text-foreground truncate block"
                  linkClassName="text-base sm:text-xl font-bold text-foreground hover:underline hover:text-primary transition-colors truncate block"
                />
              ) : (
                <span className="text-base sm:text-xl font-bold text-foreground truncate block">
                  {opponentName}
                </span>
              )}
            </div>
            <span className="text-xs font-mono text-muted-foreground font-medium mt-0.5 truncate block max-w-full">
              {activeMatch.opponentScore} {tPlay('pts')}
            </span>
          </div>
        </div>

        {/* Turn Status */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/30 text-xs">
          <div className="min-w-0 truncate">
            {activeMatch.isMyTurn ? (
              <span className="inline-flex items-center gap-1.5 font-bold text-primary">
                <Target className="size-3.5" />
                <span>{tPlay('yourTurn')}</span>
              </span>
            ) : (
              <span className="text-muted-foreground truncate block">
                {tPlay('opponentTurn', { name: opponentName })}
              </span>
            )}
          </div>

          {activeMatch.referee && (
            <span className="text-muted-foreground text-[11px]">
              {tPlay('referee', { name: activeMatch.referee.nickname })}
            </span>
          )}
        </div>

        {/* Primary CTA Button */}
        <Button
          asChild
          size="lg"
          className="w-full h-11 rounded-xl text-sm font-bold gap-2 bg-primary text-primary-foreground hover:bg-primary/90 mt-0.5"
        >
          <Link
            href={`/match/${activeMatch.id}?from=/join/${encodeURIComponent(tournament.public_slug)}&player=${encodeURIComponent(storedPlayer.id)}`}
          >
            <Target className="size-4" />
            <span>{tPlay('enterMatchScorer')}</span>
            <ArrowRight className="size-4 ml-auto rtl:-scale-x-100" />
          </Link>
        </Button>
      </div>
    );
  }

  // 4. PRIORITY 2: ACTIVE REFEREE DUTY
  if (activeRefereeDuty) {
    const p1Name = activeRefereeDuty.player1?.nickname || tPlay('tbd');
    const p2Name = activeRefereeDuty.player2?.nickname || tPlay('tbd');

    return (
      <div className="rounded-2xl border border-amber-500/30 bg-card/40 p-4 sm:p-5 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-amber-500 shrink-0" />
            <span className="text-xs font-bold uppercase tracking-wider text-amber-500">
              {tPlay('refereeDutyActive')}
            </span>
          </div>

          {activeRefereeDuty.boardNumber && (
            <Badge
              variant="outline"
              className="border-amber-500/40 text-amber-500 font-mono font-bold px-2 py-0.5 text-xs rounded-lg gap-1 inline-flex items-center"
            >
              <Tv className="size-3" />
              <span>{tPlay('boardBadge', { number: activeRefereeDuty.boardNumber })}</span>
            </Badge>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 py-1">
          <span className="text-base sm:text-lg font-bold text-foreground truncate min-w-0 flex-1">
            {activeRefereeDuty.player1 ? (
              <PlayerNameLink
                name={p1Name}
                fallbackId={activeRefereeDuty.player1.user_id}
                teamPlayer1Name={activeRefereeDuty.player1.team_player1_name}
                teamPlayer2Name={activeRefereeDuty.player1.team_player2_name}
                teamPlayer1Id={activeRefereeDuty.player1.team_player1_user_id}
                teamPlayer2Id={activeRefereeDuty.player1.team_player2_user_id}
                className="hover:underline hover:text-primary transition-colors truncate"
              />
            ) : (
              p1Name
            )}
          </span>
          <div className="px-3 py-1 rounded-xl bg-muted/20 border border-border/40 font-mono font-bold text-base shrink-0">
            {activeRefereeDuty.player1LegsWon} : {activeRefereeDuty.player2LegsWon}
          </div>
          <span className="text-base sm:text-lg font-bold text-foreground truncate min-w-0 flex-1 text-right">
            {activeRefereeDuty.player2 ? (
              <PlayerNameLink
                name={p2Name}
                fallbackId={activeRefereeDuty.player2.user_id}
                teamPlayer1Name={activeRefereeDuty.player2.team_player1_name}
                teamPlayer2Name={activeRefereeDuty.player2.team_player2_name}
                teamPlayer1Id={activeRefereeDuty.player2.team_player1_user_id}
                teamPlayer2Id={activeRefereeDuty.player2.team_player2_user_id}
                className="hover:underline hover:text-primary transition-colors truncate"
              />
            ) : (
              p2Name
            )}
          </span>
        </div>

        <Button
          asChild
          size="lg"
          className="w-full h-11 rounded-xl text-sm font-bold gap-2 bg-amber-500 text-black hover:bg-amber-400"
        >
          <Link
            href={`/match/${activeRefereeDuty.id}?from=/join/${encodeURIComponent(tournament.public_slug)}&player=${encodeURIComponent(storedPlayer.id)}`}
          >
            <span>{tPlay('refereeScorerBtn')}</span>
            <ArrowRight className="size-4 ml-auto rtl:-scale-x-100" />
          </Link>
        </Button>
      </div>
    );
  }

  // 5. PRIORITY 3: NEXT MATCH ON DECK
  if (nextMatch) {
    const opponentName = nextMatch.opponent?.nickname || tPlay('tbd');

    return (
      <div className="rounded-2xl border border-border/50 bg-card/30 p-4 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <Clock className="size-3.5 text-muted-foreground" />
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {tPlay('nextMatch')}
            </span>
          </div>
          <span className="text-xs font-mono text-muted-foreground">
            {tPlay('round', { round: nextMatch.round })}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 py-0.5 w-full min-w-0">
          <span className="text-sm sm:text-base font-bold text-foreground truncate min-w-0 flex-1 block">
            {storedPlayer.nickname}
          </span>
          <span className="text-xs font-semibold text-muted-foreground px-2 py-0.5 rounded-md bg-muted/20 border border-border/30 shrink-0">
            {tPlay('vs')}
          </span>
          <div className="min-w-0 flex-1 text-right truncate">
            {nextMatch.opponent ? (
              <PlayerNameLink
                name={opponentName}
                fallbackId={nextMatch.opponent.user_id}
                teamPlayer1Name={nextMatch.opponent.team_player1_name}
                teamPlayer2Name={nextMatch.opponent.team_player2_name}
                teamPlayer1Id={nextMatch.opponent.team_player1_user_id}
                teamPlayer2Id={nextMatch.opponent.team_player2_user_id}
                className="text-sm sm:text-base font-bold text-foreground truncate block"
                linkClassName="text-sm sm:text-base font-bold text-foreground hover:underline hover:text-primary transition-colors truncate block"
              />
            ) : (
              <span className="text-sm sm:text-base font-bold text-foreground truncate block">
                {opponentName}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/20 text-xs text-muted-foreground">
          <span className="truncate">
            {nextMatch.boardNumber
              ? tPlay('assignedToBoard', { number: nextMatch.boardNumber })
              : tPlay('waitingForBoardAssignment')}
          </span>
          <span className="shrink-0">{tPlay('firstToLegs', { count: nextMatch.legsToWin })}</span>
        </div>
      </div>
    );
  }

  // 4. PRIORITY 4: UPCOMING REFEREE DUTY
  if (upcomingRefereeDuty) {
    const p1Name = upcomingRefereeDuty.player1?.nickname || tPlay('tbd');
    const p2Name = upcomingRefereeDuty.player2?.nickname || tPlay('tbd');

    return (
      <div className="rounded-2xl border border-border/50 bg-card/30 p-4 flex flex-col gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {tPlay('upcomingRefereeDuty')}
        </span>
        <p className="text-xs text-foreground">
          {tPlay('refereeMatchUpcoming', {
            p1: p1Name,
            p2: p2Name,
            round: upcomingRefereeDuty.round,
          })}
        </p>
      </div>
    );
  }

  // 5. CHAMPION (User won the tournament, and has no remaining active matches)
  if (isChampion) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-card/40 p-5 text-center flex flex-col items-center gap-2">
        <Trophy className="size-8 text-amber-400" />
        <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
          {tPlay('championBadge')}
        </span>
        <h2 className="text-xl sm:text-2xl font-black text-foreground break-words max-w-full">
          {tPlay('championTitle')}
        </h2>
        <p className="text-xs text-muted-foreground">
          {tPlay('championDesc', { name: tournament.name })}
        </p>
      </div>
    );
  }

  // 6. TOURNAMENT COMPLETED (All matches in the tournament are complete, someone else is champion)
  if (champion && tournament.status === 'completed') {
    return (
      <div className="rounded-2xl border border-border/50 bg-card/30 p-5 text-center flex flex-col items-center gap-1.5">
        <Trophy className="size-6 text-amber-400" />
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {tPlay('tournamentFinished')}
        </span>
        <h3 className="text-base font-bold text-foreground">
          {tPlay('championIs', { name: champion.nickname })}
        </h3>
      </div>
    );
  }

  // 7. PRIORITY 5: ELIMINATED WITH LUCKY LOSER INVITATION
  const luckyLoserDiv = divisions?.find(
    (d) => d.is_consolation || resolveDivisionSemanticKey(d.division_name || '') === 'lucky_loser'
  );

  const handleJoinLuckyLoser = async () => {
    if (!luckyLoserDiv) return;
    setIsJoining(true);
    try {
      const res = await joinTournamentBySlugAction(
        luckyLoserDiv.public_slug,
        storedPlayer.nickname
      );
      if (res?.success) {
        router.replace(`/join/${encodeURIComponent(luckyLoserDiv.public_slug)}`);
      } else {
        setIsJoining(false);
      }
    } catch {
      setIsJoining(false);
    }
  };

  if (
    inPlayState.isEliminated &&
    luckyLoserDiv &&
    !tournament.is_consolation &&
    luckyLoserDiv.status !== 'completed' &&
    luckyLoserDiv.status !== 'trashed'
  ) {
    return (
      <div className="rounded-2xl border border-amber-500/40 bg-card/40 p-5 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="size-5 text-amber-500 shrink-0" />
            <h3 className="text-base font-bold text-foreground">
              {tPlay('luckyLoserInviteTitle')}
            </h3>
          </div>
          <Badge
            variant="outline"
            className="border-amber-500/40 text-amber-600 dark:text-amber-400 font-mono text-xs font-semibold"
          >
            {luckyLoserDiv.division_name || 'Lucky Loser'}
          </Badge>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">
          {tPlay('luckyLoserInviteSubtitle')}
        </p>

        {luckyLoserDiv.requires_fee ? (
          <div className="flex items-center justify-between p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs">
            <div className="flex items-center gap-2">
              <Banknote className="size-4 text-amber-500 shrink-0" />
              <span className="font-semibold text-foreground">
                {tPlay('luckyLoserFeeLabel')}:
              </span>
              <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                {luckyLoserDiv.entry_fee_amount || tPlay('feeRequired')}
              </span>
            </div>
            <span className="text-[11px] text-muted-foreground">
              {tPlay('payToOrganizerHint')}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-muted/20 border border-border/40 text-xs text-muted-foreground">
            <CheckCircle2 className="size-4 text-emerald-500 shrink-0" />
            <span>{tPlay('luckyLoserFreeNotice')}</span>
          </div>
        )}

        <Button
          size="lg"
          disabled={isJoining}
          onClick={handleJoinLuckyLoser}
          className="w-full h-11 rounded-xl text-sm font-bold gap-2 bg-amber-500 text-black hover:bg-amber-400 mt-1"
        >
          <Flame className="size-4" />
          <span>{isJoining ? tPlay('joiningLuckyLoser') : tPlay('confirmLuckyLoserJoinBtn')}</span>
          <ArrowRight className="size-4 ml-auto rtl:-scale-x-100" />
        </Button>
      </div>
    );
  }

  // 8. STANDBY: All scheduled matches done / waiting for next phase
  return (
    <div className="rounded-2xl border border-border/50 bg-card/30 p-5 text-center flex flex-col items-center gap-2">
      {tournament.is_consolation && tournament.requires_fee && (
        <div className="mb-1">
          {storedPlayer.fee_paid ? (
            <Badge
              variant="outline"
              className="border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 font-bold px-2.5 py-0.5 text-xs rounded-lg gap-1.5 inline-flex items-center"
            >
              <CheckCircle2 className="size-3" />
              <span>{tPlay('feePaidBadge')}</span>
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="border-amber-500/40 text-amber-700 dark:text-amber-300 bg-amber-500/10 font-bold px-2.5 py-0.5 text-xs rounded-lg gap-1.5 inline-flex items-center"
            >
              <Banknote className="size-3" />
              <span>
                {tPlay('feePendingBadge', {
                  amount: tournament.entry_fee_amount || tPlay('feeRequired'),
                })}
              </span>
            </Badge>
          )}
        </div>
      )}
      <CheckCircle2 className="size-6 text-emerald-400" />
      <h3 className="text-sm sm:text-base font-bold text-foreground">{tPlay('allMatchesDoneTitle')}</h3>
      <p className="text-xs text-muted-foreground">{tPlay('allMatchesDoneDesc')}</p>
    </div>
  );
}

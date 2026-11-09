'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Trophy, Target } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/EmptyState';
import { PlayerNameLink } from '@/components/PlayerNameLink';
import type { PlayerInPlayStats, PlayerInPlayMatchSummary } from '@/domain/tournament/player-in-play';
import { cn } from '@/lib/utils';

interface PlayerStatsTabProps {
  stats: PlayerInPlayStats;
  completedMatches: PlayerInPlayMatchSummary[];
  onSelectMatch?: (matchId: string) => void;
}

export function PlayerStatsTab({
  stats,
  completedMatches,
  onSelectMatch,
}: PlayerStatsTabProps) {
  const tPlay = useTranslations('PlayerInPlay');
  const legDiff = stats.legsWon - stats.legsLost;

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* 1. Concise 3-Tile Metric Strip */}
      <div className="rounded-2xl border border-border/50 bg-card/30 p-3.5 sm:p-4 flex flex-col gap-2.5">
        <div className="flex items-center gap-1.5 pb-1 border-b border-border/30">
          <Trophy className="size-3.5 text-muted-foreground" />
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {tPlay('tournamentStats')}
          </h4>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {/* Matches Won */}
          <div className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-card/40 border border-border/30 text-center">
            <span className="text-lg sm:text-xl font-bold font-mono text-foreground">
              {stats.matchesWon} / {stats.matchesPlayed}
            </span>
            <span className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mt-0.5">
              {tPlay('matchesWon')}
            </span>
          </div>

          {/* Legs Won - Lost */}
          <div className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-card/40 border border-border/30 text-center">
            <span className="text-lg sm:text-xl font-bold font-mono text-foreground">
              {stats.legsWon} - {stats.legsLost}
            </span>
            <span className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mt-0.5">
              {tPlay('legsWonLost')}
            </span>
          </div>

          {/* Leg Difference */}
          <div className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-card/40 border border-border/30 text-center">
            <span
              className={cn(
                'text-lg sm:text-xl font-bold font-mono',
                legDiff > 0
                  ? 'text-emerald-400'
                  : legDiff < 0
                  ? 'text-muted-foreground'
                  : 'text-muted-foreground'
              )}
            >
              {legDiff > 0 ? `+${legDiff}` : legDiff}
            </span>
            <span className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mt-0.5">
              {tPlay('legDiff')}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Chronological Match Log */}
      <div className="rounded-2xl border border-border/50 bg-card/30 p-3.5 sm:p-4 flex flex-col gap-2.5">
        <div className="flex items-center gap-1.5 pb-1 border-b border-border/30">
          <Target className="size-3.5 text-muted-foreground" />
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {tPlay('myCompletedMatches')} ({completedMatches.length})
          </h4>
        </div>

        {completedMatches.length === 0 ? (
          <EmptyState
            size="compact"
            icon={<Target />}
            title={tPlay('noCompletedMatches')}
          />
        ) : (
          <div className="flex flex-col divide-y divide-border/20">
            {completedMatches.map((m) => {
              const opponentName = m.opponent?.nickname || tPlay('tbd');

              return (
                <div
                  key={m.id}
                  role={onSelectMatch ? 'button' : undefined}
                  tabIndex={onSelectMatch ? 0 : undefined}
                  onClick={onSelectMatch ? () => onSelectMatch(m.id) : undefined}
                  onKeyDown={
                    onSelectMatch
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectMatch(m.id);
                          }
                        }
                      : undefined
                  }
                  className={cn(
                    'py-2.5 px-2 -mx-2 rounded-xl flex items-center justify-between text-xs transition-colors select-none',
                    onSelectMatch &&
                      'cursor-pointer hover:bg-muted/20 active:bg-muted/30 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40'
                  )}
                >
                  {/* Result Badge + Opponent */}
                  <div className="flex items-center gap-2 min-w-0 flex-1 mr-2">
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-[10px] font-bold px-1.5 py-0 rounded shrink-0',
                        m.isWinner
                          ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10'
                          : 'border-border/40 text-muted-foreground bg-muted/20'
                      )}
                    >
                      {m.isWinner ? tPlay('winBadge') : tPlay('lossBadge')}
                    </Badge>

                    <span className="text-muted-foreground text-[10px] shrink-0">
                      {tPlay('vs')}
                    </span>

                    <span className="font-medium text-foreground truncate min-w-0 flex-1 block">
                      {m.opponent ? (
                        <PlayerNameLink
                          name={opponentName}
                          fallbackId={m.opponent.user_id}
                          teamPlayer1Name={m.opponent.team_player1_name}
                          teamPlayer2Name={m.opponent.team_player2_name}
                          teamPlayer1Id={m.opponent.team_player1_user_id}
                          teamPlayer2Id={m.opponent.team_player2_user_id}
                          onClick={(e) => e.stopPropagation()}
                          className="hover:underline hover:text-primary transition-colors truncate block"
                          linkClassName="hover:underline hover:text-primary transition-colors truncate block"
                        />
                      ) : (
                        opponentName
                      )}
                    </span>
                  </div>

                  {/* Leg Score & Round */}
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-[11px] text-muted-foreground font-mono">
                      {tPlay('round', { round: m.round })}
                    </span>

                    <div className="font-mono font-bold text-xs flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted/20 border border-border/30">
                      <span className={m.isWinner ? 'text-foreground' : 'text-muted-foreground'}>
                        {m.myLegsWon}
                      </span>
                      <span className="text-muted-foreground/40">:</span>
                      <span className={!m.isWinner ? 'text-foreground' : 'text-muted-foreground'}>
                        {m.opponentLegsWon}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

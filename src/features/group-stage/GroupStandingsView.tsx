'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Trophy, Users, Tv, Scale } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { GroupOverview } from '@/domain/tournament/player-in-play';
import type { MatchRow, PlayerRow, BoardRow } from '@/types/rows';

interface GroupStandingsViewProps {
  groups: GroupOverview[];
  qualifiersPerGroup?: number;
  highlightPlayerId?: string | null;
  defaultGroupNumber?: number | null;
  playerMap?: Map<string, PlayerRow>;
  boardMap?: Map<string, BoardRow>;
  onSelectMatch?: (match: MatchRow) => void;
  className?: string;
  variant?: 'dialog' | 'embedded' | 'tv';
}

export function GroupStandingsView({
  groups,
  qualifiersPerGroup = 2,
  highlightPlayerId,
  defaultGroupNumber,
  playerMap,
  boardMap,
  className = '',
}: GroupStandingsViewProps) {
  const t = useTranslations('GroupStage');
  const tBracket = useTranslations('Tournament.bracket');

  // Selected group tab (default to defaultGroupNumber or first group)
  const initialGroup = defaultGroupNumber && groups.some((g) => g.groupNumber === defaultGroupNumber)
    ? defaultGroupNumber
    : (groups[0]?.groupNumber ?? 1);

  const [selectedGroupNumber, setSelectedGroupNumber] = useState<number>(initialGroup);

  if (groups.length === 0) {
    return (
      <div className="p-8 text-center text-muted-foreground flex flex-col items-center gap-2">
        <Users className="size-8 text-muted-foreground/50" />
        <p className="text-sm font-medium">{t('noGroups')}</p>
      </div>
    );
  }

  const activeGroup = groups.find((g) => g.groupNumber === selectedGroupNumber) || groups[0];
  const { standings, matches } = activeGroup;

  return (
    <div className={`flex flex-col gap-5 ${className}`}>
      {/* 1. Group Selector Tabs (Unboxed, elevated card style when active) */}
      {groups.length > 1 && (
        <div className="flex items-center gap-1.5 p-0 bg-transparent border-0 overflow-x-auto stylized-scrollbar shrink-0">
          {groups.map((group) => {
            const isSelected = group.groupNumber === selectedGroupNumber;
            const hasHighlightedPlayer = highlightPlayerId
              ? group.standings.some((s) => s.player.id === highlightPlayerId)
              : false;

            return (
              <button
                key={group.groupNumber}
                type="button"
                onClick={() => setSelectedGroupNumber(group.groupNumber)}
                className={`h-8 px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 ${
                  isSelected
                    ? 'bg-card text-foreground shadow-xs border border-border/50'
                    : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                }`}
              >
                <span>{t('groupTitle', { number: group.groupNumber })}</span>
                {hasHighlightedPlayer && (
                  <span className="size-1.5 rounded-full bg-primary" />
                )}
                <span className="text-[10px] opacity-70 font-mono">
                  ({group.standings.length})
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* 2. Group Standings Table */}
      <div className="rounded-2xl border border-border/40 bg-card/25 backdrop-blur-[2px] overflow-hidden shadow-xs flex flex-col">
        {/* Table Title Bar */}
        <div className="px-4 py-3 border-b border-border/40 bg-muted/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="size-4 text-primary" />
            <h3 className="text-sm font-bold text-foreground">
              {t('groupTitle', { number: activeGroup.groupNumber })} {t('tableHeading')}
            </h3>
          </div>
          <span className="text-xs text-muted-foreground">
            {t('advancementCutoff', { count: qualifiersPerGroup })}
          </span>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto stylized-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border/40 text-[11px] font-semibold text-muted-foreground bg-muted/5 uppercase tracking-wider">
                <th className="py-2.5 px-3 text-center w-8">#</th>
                <th className="py-2.5 px-3">{t('player')}</th>
                <th className="py-2.5 px-2 text-center w-10" title={t('played')}>{t('playedShort')}</th>
                <th className="py-2.5 px-2 text-center w-10" title={t('won')}>{t('wonShort')}</th>
                <th className="py-2.5 px-2 text-center w-10" title={t('lost')}>{t('lostShort')}</th>
                <th className="py-2.5 px-3 text-center w-16" title={t('legs')}>{t('legsShort')}</th>
                <th className="py-2.5 px-2 text-center w-12" title={t('legDiff')}>{t('legDiffShort')}</th>
                <th className="py-2.5 px-3 text-center w-24">{t('status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30">
              {standings.map((standing, index) => {
                const rank = index + 1;
                const isQualifying = rank <= qualifiersPerGroup;
                const isLastQualifier = rank === qualifiersPerGroup && rank < standings.length;
                const isMe = highlightPlayerId === standing.player.id;
                const legDiff = standing.legsFor - standing.legsAgainst;

                return (
                  <tr
                    key={standing.player.id}
                    className={`transition-colors ${
                      isMe
                        ? 'bg-primary/10 font-medium'
                        : isQualifying
                        ? 'bg-emerald-500/[0.03] hover:bg-muted/30'
                        : 'hover:bg-muted/30'
                    } ${isLastQualifier ? 'border-b-2 border-b-emerald-500/40' : ''}`}
                  >
                    {/* Rank */}
                    <td className="py-2.5 px-3 text-center font-mono font-bold">
                      <span
                        className={`inline-flex items-center justify-center size-5 rounded-full text-[11px] ${
                          isQualifying
                            ? 'bg-emerald-500/15 text-emerald-400 font-extrabold'
                            : 'text-muted-foreground'
                        }`}
                      >
                        {rank}
                      </span>
                    </td>

                    {/* Player Info */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`truncate text-sm ${isMe ? 'text-primary font-bold' : 'text-foreground font-semibold'}`}>
                          {standing.player.nickname}
                        </span>
                        {standing.player.seed_number && (
                          <span className="font-mono text-[10px] text-muted-foreground/70 shrink-0">
                            #{standing.player.seed_number}
                          </span>
                        )}
                        {isMe && (
                          <Badge
                            variant="outline"
                            className="text-[9px] px-1.5 py-0 rounded border-primary/30 bg-primary/15 text-primary shrink-0"
                          >
                            {t('youBadge')}
                          </Badge>
                        )}
                      </div>
                    </td>

                    {/* Played */}
                    <td className="py-2.5 px-2 text-center font-mono text-muted-foreground">
                      {standing.played}
                    </td>

                    {/* Won */}
                    <td className="py-2.5 px-2 text-center font-mono font-bold text-foreground">
                      {standing.wins}
                    </td>

                    {/* Lost */}
                    <td className="py-2.5 px-2 text-center font-mono text-muted-foreground">
                      {standing.played - standing.wins}
                    </td>

                    {/* Legs (LF : LA) */}
                    <td className="py-2.5 px-3 text-center font-mono text-xs">
                      <span className="text-foreground">{standing.legsFor}</span>
                      <span className="text-muted-foreground/40 px-1">:</span>
                      <span className="text-muted-foreground">{standing.legsAgainst}</span>
                    </td>

                    {/* Leg Difference */}
                    <td className="py-2.5 px-2 text-center font-mono font-bold text-xs">
                      <span
                        className={
                          legDiff > 0
                            ? 'text-emerald-400'
                            : legDiff < 0
                            ? 'text-destructive'
                            : 'text-muted-foreground'
                        }
                      >
                        {legDiff > 0 ? `+${legDiff}` : legDiff}
                      </span>
                    </td>

                    {/* Status Badge */}
                    <td className="py-2.5 px-3 text-center">
                      {isQualifying ? (
                        <Badge
                          variant="outline"
                          className="px-2 py-0.5 text-[10px] font-semibold border-emerald-500/30 text-emerald-400 bg-emerald-500/10 rounded-md"
                        >
                          {tBracket('qualifying')}
                        </Badge>
                      ) : (
                        <span className="text-[10px] text-muted-foreground/60 font-medium">
                          {t('eliminated')}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Group Matches & Head-to-Head Fixtures */}
      {matches.length > 0 && (
        <div className="rounded-2xl border border-border/40 bg-card/25 backdrop-blur-[2px] overflow-hidden shadow-xs flex flex-col">
          <div className="px-4 py-3 border-b border-border/40 bg-muted/10 flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('groupMatches')} ({matches.length})
            </h4>
          </div>

          <div className="divide-y divide-border/30 max-h-[320px] overflow-y-auto stylized-scrollbar">
            {matches.map((m) => {
              const p1 = playerMap?.get(m.player1_id || '') || null;
              const p2 = playerMap?.get(m.player2_id || '') || null;
              const ref = m.referee_id ? playerMap?.get(m.referee_id) : null;
              const board = m.board_id ? boardMap?.get(m.board_id) : null;

              const isCompleted = m.status === 'completed' || m.status === 'walkover';
              const isInProgress = m.status === 'in_progress' || m.status === 'calling';
              const isRelevantToUser = highlightPlayerId && (m.player1_id === highlightPlayerId || m.player2_id === highlightPlayerId);

              return (
                <div
                  key={m.id}
                  className={`p-3 text-xs flex items-center justify-between gap-3 transition-colors ${
                    isRelevantToUser ? 'bg-primary/5' : 'hover:bg-muted/20'
                  }`}
                >
                  {/* Left: Round & Board info */}
                  <div className="flex flex-col gap-1 min-w-[70px] shrink-0">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground">
                      {t('round', { round: m.round })}
                    </span>
                    {board ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-primary">
                        <Tv className="size-3" />
                        <span>T{board.board_number}</span>
                      </span>
                    ) : (
                      <span className="text-[10px] text-muted-foreground/60">
                        {m.status === 'pending' ? t('pending') : ''}
                      </span>
                    )}
                  </div>

                  {/* Center: Matchup & Score */}
                  <div className="flex-1 min-w-0 flex items-center justify-center gap-2">
                    <span
                      className={`truncate text-right flex-1 ${
                        m.winner_id === m.player1_id
                          ? 'font-bold text-foreground'
                          : m.player1_id === highlightPlayerId
                          ? 'font-bold text-primary'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {p1?.nickname || 'TBD'}
                    </span>

                    <div className="px-2.5 py-1 rounded-lg bg-card/60 border border-border/40 font-mono font-bold text-xs shrink-0 flex items-center gap-1">
                      {isCompleted ? (
                        <>
                          <span className={m.winner_id === m.player1_id ? 'text-foreground' : 'text-muted-foreground'}>
                            {m.player1_legs_won}
                          </span>
                          <span className="text-muted-foreground/40">:</span>
                          <span className={m.winner_id === m.player2_id ? 'text-foreground' : 'text-muted-foreground'}>
                            {m.player2_legs_won}
                          </span>
                        </>
                      ) : isInProgress ? (
                        <span className="text-primary motion-safe:animate-pulse">
                          {m.player1_legs_won} : {m.player2_legs_won}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/50">vs</span>
                      )}
                    </div>

                    <span
                      className={`truncate text-left flex-1 ${
                        m.winner_id === m.player2_id
                          ? 'font-bold text-foreground'
                          : m.player2_id === highlightPlayerId
                          ? 'font-bold text-primary'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {p2?.nickname || 'TBD'}
                    </span>
                  </div>

                  {/* Right: Referee info */}
                  {ref && (
                    <div className="hidden sm:flex items-center gap-1 text-[10px] text-muted-foreground/70 shrink-0">
                      <Scale className="size-3" />
                      <span className="truncate max-w-[80px]">{ref.nickname}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

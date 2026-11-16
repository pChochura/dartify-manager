'use client';

import React, { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Download, Layers } from '@/components/icons';
import { AppHeader } from '@/components/AppHeader';
import { Button } from '@/components/ui/button';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { getGroupStandings } from '@/domain/tournament/phase-engine';
import { projectGroupStandingsPreStart } from '@/domain/tournament/bracket-view';
import { buildGroupMatrix } from '@/domain/tournament/group-matrix';
import { parseTournamentPhases } from '@/domain/tournament/phases';
import { isBoardNumberAssignedToGroup } from '@/domain/tournament/board-allocation';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';

interface PrintGroupsClientProps {
  tournament: TournamentRow;
  matches: MatchRow[];
  players: PlayerRow[];
  boards?: BoardRow[];
}

export function PrintGroupsClient({
  tournament,
  matches,
  players,
  boards = [],
}: PrintGroupsClientProps) {
  const t = useTranslations('Tournament');

  const phases = useMemo(
    () => parseTournamentPhases(tournament.phases),
    [tournament.phases]
  );
  const groupPhase = phases.find((p) => p.format === 'round_robin' || p.format === 'groups');
  const groupCount = groupPhase?.groupCount || 1;

  const playerMap = useMemo(
    () => new Map(players.map((p) => [p.id, p])),
    [players]
  );

  const groupStandingsList = useMemo(() => {
    if (matches.length === 0 && players.length > 0) {
      return projectGroupStandingsPreStart(players, groupCount);
    }
    return getGroupStandings(matches, players, groupCount);
  }, [matches, players, groupCount]);

  const groupAssignedBoards = useMemo(() => {
    const map = new Map<number, number[]>();
    for (let g = 1; g <= groupCount; g++) {
      const list = boards
        .filter((b) =>
          isBoardNumberAssignedToGroup(b.board_number, g, groupCount, {
            allBoardNumbers: boards.map((x) => x.board_number),
            totalBoardsCount: boards.length,
            customGroupAssignments: (tournament.board_group_assignments ?? {}) as Record<number, number>,
          })
        )
        .map((b) => b.board_number)
        .sort((a, b) => a - b);
      map.set(g, list);
    }
    return map;
  }, [boards, groupCount, tournament.board_group_assignments]);

  const groupMatchesMap = useMemo(() => {
    const map = new Map<number, MatchRow[]>();
    for (const m of matches) {
      if (m.group_number) {
        const list = map.get(m.group_number) || [];
        list.push(m);
        map.set(m.group_number, list);
      }
    }
    return map;
  }, [matches]);

  return (
    <div className="min-h-screen bg-neutral-100 dark:bg-neutral-900 text-foreground antialiased print:bg-white print:text-black print:min-h-0 print:h-auto">
      {/* 1. Print Toolbar (Restricted Width) */}
      <div className="no-print">
        <AppHeader
          context={tournament.name}
          backHref={`/dashboard/tournaments/${tournament.id}`}
          backLabel={t('backToTournament')}
          showPlayerNav={false}
          isAuthenticated={true}
        />
      </div>

      {/* 2. Standalone Boxed Description & CTA (Body Content, Hidden in Print) */}
      <div className="no-print max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-2">
        <div className="rounded-2xl border border-border/60 bg-card p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-base font-bold tracking-tight text-foreground flex items-center gap-2">
              <Layers className="size-4 text-primary shrink-0" />
              <span>{t('groupsOptions.title')}</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              {t('groupsOptions.description')}
            </p>
          </div>

          <Button
            variant="default"
            size="sm"
            className="h-9 rounded-xl text-xs gap-2 px-4 shadow-xs self-start sm:self-auto font-semibold shrink-0"
            onClick={() => window.print()}
          >
            <Download className="size-4" />
            <span>{t('groupsOptions.printBtn')}</span>
          </Button>
        </div>
      </div>

      {/* 3. Printable Content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 print:p-0 print:m-0 print:max-w-none">
        <div className="no-print flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-4 border-b border-border/40 pb-2">
          <span>{t('groupsOptions.previewHeading')}</span>
          <span>{t('groupsOptions.groupsCount', { count: groupCount })}</span>
        </div>

        <div className="bg-white text-black p-4 print:p-0 border-0 print:border-0 print:border-none shadow-sm print:shadow-none">
          {/* Header */}
          <div className="flex items-center justify-between border-b-2 border-black pb-2 mb-6">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-neutral-500 print:text-black block">
                {t('groupsOptions.documentSubtitle')}
              </span>
              <h1 className="text-lg font-black uppercase tracking-tight">{tournament.name}</h1>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold text-right">
              <div>
                <span className="text-[10px] text-neutral-500 print:text-black block">{t('groupsOptions.groupsLabel')}</span>
                {groupCount}
              </div>
              <div>
                <span className="text-[10px] text-neutral-500 print:text-black block">{t('groupsOptions.dateLabel')}</span>
                {tournament.created_at ? new Date(tournament.created_at).toLocaleDateString() : '—'}
              </div>
            </div>
          </div>

          {/* Groups List */}
          <div className="flex flex-col gap-4 print:gap-3">
            {groupStandingsList.map((standings, idx) => {
              const groupNum = idx + 1;
              const isLast = idx === groupStandingsList.length - 1;
              const letter = formatGroupLetter(groupNum);
              const gMatches = groupMatchesMap.get(groupNum) || [];
              const matrix = buildGroupMatrix(standings, gMatches, groupPhase?.qualifiersPerGroup || 2);

              const assignedBoardNums = groupAssignedBoards.get(groupNum) || [];
              const assignedBoardText =
                assignedBoardNums.length === 1
                  ? t('groupsOptions.boardLabel', { number: assignedBoardNums[0] })
                  : assignedBoardNums.length > 1
                  ? t('groupsOptions.boardsLabel', { numbers: assignedBoardNums.join(', ') })
                  : null;

              const playerNumMap = new Map(matrix.players.map((p, pIdx) => [p.id, pIdx + 1]));

              interface GroupMatchPlayItem {
                key: string;
                order: number;
                p1Num: number;
                p2Num: number;
                p1Name: string;
                p2Name: string;
                p1Id: string;
                p2Id: string;
                p1Score: number | '';
                p2Score: number | '';
              }

              const orderedMatchesList: GroupMatchPlayItem[] = [];

              if (gMatches.length > 0) {
                const sortedGMatches = [...gMatches].sort((a, b) => {
                  if (a.round !== b.round) return a.round - b.round;
                  return (a.match_order ?? 0) - (b.match_order ?? 0);
                });
                sortedGMatches.forEach((gm, mIdx) => {
                  const p1Idx = matrix.players.findIndex((p) => p.id === gm.player1_id);
                  const p2Idx = matrix.players.findIndex((p) => p.id === gm.player2_id);
                  const p1Num = p1Idx >= 0 ? p1Idx + 1 : mIdx * 2 + 1;
                  const p2Num = p2Idx >= 0 ? p2Idx + 1 : mIdx * 2 + 2;
                  const p1Name = gm.player1_id ? playerMap.get(gm.player1_id)?.nickname || t('groupsOptions.tbd') : t('groupsOptions.tbd');
                  const p2Name = gm.player2_id ? playerMap.get(gm.player2_id)?.nickname || t('groupsOptions.tbd') : t('groupsOptions.tbd');
                  const hasScores =
                    gm.status === 'completed' ||
                    gm.status === 'walkover' ||
                    (gm.player1_legs_won ?? 0) + (gm.player2_legs_won ?? 0) > 0;
                  const p1Score = hasScores ? (gm.player1_legs_won ?? 0) : '';
                  const p2Score = hasScores ? (gm.player2_legs_won ?? 0) : '';

                  orderedMatchesList.push({
                    key: gm.id,
                    order: mIdx + 1,
                    p1Num,
                    p2Num,
                    p1Name,
                    p2Name,
                    p1Id: gm.player1_id || '',
                    p2Id: gm.player2_id || '',
                    p1Score,
                    p2Score,
                  });
                });
              } else {
                // Generate deterministic round-robin order when matches are not yet in database
                const rotation: Array<PlayerRow | null> = [...matrix.players];
                if (rotation.length % 2 === 1) rotation.push(null);
                const rounds = rotation.length - 1;
                const matchesPerRound = rotation.length / 2;
                let counter = 1;

                for (let round = 0; round < rounds; round++) {
                  for (let pairing = 0; pairing < matchesPerRound; pairing++) {
                    const pl1 = rotation[pairing];
                    const pl2 = rotation[rotation.length - 1 - pairing];
                    if (pl1 && pl2) {
                      const swapHome = (round + pairing) % 2 === 1;
                      const home = swapHome ? pl2 : pl1;
                      const away = swapHome ? pl1 : pl2;
                      const p1Num = playerNumMap.get(home.id) ?? 1;
                      const p2Num = playerNumMap.get(away.id) ?? 2;
                      orderedMatchesList.push({
                        key: `synthetic-${round}-${pairing}`,
                        order: counter++,
                        p1Num,
                        p2Num,
                        p1Name: home.nickname,
                        p2Name: away.nickname,
                        p1Id: home.id,
                        p2Id: away.id,
                        p1Score: '',
                        p2Score: '',
                      });
                    }
                  }
                  const fixed = rotation[0];
                  const remainder = rotation.slice(1);
                  remainder.unshift(remainder.pop()!);
                  rotation.splice(0, rotation.length, fixed, ...remainder);
                }
              }

              const matchOrderLookup = new Map<string, number>();
              for (const item of orderedMatchesList) {
                if (item.p1Id && item.p2Id) {
                  matchOrderLookup.set(`${item.p1Id}:${item.p2Id}`, item.order);
                  matchOrderLookup.set(`${item.p2Id}:${item.p1Id}`, item.order);
                }
              }

              const totalMatchesPerPlayer = matrix.players.length > 1 ? matrix.players.length - 1 : 1;
              const isGroupFinished =
                matrix.players.length > 1 &&
                matrix.players.every((p) => {
                  const s = standings.find((st) => st.player.id === p.id);
                  const fCount = gMatches.filter(
                    (m) =>
                      (m.player1_id === p.id || m.player2_id === p.id) &&
                      (m.status === 'completed' || m.status === 'walkover')
                  ).length;
                  return Math.max(s?.played ?? 0, fCount) >= totalMatchesPerPlayer;
                });

              return (
                <React.Fragment key={groupNum}>
                  <div className="border-2 border-black p-3 bg-white print-avoid-break rounded-xs">
                  <div className="flex items-center justify-between border-b-2 border-black pb-1 mb-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-black uppercase tracking-tight">
                        {t('groupsOptions.groupTitle', { letter })}
                      </h2>
                      {assignedBoardText && (
                        <span className="text-xs font-bold text-neutral-700 print:text-black">
                          • {assignedBoardText}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-semibold text-neutral-600 print:text-black">
                      {t('groupsOptions.advancing', { count: groupPhase?.qualifiersPerGroup || 2 })}
                    </span>
                  </div>

                  {/* Matrix Table */}
                  <table className="w-full border-collapse border border-black text-center text-xs mb-3">
                    <thead>
                      <tr className="bg-neutral-100 print:bg-neutral-200 font-bold border-b border-black text-[11px]">
                        <th className="border border-black py-1 px-2 text-left w-36">{t('groupsOptions.playerHeader')}</th>
                        {matrix.players.map((p, pIdx) => (
                          <th key={p.id} className="border border-black py-1 px-1 w-10">
                            {pIdx + 1}
                          </th>
                        ))}
                        <th className="border border-black py-1 px-1 w-9">W</th>
                        <th className="border border-black py-1 px-1 w-12">{t('groupsOptions.legsHeader')}</th>
                        <th className="border border-black py-1 px-1 w-10 bg-neutral-200 print:bg-neutral-300">
                          {t('groupsOptions.positionHeader')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {matrix.players.map((rowPlayer, rIdx) => {
                        const standing = standings.find((s) => s.player.id === rowPlayer.id);
                        const rowModel = matrix.rows.find((r) => r.player.id === rowPlayer.id);
                        const positionIndex = standings.findIndex((s) => s.player.id === rowPlayer.id);

                        const finishedMatchesCount = gMatches.filter(
                          (m) =>
                            (m.player1_id === rowPlayer.id || m.player2_id === rowPlayer.id) &&
                            (m.status === 'completed' || m.status === 'walkover')
                        ).length;
                        const isPlayerFinished =
                          totalMatchesPerPlayer > 0 &&
                          Math.max(standing?.played ?? 0, finishedMatchesCount) >= totalMatchesPerPlayer;

                        return (
                          <tr key={rowPlayer.id} className="border-b border-black h-8">
                            <td className="border border-black py-1 px-2 text-left font-bold text-xs truncate">
                              <span className="font-mono text-neutral-500 mr-1.5">{rIdx + 1}.</span>
                              <span>{rowPlayer.nickname}</span>
                              {rowModel?.threeDartAvg != null && rowModel.threeDartAvg > 0 && (
                                <span className="font-mono font-normal text-neutral-500 print:text-neutral-600 text-[10px] ml-1.5">
                                  ({rowModel.threeDartAvg.toFixed(1)})
                                </span>
                              )}
                            </td>
                            {matrix.players.map((colPlayer, cIdx) => {
                              if (rIdx === cIdx) {
                                return (
                                  <td key={colPlayer.id} className="border border-black bg-neutral-300 print:bg-neutral-400"></td>
                                );
                              }
                              const cellMatch = gMatches.find(
                                (m) =>
                                  (m.player1_id === rowPlayer.id && m.player2_id === colPlayer.id) ||
                                  (m.player1_id === colPlayer.id && m.player2_id === rowPlayer.id)
                              );
                              let cellScore = '';
                              let cellAvg: number | null = null;
                              if (
                                cellMatch &&
                                (cellMatch.status === 'completed' ||
                                  cellMatch.status === 'walkover' ||
                                  cellMatch.status === 'in_progress' ||
                                  cellMatch.status === 'calling')
                              ) {
                                const isP1 = cellMatch.player1_id === rowPlayer.id;
                                const p1Legs = cellMatch.player1_legs_won ?? 0;
                                const p2Legs = cellMatch.player2_legs_won ?? 0;
                                if ((cellMatch.player1_legs_won ?? 0) + (cellMatch.player2_legs_won ?? 0) > 0 || cellMatch.status === 'completed') {
                                  cellScore = isP1 ? `${p1Legs}:${p2Legs}` : `${p2Legs}:${p1Legs}`;
                                }
                                const rawAvg = isP1 ? cellMatch.player1_average : cellMatch.player2_average;
                                if (rawAvg != null && !isNaN(Number(rawAvg)) && Number(rawAvg) > 0) {
                                  cellAvg = Number(Number(rawAvg).toFixed(1));
                                }
                              }

                              const matchOrder = matchOrderLookup.get(`${rowPlayer.id}:${colPlayer.id}`);

                              return (
                                <td
                                  key={colPlayer.id}
                                  className="relative border border-black font-mono text-[11px] p-0 text-center h-8"
                                >
                                  {matchOrder && (
                                    <span className="absolute top-0.5 left-1 text-[8px] font-sans font-semibold text-neutral-400 print:text-neutral-500 leading-none select-none">
                                      #{matchOrder}
                                    </span>
                                  )}
                                  {cellScore ? (
                                    <div className="py-0.5 flex flex-col items-center justify-center min-h-7">
                                      <div className="font-bold leading-tight">{cellScore}</div>
                                      {cellAvg != null && (
                                        <div className="text-[9px] font-normal text-neutral-500 print:text-neutral-600 leading-none">
                                          ({cellAvg.toFixed(1)})
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="relative w-full h-full min-h-7 flex items-center justify-center">
                                      <span className="text-neutral-400 print:text-neutral-500 font-bold text-xs select-none">
                                        :
                                      </span>
                                    </div>
                                  )}
                                </td>
                              );
                            })}
                            <td className="border border-black font-mono">
                              {isPlayerFinished && standing?.wins ? standing.wins : ''}
                            </td>
                            <td className="border border-black font-mono">
                              {isPlayerFinished ? `${standing?.legsFor ?? 0}:${standing?.legsAgainst ?? 0}` : ':'}
                            </td>
                            <td className="border border-black font-mono font-bold bg-neutral-100 print:bg-neutral-200">
                              {isGroupFinished && positionIndex >= 0 ? positionIndex + 1 : ''}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {/* Scheduled Group Fixtures with Score Boxes */}
                  <div>
                    <div className="text-[10px] uppercase font-bold tracking-wider text-neutral-600 print:text-black mb-1.5">
                      {t('groupsOptions.orderOfMatches')}:
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 text-xs">
                      {orderedMatchesList.map((item) => (
                        <div
                          key={item.key}
                          className="flex items-center justify-between border border-neutral-300 print:border-black p-1 text-[11px] rounded-xs bg-white"
                        >
                          <div className="flex items-center gap-1.5 min-w-0 truncate">
                            <span className="font-mono font-bold text-neutral-500 print:text-black shrink-0 text-[10px]">
                              {item.order}.
                            </span>
                            <span className="font-mono font-black text-black shrink-0 px-1 py-0.5 bg-neutral-100 print:bg-neutral-200 border border-neutral-300 print:border-black rounded-xs text-[10px]">
                              {item.p1Num} - {item.p2Num}
                            </span>
                            <span className="truncate text-neutral-700 print:text-black text-[10px]">
                              ({item.p1Name} vs {item.p2Name})
                            </span>
                          </div>
                          <div className="flex items-center gap-1 font-mono font-bold ml-2 shrink-0">
                            <span className="border border-black w-5 h-5 flex items-center justify-center text-[10px] bg-white">
                              {typeof item.p1Score === 'number' ? item.p1Score : ''}
                            </span>
                            <span>:</span>
                            <span className="border border-black w-5 h-5 flex items-center justify-center text-[10px] bg-white">
                              {typeof item.p2Score === 'number' ? item.p2Score : ''}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                {!isLast && (
                    <div className="py-2 print:py-1.5 flex items-center print-avoid-break" aria-hidden="true">
                      <div className="w-full border-t border-dashed border-neutral-300 dark:border-neutral-700 print:border-neutral-400" />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

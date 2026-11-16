'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { Download, Layers } from '@/components/icons';
import { AppHeader } from '@/components/AppHeader';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Counter } from '@/components/ui/counter';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { PrintableMatchScorecard, type ScorecardMatchData } from './PrintableMatchScorecard';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import { isBoardNumberAssignedToGroup } from '@/domain/tournament/board-allocation';

interface PrintScoresheetClientProps {
  tournament: TournamentRow;
  matches: MatchRow[];
  players: PlayerRow[];
  boards?: BoardRow[];
}

export function PrintScoresheetClient({
  tournament,
  matches,
  players,
  boards = [],
}: PrintScoresheetClientProps) {
  const t = useTranslations('Tournament');

  const [mode, setMode] = useState<'all' | 'single' | 'blank'>('all');
  const [selectedMatchId, setSelectedMatchId] = useState<string>(matches[0]?.id || '');
  const [blankCopies, setBlankCopies] = useState<number>(2);
  const [compact, setCompact] = useState<boolean>(false);

  // Map player ID to player row
  const playerMap = new Map<string, PlayerRow>();
  for (const p of players) {
    playerMap.set(p.id, p);
  }

  // Map board ID to board row
  const boardMap = new Map<string, BoardRow>();
  for (const b of boards) {
    boardMap.set(b.id, b);
  }

  const groupBoardContext = {
    allBoardNumbers:
      tournament.assigned_boards && tournament.assigned_boards.length > 0
        ? tournament.assigned_boards
        : undefined,
    totalBoardsCount: tournament.boards_count,
    customGroupAssignments:
      (tournament.board_group_assignments as Record<number, number> | null) ?? undefined,
  };

  const distinctGroups = new Set<number>();
  for (const m of matches) {
    if (m.group_number != null) distinctGroups.add(m.group_number);
  }
  const totalGroups = distinctGroups.size || 1;

  const resolveBoardNumber = (match: MatchRow): number | string | undefined => {
    if (match.board_id) {
      const b = boardMap.get(match.board_id);
      if (b) return b.board_number;
      if (/^\d+$/.test(match.board_id)) return Number(match.board_id);
    }
    // If not directly assigned to match, but match is in a group:
    if (match.group_number && boards.length > 0) {
      const assigned = boards.filter((b) =>
        isBoardNumberAssignedToGroup(
          b.board_number,
          match.group_number!,
          totalGroups,
          groupBoardContext
        )
      );
      if (assigned.length === 1) {
        return assigned[0].board_number;
      }
      if (assigned.length > 1) {
        return assigned.map((b) => b.board_number).join(', ');
      }
    }
    return undefined;
  };

  const buildMatchData = (match: MatchRow): ScorecardMatchData => {
    const p1 = match.player1_id ? playerMap.get(match.player1_id) : undefined;
    const p2 = match.player2_id ? playerMap.get(match.player2_id) : undefined;

    return {
      tournamentName: tournament.name,
      tournamentDate: tournament.created_at ? new Date(tournament.created_at).toLocaleDateString() : undefined,
      boardNumber: resolveBoardNumber(match),
      matchNumber: match.match_order || undefined,
      roundName: match.round ? t('round', { round: match.round }) : undefined,
      formatDescription: t('scoresheetOptions.x01FormatDesc', { legs: match.legs_to_win ? match.legs_to_win * 2 - 1 : 5 }),
      player1Name: p1?.nickname || undefined,
      player1Seed: p1?.seed_number,
      player2Name: p2?.nickname || undefined,
      player2Seed: p2?.seed_number,
      legsToWin: match.legs_to_win || undefined,
    };
  };

  const pendingOrActiveMatches = matches.filter(
    (m) => m.status !== 'completed' && m.status !== 'walkover' && m.status !== 'cancelled'
  );
  const displayMatches = mode === 'all'
    ? (pendingOrActiveMatches.length > 0 ? pendingOrActiveMatches : matches)
    : matches.filter((m) => m.id === selectedMatchId);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-neutral-100 dark:bg-neutral-900 text-foreground antialiased print:bg-white print:text-black print:min-h-0 print:h-auto">
      {/* 1. Interactive Control Toolbar (Hidden in Print, restricted width) */}
      <div className="no-print">
        <AppHeader
          context={tournament.name}
          backHref={`/dashboard/tournaments/${tournament.id}`}
          backLabel={t('backToTournament')}
          showPlayerNav={false}
          isAuthenticated={true}
        />
      </div>

      {/* 2. Standalone Boxed Options Picker (Body Content, Hidden in Print) */}
      <div className="no-print max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-2">
        <div className="rounded-2xl border border-border/60 bg-card p-6 sm:p-7 shadow-xs flex flex-col gap-6">
          {/* Box Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/40 pb-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-base font-bold tracking-tight text-foreground flex items-center gap-2">
                <Layers className="size-4 text-primary shrink-0" />
                <span>{t('scoresheetOptions.title')}</span>
              </h2>
              <p className="text-xs text-muted-foreground">
                {t('scoresheetOptions.description')}
              </p>
            </div>

            <Button
              variant="default"
              size="sm"
              className="h-9 rounded-xl text-xs gap-2 px-4 shadow-xs self-start sm:self-auto font-semibold shrink-0"
              onClick={handlePrint}
            >
              <Download className="size-4" />
              <span>{t('scoresheetOptions.printBtn')}</span>
            </Button>
          </div>

          {/* Consistent 3-Slot Grid (Options stay in place!) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 items-start">
            {/* Slot 1: Mode Switcher */}
            <div className="flex flex-col gap-2 min-w-0">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {t('scoresheetOptions.modeLabel')}
              </label>
              <Tabs value={mode} onValueChange={(val) => setMode(val as 'all' | 'single' | 'blank')}>
                <TabsList variant="default" className="grid grid-cols-3 w-full gap-2 bg-transparent border-0 p-0 h-9">
                  <TabsTrigger value="all" className="h-9 px-2 text-xs font-semibold rounded-xl whitespace-nowrap">
                    {t('scoresheetOptions.tabAll', {
                      count: pendingOrActiveMatches.length > 0 ? pendingOrActiveMatches.length : matches.length,
                    })}
                  </TabsTrigger>
                  <TabsTrigger value="single" className="h-9 px-2 text-xs font-semibold rounded-xl whitespace-nowrap">
                    {t('scoresheetOptions.tabSingle')}
                  </TabsTrigger>
                  <TabsTrigger value="blank" className="h-9 px-2 text-xs font-semibold rounded-xl whitespace-nowrap">
                    {t('scoresheetOptions.tabBlank')}
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {/* Slot 2: Dedicated Match / Copies Selection (Never shifts position!) */}
            <div className="flex flex-col gap-2 min-w-0">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {mode === 'single'
                  ? t('scoresheetOptions.selectMatchLabel')
                  : mode === 'blank'
                  ? t('scoresheetOptions.copiesLabel')
                  : t('scoresheetOptions.scopeLabel')}
              </label>

              {mode === 'all' && (
                <div className="h-9 px-3 rounded-xl border border-border/50 bg-muted/15 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="truncate">{t('scoresheetOptions.allMatchesInfo')}</span>
                  <span className="font-mono font-bold text-foreground bg-muted/40 px-2 py-0.5 rounded-md text-[11px] shrink-0 ml-2">
                    {displayMatches.length}
                  </span>
                </div>
              )}

              {mode === 'single' && (
                <Select
                  value={selectedMatchId}
                  onChange={(e) => setSelectedMatchId(e.target.value)}
                  className="h-9 rounded-xl text-xs w-full"
                >
                  {matches.map((m) => {
                    const p1 = m.player1_id ? playerMap.get(m.player1_id)?.nickname : t('scoresheetOptions.tbd');
                    const p2 = m.player2_id ? playerMap.get(m.player2_id)?.nickname : t('scoresheetOptions.tbd');
                    return (
                      <option key={m.id} value={m.id}>
                        M{m.match_order || '?'}: {p1} vs {p2}
                      </option>
                    );
                  })}
                </Select>
              )}

              {mode === 'blank' && (
                <Counter
                  value={blankCopies}
                  onChange={setBlankCopies}
                  min={1}
                  max={32}
                  size="default"
                  className="w-full h-9 rounded-xl"
                  ariaLabel={t('scoresheetOptions.copiesLabel')}
                />
              )}
            </div>

            {/* Slot 3: Dedicated Format / Density Selection (SegmentedControl, Never shifts position!) */}
            <div className="flex flex-col gap-2 min-w-0">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {t('scoresheetOptions.formatLabel')}
              </label>
              <SegmentedControl
                value={compact ? 'compact' : 'detailed'}
                onChange={(val) => setCompact(val === 'compact')}
                size="default"
                className="w-full h-9"
                itemClassName="h-9 py-0 text-xs font-semibold whitespace-nowrap"
                options={[
                  { value: 'detailed', label: t('scoresheetOptions.format15') },
                  { value: 'compact', label: t('scoresheetOptions.format12') },
                ]}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3. Printable Content Area / Preview */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 print:p-0 print:m-0 print:max-w-none">
        <div className="no-print flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-4 border-b border-border/40 pb-2">
          <span>{t('scoresheetOptions.previewHeading')}</span>
          <span>
            {mode === 'blank'
              ? t('scoresheetOptions.sheetsCount', { count: blankCopies })
              : t('scoresheetOptions.sheetsCount', { count: displayMatches.length })}
          </span>
        </div>

        {mode === 'blank' ? (
          Array.from({ length: blankCopies }).map((_, idx) => {
            const isLast = idx === blankCopies - 1;
            return (
              <div
                key={idx}
                className={cn(
                  "mb-8 print:mb-0 shadow-sm print:shadow-none",
                  !isLast && "print-page-break"
                )}
              >
                <PrintableMatchScorecard
                  compact={compact}
                  data={{
                    tournamentName: tournament.name,
                    tournamentDate: tournament.created_at ? new Date(tournament.created_at).toLocaleDateString() : undefined,
                    formatDescription: t('scoresheetOptions.defaultFormat'),
                  }}
                />
              </div>
            );
          })
        ) : (
          displayMatches.map((m, idx) => {
            const isLast = idx === displayMatches.length - 1;
            return (
              <div
                key={m.id}
                className={cn(
                  "mb-8 print:mb-0 shadow-sm print:shadow-none",
                  !isLast && "print-page-break"
                )}
              >
                <PrintableMatchScorecard
                  compact={compact}
                  data={buildMatchData(m)}
                />
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

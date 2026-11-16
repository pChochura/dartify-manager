'use client';

import React, { useMemo, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Download, GitMerge, Trophy } from '@/components/icons';
import { AppHeader } from '@/components/AppHeader';
import { Button } from '@/components/ui/button';
import { BracketConnectorSvg, useBracketConnectorLines } from '@/components/bracket/BracketConnectorSvg';
import { buildBracketView, type BracketColumn, type RoundTitle } from '@/domain/tournament/bracket-view';
import { parseTournamentPhases } from '@/domain/tournament/phases';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import type { Translator } from '@/features/tournament-bracket/model';

interface PrintBracketClientProps {
  tournament: TournamentRow;
  matches: MatchRow[];
  players: PlayerRow[];
  boards: BoardRow[];
}

interface PrintableBracketStripProps {
  columns: BracketColumn[];
  markerPrefix?: string;
  champion?: PlayerRow | null;
  renderMatchCard: (match: MatchRow) => React.ReactNode;
  roundTitleText: (title: RoundTitle | string) => string;
}

function PrintableBracketStrip({
  columns,
  markerPrefix = 'print-bracket',
  champion,
  renderMatchCard,
  roundTitleText,
}: PrintableBracketStripProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const { lines } = useBracketConnectorLines({
    containerRef,
    columns,
    championId: champion?.id,
    hasChampionPodium: false,
    isVisible: true,
  });

  return (
    <div className="w-full overflow-x-auto pb-6 pt-2 print:overflow-visible print:pb-0 print:pt-0">
      <div
        ref={containerRef}
        className="relative flex items-stretch gap-8 sm:gap-11 min-w-max select-none print:overflow-visible print:min-w-0"
      >
        <BracketConnectorSvg lines={lines} markerPrefix={markerPrefix} />

        {columns.map((col, idx) => (
          <div key={idx} className="relative z-10 flex flex-col w-48 sm:w-52 shrink-0">
            <div className="text-center font-bold text-xs uppercase border-b-2 border-black pb-1 mb-3">
              {col.title ? roundTitleText(col.title) : roundTitleText({ kind: 'round', round: idx + 1 })}
            </div>
            <div className="flex flex-col justify-around flex-1 py-1">
              {col.matches.map((match) => (
                <div key={match.id} data-bracket-match={match.id} className="w-full relative z-10 my-1.5">
                  {renderMatchCard(match)}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PrintBracketClient({
  tournament,
  matches,
  players,
  boards,
}: PrintBracketClientProps) {
  const t = useTranslations('Tournament');
  const tBracket = useTranslations('Tournament.bracket') as unknown as Translator;

  const phases = useMemo(
    () => parseTournamentPhases(tournament.phases),
    [tournament.phases]
  );

  const playerMap = useMemo(
    () => new Map(players.map((p) => [p.id, p])),
    [players]
  );
  const boardMap = useMemo(
    () => new Map(boards.map((b) => [b.id, b])),
    [boards]
  );

  const { activePhaseIndex, columns, doubleElimination, championId, thirdPlaceMatch } = useMemo(
    () => buildBracketView(matches, players, phases, { maxPlayers: tournament.max_players, tournamentId: tournament.id }),
    [matches, players, phases, tournament.max_players, tournament.id]
  );

  const doubleElimPhase = doubleElimination?.find((de) => de.phaseIndex === activePhaseIndex);
  const isDoubleElim = Boolean(doubleElimPhase);
  const champion = championId ? playerMap.get(championId) : null;

  const roundTitleText = (title: RoundTitle | string) => {
    if (!title) return '';
    if (typeof title === 'string') return title;
    if (title.kind === 'round') return tBracket('round', { round: title.round });
    return tBracket(title.kind);
  };

  const renderMatchCard = (match: MatchRow) => {
    const p1 = match.player1_id ? playerMap.get(match.player1_id) : null;
    const p2 = match.player2_id ? playerMap.get(match.player2_id) : null;
    const board = match.board_id ? boardMap.get(match.board_id) : null;

    const p1Score = match.status === 'completed' || match.status === 'walkover' ? match.player1_legs_won : '';
    const p2Score = match.status === 'completed' || match.status === 'walkover' ? match.player2_legs_won : '';

    return (
      <div className="border-2 border-black bg-white p-1.5 text-xs font-sans print-avoid-break rounded-xs min-w-44 shadow-2xs">
        <div className="flex items-center justify-between text-[9px] font-bold text-neutral-600 print:text-black border-b border-neutral-300 pb-0.5 mb-1">
          <span>{match.match_order ? `M${match.match_order}` : ''}</span>
          {board && <span>{t('bracketOptions.boardLabel', { number: board.board_number })}</span>}
        </div>

        {/* Player 1 Row */}
        <div
          className={`flex items-center justify-between py-0.5 px-1 border-b border-neutral-200 min-h-6 ${
            match.winner_id && match.winner_id === match.player1_id ? 'font-bold bg-neutral-100 print:bg-neutral-200' : ''
          }`}
        >
          <div className="truncate flex items-center gap-1 min-w-0 pr-1">
            {p1?.seed_number && (
              <span className="text-[10px] text-neutral-500 print:text-black shrink-0">#{p1.seed_number}</span>
            )}
            <span className="truncate">{p1?.nickname || '\u00A0'}</span>
          </div>
          <span className="font-mono font-bold border border-black w-5 h-5 flex items-center justify-center text-[11px] shrink-0 bg-white">
            {typeof p1Score === 'number' ? p1Score : ''}
          </span>
        </div>

        {/* Player 2 Row */}
        <div
          className={`flex items-center justify-between py-0.5 px-1 min-h-6 ${
            match.winner_id && match.winner_id === match.player2_id ? 'font-bold bg-neutral-100 print:bg-neutral-200' : ''
          }`}
        >
          <div className="truncate flex items-center gap-1 min-w-0 pr-1">
            {p2?.seed_number && (
              <span className="text-[10px] text-neutral-500 print:text-black shrink-0">#{p2.seed_number}</span>
            )}
            <span className="truncate">{p2?.nickname || '\u00A0'}</span>
          </div>
          <span className="font-mono font-bold border border-black w-5 h-5 flex items-center justify-center text-[11px] shrink-0 bg-white">
            {typeof p2Score === 'number' ? p2Score : ''}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-neutral-100 dark:bg-neutral-900 text-foreground antialiased print:bg-white print:text-black print:min-h-0 print:h-auto print:p-0 print:m-0">
      {/* Set landscape orientation on the whole print document to eliminate named-page exit breaks */}
      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 6mm;
          }
          html, body {
            display: block !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
          }
          .print-landscape {
            page: auto !important;
            break-after: avoid !important;
            page-break-after: avoid !important;
          }
        }
      `}</style>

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
              <GitMerge className="size-4 text-primary shrink-0" />
              <span>{t('bracketOptions.title')}</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              {t('bracketOptions.description')}
            </p>
          </div>

          <Button
            variant="default"
            size="sm"
            className="h-9 rounded-xl text-xs gap-2 px-4 shadow-xs self-start sm:self-auto font-semibold shrink-0"
            onClick={() => {
              window.dispatchEvent(new Event('beforeprint'));
              window.print();
            }}
          >
            <Download className="size-4" />
            <span>{t('bracketOptions.printBtn')}</span>
          </Button>
        </div>
      </div>

      {/* 3. Printable Bracket Surface (Landscape) */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 print:p-0 print:m-0 print:max-w-none print:w-full print-landscape">
        <div className="no-print flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-4 border-b border-border/40 pb-2">
          <span>{t('bracketOptions.previewHeading')}</span>
          <span>{isDoubleElim ? t('bracketOptions.formatDouble') : t('bracketOptions.formatSingle')}</span>
        </div>

        <div className="w-full max-w-[297mm] print:max-w-none print:w-full mx-auto bg-white text-black p-4 print:p-0 border-0 print:border-0 print:border-none shadow-sm print:shadow-none">
          {/* Header */}
          <div className="flex items-center justify-between border-b-2 border-black pb-2 mb-4">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-neutral-500 print:text-black block">
                {t('bracketOptions.documentSubtitle')}
              </span>
              <h1 className="text-lg font-black uppercase tracking-tight">{tournament.name}</h1>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold text-right">
              <div>
                <span className="text-[10px] text-neutral-500 print:text-black block">{t('bracketOptions.dateLabel')}</span>
                {tournament.created_at ? new Date(tournament.created_at).toLocaleDateString() : '—'}
              </div>
              <div>
                <span className="text-[10px] text-neutral-500 print:text-black block">{t('bracketOptions.playersLabel')}</span>
                {players.length}
              </div>
              {champion && (
                <div className="border border-black px-2 py-1 rounded-xs bg-neutral-100 print:bg-neutral-200 flex flex-col items-end">
                  <span className="text-[10px] text-neutral-500 print:text-black block">{t('bracketOptions.winnerLabel')}</span>
                  <span className="inline-flex items-center gap-1">
                    <Trophy className="size-3 text-primary shrink-0" />
                    <span>{champion.nickname}</span>
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Bracket columns */}
          {isDoubleElim && doubleElimPhase ? (
            <div className="flex flex-col gap-8">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider mb-2 border-b border-black pb-1">{t('bracketOptions.winnersBracket')}</h2>
                <PrintableBracketStrip
                  columns={doubleElimPhase.winnersColumns}
                  markerPrefix="wb"
                  champion={champion}
                  renderMatchCard={renderMatchCard}
                  roundTitleText={roundTitleText}
                />
              </div>
              <div className="print-avoid-break">
                <h2 className="text-xs font-bold uppercase tracking-wider mb-2 border-b border-black pb-1">{t('bracketOptions.losersBracket')}</h2>
                <PrintableBracketStrip
                  columns={doubleElimPhase.losersColumns}
                  markerPrefix="lb"
                  renderMatchCard={renderMatchCard}
                  roundTitleText={roundTitleText}
                />
              </div>
              {doubleElimPhase.finalsColumns && doubleElimPhase.finalsColumns.length > 0 && (
                <div className="print-avoid-break">
                  <h2 className="text-xs font-bold uppercase tracking-wider mb-2 border-b border-black pb-1">{t('bracketOptions.grandFinals')}</h2>
                  <PrintableBracketStrip
                    columns={doubleElimPhase.finalsColumns}
                    markerPrefix="fb"
                    champion={champion}
                    renderMatchCard={renderMatchCard}
                    roundTitleText={roundTitleText}
                  />
                </div>
              )}
            </div>
          ) : (
            <PrintableBracketStrip
              columns={columns}
              markerPrefix="main"
              champion={champion}
              renderMatchCard={renderMatchCard}
              roundTitleText={roundTitleText}
            />
          )}

          {thirdPlaceMatch && (
            <div className="print-avoid-break mt-6 pt-4 border-t-2 border-black">
              <h2 className="text-xs font-bold uppercase tracking-wider mb-2 border-b border-black pb-1">
                {tBracket('thirdPlaceMatch')}
              </h2>
              <div className="w-56">
                {renderMatchCard(thirdPlaceMatch)}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useMemo, useRef } from 'react';
import { useTranslations } from 'next-intl';
import type { Database } from '@/types/database';
import { createDefaultTournamentPhases, parseTournamentPhases } from '@/domain/tournament/phases';
import { countRounds, deriveTvBoardView, getRoundTitleKey } from '@/domain/tournament/tv-view';
import { BoardsView } from './BoardsView';
import { BracketView } from './BracketView';
import { CompletedView } from './CompletedView';
import { OpenLobbyView } from './OpenLobbyView';
import { QueueView } from './QueueView';
import { SplitView } from './SplitView';
import { TVFooter } from './TVFooter';
import { TVHeader } from './TVHeader';
import { VictoryToast } from './VictoryToast';
import { getBracketDensity } from './bracketDensity';
import type { TvViewModel, Translator } from './model';
import { useTournamentLiveData } from './useTournamentLiveData';
import { useTvPresentation } from './useTvPresentation';

type TournamentRow = Database['public']['Tables']['tournaments']['Row'];
type PlayerRow = Database['public']['Tables']['players']['Row'];
type BoardRow = Database['public']['Tables']['boards']['Row'];
type MatchRow = Database['public']['Tables']['matches']['Row'];
type AdRow = Database['public']['Tables']['ads']['Row'];

interface TVScoreboardClientProps {
  tournament: TournamentRow;
  initialPlayers: PlayerRow[];
  initialBoards: BoardRow[];
  initialMatches: MatchRow[];
  initialAds: AdRow[];
}

export function TVScoreboardClient({
  tournament: initialTournament,
  initialPlayers,
  initialBoards,
  initialMatches,
  initialAds,
}: TVScoreboardClientProps) {
  const t = useTranslations('TV') as unknown as Translator;
  const tBracket = useTranslations('Tournament.bracket') as unknown as Translator;
  const containerRef = useRef<HTMLDivElement>(null);

  const { tournament, players, boards, matches, ads, isOffline, settledMatch } = useTournamentLiveData({
    tournament: initialTournament,
    players: initialPlayers,
    boards: initialBoards,
    matches: initialMatches,
    ads: initialAds,
  });

  const presentation = useTvPresentation({
    isInProgress: tournament.status === 'in_progress',
    adCount: ads.length,
    fullscreenTarget: containerRef,
  });

  const model = useMemo<TvViewModel>(() => {
    const phases = (() => {
      const stored = parseTournamentPhases(tournament.phases);
      return stored.length ? stored : createDefaultTournamentPhases('single_elimination', tournament.max_players);
    })();
    const view = deriveTvBoardView(matches, boards, phases);
    const playerMap = new Map(players.map((p) => [p.id, p]));
    const density = getBracketDensity(view.maxMatchesInRound);

    const getRoundTitle = (round: number, phaseIndex = view.finalPhaseIndex) => {
      const key = getRoundTitleKey(phases[phaseIndex]?.format, round, countRounds(matches, phaseIndex));
      return key === 'round' ? tBracket('round', { round }) : tBracket(key);
    };

    return {
      t,
      tBracket,
      tournament,
      players,
      boards,
      matches,
      playerMap,
      boardMap: new Map(boards.map((b) => [b.id, b])),
      visibleBracketRounds: view.visibleRounds,
      queuedMatches: view.queuedMatches,
      activeBoardsCount: view.activeBoardsCount,
      finalMatch: view.finalMatch,
      championPlayer: view.finalMatch?.winner_id ? playerMap.get(view.finalMatch.winner_id) : null,
      joinUrl: `${presentation.origin}/join/${tournament.public_slug}`,
      origin: presentation.origin,
      getRoundTitle,
      bracketCardPadding: density.cardPadding,
      bracketNameFontSize: density.nameFontSize,
      bracketScoreFontSize: density.scoreFontSize,
    };
  }, [t, tBracket, tournament, players, boards, matches, presentation.origin]);

  const { viewMode } = presentation;

  return (
    <div
      ref={containerRef}
      className="h-screen max-h-screen overflow-hidden bg-[#07090e] text-slate-100 flex flex-col justify-between select-none font-sans"
    >
      <TVHeader
        t={t}
        tournament={tournament}
        isOffline={isOffline}
        viewMode={viewMode}
        autoRotate={presentation.autoRotate}
        isFullscreen={presentation.isFullscreen}
        currentTime={presentation.currentTime}
        onSelectView={presentation.selectView}
        onToggleAutoRotate={presentation.toggleAutoRotate}
        onToggleFullscreen={presentation.toggleFullscreen}
      />

      {settledMatch && (
        <VictoryToast
          title={settledMatch.winnerNickname ?? t('tournamentFinished')}
          subtitle={t('match', { order: settledMatch.matchOrder })}
        />
      )}

      <main className="flex-1 min-h-0 p-3 sm:p-4 md:p-6 flex flex-col min-w-0 overflow-hidden">
        {tournament.status === 'open' && <OpenLobbyView model={model} />}

        {tournament.status === 'in_progress' && (
          <div className="w-full h-full flex-1 min-h-0 flex flex-col min-w-0 overflow-hidden">
            {viewMode === 'boards' && <BoardsView model={model} />}
            {viewMode === 'bracket' && <BracketView model={model} />}
            {viewMode === 'split' && <SplitView model={model} />}
            {viewMode === 'queue' && <QueueView model={model} />}
          </div>
        )}

        {tournament.status === 'completed' && <CompletedView model={model} />}
      </main>

      <TVFooter t={t} tournament={tournament} ads={ads} currentAdIndex={presentation.currentAdIndex} />
    </div>
  );
}

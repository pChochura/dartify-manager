'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { createDefaultTournamentPhases, parseTournamentPhases, type TournamentPhaseFormat } from '@/domain/tournament/phases';
import { countRounds, deriveTvBoardView, getRoundTitleKey } from '@/domain/tournament/tv-view';
import { computeTournamentPlayerStats } from '@/domain/tournament/tournament-stats';
import { fetchTournamentThrowsClient, subscribeToFeatureFlags } from '@/lib/supabase/realtime';
import { BoardsView } from './BoardsView';
import { BracketView } from './BracketView';
import { CastDialog } from './CastDialog';
import { CompletedView } from './CompletedView';
import { FinalStatsView } from './FinalStatsView';
import { WinnerView } from './WinnerView';
import { PlayerStatsTableView } from './PlayerStatsTableView';
import { GroupsView } from './GroupsView';
import { OpenLobbyView } from './OpenLobbyView';
import { SplitView } from './SplitView';
import { TVFooter } from './TVFooter';
import { TVHeader } from './TVHeader';
import { VictoryToast } from './VictoryToast';
import { getBracketDensity } from './bracketDensity';
import type { TvViewModel, Translator } from './model';
import { useTournamentLiveData } from './useTournamentLiveData';
import { useTvCast } from './useTvCast';
import { useTvPresentation } from './useTvPresentation';
import { isNakkaLiveTournament } from '@/domain/integrations/nakka/live-sync';
import { useNakkaLiveSync } from '@/hooks/useNakkaLiveSync';
import { cn } from '@/lib/utils';
import type { AdRow, BoardRow, MatchRow, PlayerRow, ThrowRow, TournamentRow } from '@/types/rows';

interface TVScoreboardClientProps {
  tournament: TournamentRow;
  initialPlayers: PlayerRow[];
  initialBoards: BoardRow[];
  initialMatches: MatchRow[];
  initialAds: AdRow[];
  venueName?: string | null;
  isChromecastEnabled?: boolean;
}

interface ScoreboardErrorBoundaryProps {
  children: React.ReactNode;
  fallback: React.ReactNode;
}

interface ScoreboardErrorBoundaryState {
  hasError: boolean;
}

class ScoreboardViewErrorBoundary extends React.Component<
  ScoreboardErrorBoundaryProps,
  ScoreboardErrorBoundaryState
> {
  constructor(props: ScoreboardErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ScoreboardErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.warn('[ScoreboardViewErrorBoundary] View rendering error, rendering fallback:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function TVScoreboardClient({
  tournament: initialTournament,
  initialPlayers,
  initialBoards,
  initialMatches,
  initialAds,
  venueName,
  isChromecastEnabled = false,
}: TVScoreboardClientProps) {
  const t = useTranslations('TV') as unknown as Translator;
  const tBracket = useTranslations('Tournament.bracket') as unknown as Translator;
  const containerRef = useRef<HTMLDivElement>(null);

  const [isCastEnabled, setIsCastEnabled] = useState(isChromecastEnabled);

  useEffect(() => {
    setIsCastEnabled(isChromecastEnabled);
  }, [isChromecastEnabled]);

  useEffect(() => {
    return subscribeToFeatureFlags((flag) => {
      if (flag.id === 'chromecast_button') {
        setIsCastEnabled(flag.enabled);
      }
    });
  }, []);

  // Suppress benign browser ResizeObserver loop notification events from bubbling to Next.js error boundary
  React.useEffect(() => {
    const handleGlobalError = (event: ErrorEvent) => {
      const msg = event.message || (event.error && event.error.message) || '';
      if (
        msg.includes('ResizeObserver loop') ||
        msg.includes('ResizeObserver loop completed with undelivered notifications') ||
        msg.includes('ResizeObserver loop limit exceeded')
      ) {
        event.stopImmediatePropagation();
        event.preventDefault();
        return true;
      }
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      const msg = (event.reason && (event.reason.message || String(event.reason))) || '';
      if (
        msg.includes('ResizeObserver loop') ||
        msg.includes('ResizeObserver loop completed with undelivered notifications') ||
        msg.includes('ResizeObserver loop limit exceeded')
      ) {
        event.stopImmediatePropagation();
        event.preventDefault();
      }
    };

    window.addEventListener('error', handleGlobalError, true);
    window.addEventListener('unhandledrejection', handleRejection, true);
    return () => {
      window.removeEventListener('error', handleGlobalError, true);
      window.removeEventListener('unhandledrejection', handleRejection, true);
    };
  }, []);

  const {
    tournament,
    players,
    boards,
    matches,
    ads,
    isOffline,
    settledMatch,
    isChromecastEnabled: liveChromecastEnabled,
    lanConnectedCount,
  } = useTournamentLiveData({
    tournament: initialTournament,
    players: initialPlayers,
    boards: initialBoards,
    matches: initialMatches,
    ads: initialAds,
  });

  const isNakkaLive = isNakkaLiveTournament(tournament, matches);
  useNakkaLiveSync({
    tournamentId: tournament.id,
    isNakkaLive,
  });

  useEffect(() => {
    if (liveChromecastEnabled !== undefined) {
      setIsCastEnabled(liveChromecastEnabled);
    }
  }, [liveChromecastEnabled]);

  const [tournamentThrows, setTournamentThrows] = useState<ThrowRow[]>([]);

  useEffect(() => {
    if (tournament.status !== 'completed' || matches.length === 0) return;
    let cancelled = false;
    const matchIds = matches.map((m) => m.id);
    fetchTournamentThrowsClient(matchIds)
      .then((rows) => {
        if (!cancelled && rows.length > 0) {
          setTournamentThrows(rows);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tournament.status, matches]);

  const phases = useMemo(() => {
    const stored = parseTournamentPhases(tournament.phases);
    return stored.length
      ? stored
      : createDefaultTournamentPhases(
          (tournament.bracket_type as TournamentPhaseFormat) || 'single_elimination',
          tournament.max_players || 16
        );
  }, [tournament.phases, tournament.bracket_type, tournament.max_players]);

  const hasGroups = useMemo(
    () => phases.some((p) => p.format === 'groups' || p.format === 'round_robin') || matches.some((m) => m.group_number != null),
    [phases, matches]
  );

  const hasBracket = useMemo(
    () => phases.some((p) => p.format === 'single_elimination' || p.format === 'double_elimination'),
    [phases]
  );

  const cast = useTvCast(tournament.public_slug || tournament.id);

  const presentation = useTvPresentation({
    isInProgress: tournament.status === 'in_progress',
    isCompleted: tournament.status === 'completed',
    isCasting: cast.isCasting,
    adCount: ads.length,
    fullscreenTarget: containerRef,
    hasGroups,
    hasBracket,
    onTriggerCast: isCastEnabled ? () => cast.setIsDialogOpen(true) : undefined,
  });

  const model = useMemo<TvViewModel>(() => {
    const view = deriveTvBoardView(matches, boards, phases, players, {
      maxPlayers: tournament.max_players,
      tournamentId: tournament.id,
    });
    const playerMap = new Map(players.map((p) => [p.id, p]));
    const density = getBracketDensity(view.maxMatchesInRound);

    const getRoundTitle = (round: number, phaseIndex = view.finalPhaseIndex) => {
      const targetRound = view.rounds.find((r) => r.phaseIndex === phaseIndex && r.round === round);
      if (targetRound?.title) {
        return targetRound.title.kind === 'round'
          ? tBracket('round', { round: targetRound.title.round })
          : tBracket(targetRound.title.kind);
      }
      const totalRounds = Math.max(
        countRounds(matches, phaseIndex),
        ...view.rounds.filter((r) => r.phaseIndex === phaseIndex).map((r) => r.round),
        1
      );
      const key = getRoundTitleKey(phases[phaseIndex]?.format, round, totalRounds);
      return key === 'round' ? tBracket('round', { round }) : tBracket(key);
    };

    const { podium, winnerStats, allPlayerStats } = computeTournamentPlayerStats(
      matches,
      players,
      phases,
      tournamentThrows
    );

    return {
      t,
      tBracket,
      tournament,
      players,
      boards,
      matches,
      playerMap,
      boardMap: new Map(boards.map((b) => [b.id, b])),
      visibleBracketRounds:
        view.visibleRounds.length > 0
          ? view.visibleRounds
          : view.rounds.slice(-Math.min(view.rounds.length, 4)),
      queuedMatches: view.queuedMatches,
      activeBoardsCount: view.activeBoardsCount,
      finalMatch: view.finalMatch,
      thirdPlaceMatch: view.thirdPlaceMatch,
      championPlayer: podium.champion?.player || (view.finalMatch?.winner_id ? playerMap.get(view.finalMatch.winner_id) : null),
      podium,
      winnerStats,
      allPlayerStats,
      tournamentThrows,
      joinUrl: `${presentation.origin}/join/${tournament.public_slug}`,
      origin: presentation.origin,
      getRoundTitle,
      bracketCardPadding: density.cardPadding,
      bracketNameFontSize: density.nameFontSize,
      bracketScoreFontSize: density.scoreFontSize,
      autoScroll: presentation.autoScroll,
      isCastReceiver: presentation.isCastReceiver,
      venueName,
      doubleElimination: view.doubleElimination,
      activePhaseIndex: view.finalPhaseIndex,
    };
  }, [
    t,
    tBracket,
    tournament,
    phases,
    players,
    boards,
    matches,
    tournamentThrows,
    venueName,
    presentation.origin,
    presentation.autoScroll,
    presentation.isCastReceiver,
  ]);

  const { viewMode } = presentation;

  return (
    <div
      ref={containerRef}
      className={cn(
        "fixed inset-0 h-screen h-[100dvh] max-h-screen max-h-[100dvh] w-screen max-w-full overflow-hidden bg-background text-foreground flex flex-col justify-between select-none font-sans transition-[opacity,transform] duration-300 ease-out pl-safe pr-safe",
        presentation.isFullscreen && "bg-background"
      )}
    >
      <TVHeader
        t={t}
        tournament={tournament}
        isOffline={isOffline}
        viewMode={viewMode}
        completedViewMode={presentation.completedViewMode}
        autoRotate={presentation.autoRotate}
        autoScroll={presentation.autoScroll}
        isCastReceiver={presentation.isCastReceiver}
        isCasting={cast.isCasting}
        isCastConnecting={cast.connectionState === 'connecting'}
        deviceName={cast.deviceName}
        isFullscreen={presentation.isFullscreen}
        currentTime={presentation.currentTime}
        hasGroups={hasGroups}
        hasBracket={hasBracket}
        lanConnectedCount={lanConnectedCount}
        isIdle={presentation.isIdle}
        onSelectView={presentation.selectView}
        onSelectCompletedView={presentation.selectCompletedView}
        onToggleAutoRotate={presentation.toggleAutoRotate}
        onToggleAutoScroll={presentation.toggleAutoScroll}
        onToggleFullscreen={presentation.toggleFullscreen}
        onOpenCast={isCastEnabled ? () => cast.setIsDialogOpen(true) : undefined}
        onStopCast={isCastEnabled ? cast.stopCast : undefined}
      />

      {isCastEnabled && (
        <CastDialog
          isOpen={cast.isDialogOpen}
          onClose={() => cast.setIsDialogOpen(false)}
          tournamentName={tournament.name}
          isCasting={cast.isCasting}
          connectionState={cast.connectionState}
          deviceName={cast.deviceName}
          castUrl={cast.castUrl}
          lanIp={cast.lanIp}
          platform={cast.platform}
          isCastSupported={cast.isCastSupported}
          onStartCast={cast.startCast}
          onStopCast={cast.stopCast}
        />
      )}

      {settledMatch && (
        <VictoryToast
          title={settledMatch.winnerNickname ?? t('tournamentFinished')}
          subtitle={t('match', { order: settledMatch.matchOrder })}
          players={settledMatch.players}
          avgLabel={t('avgShort')}
        />
      )}

      <main className="flex-1 min-h-0 p-3 sm:p-4 md:p-6 flex flex-col min-w-0 overflow-hidden">
        {tournament.status === 'open' && (
          <ScoreboardViewErrorBoundary fallback={<div className="p-8 text-center text-muted-foreground">{t('errorTitle')}</div>}>
            <OpenLobbyView model={model} />
          </ScoreboardViewErrorBoundary>
        )}

        {tournament.status === 'in_progress' && (
          <ScoreboardViewErrorBoundary
            key={viewMode}
            fallback={<BoardsView model={model} />}
          >
            <div
              className="w-full h-full flex-1 min-h-0 flex flex-col min-w-0 overflow-hidden motion-safe:animate-in motion-safe:fade-in-50 motion-safe:duration-300"
            >
              {viewMode === 'boards' && <BoardsView model={model} />}
              {viewMode === 'bracket' && <BracketView model={model} />}
              {viewMode === 'split' && <SplitView model={model} />}
              {viewMode === 'groups' && <GroupsView model={model} />}
            </div>
          </ScoreboardViewErrorBoundary>
        )}

        {tournament.status === 'completed' && (
          <ScoreboardViewErrorBoundary
            key={presentation.completedViewMode}
            fallback={<CompletedView model={model} />}
          >
            <div
              className="w-full h-full flex-1 min-h-0 flex flex-col min-w-0 overflow-hidden motion-safe:animate-in motion-safe:fade-in-50 motion-safe:duration-300"
            >
              {presentation.completedViewMode === 'podium' && <CompletedView model={model} />}
              {presentation.completedViewMode === 'winner' && <WinnerView model={model} />}
              {presentation.completedViewMode === 'stats' && <FinalStatsView model={model} />}
              {presentation.completedViewMode === 'table' && <PlayerStatsTableView model={model} />}
              {presentation.completedViewMode === 'bracket' && <BracketView model={model} />}
            </div>
          </ScoreboardViewErrorBoundary>
        )}
      </main>

      <TVFooter t={t} tournament={tournament} ads={ads} currentAdIndex={presentation.currentAdIndex} />
    </div>
  );
}

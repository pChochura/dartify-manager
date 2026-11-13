'use client';

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Trophy,
  Users,
  ExternalLink,
  Download,
  Loader2,
  Target,
  BarChart2,
  Share2,
  Check,
  ArrowLeft,
  RotateCw,
} from '@/components/icons';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { StatusBadge, getTournamentStatusTone } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { NakkaLiveInfoBanner } from '@/components/NakkaLiveInfoBanner';
import { useNakkaEphemeralCache } from '@/hooks/useNakkaEphemeralCache';
import { fetchEphemeralNakkaTournamentAction, fetchEphemeralNakkaTournamentThrowsAction } from '@/app/actions/nakka';
import { ImportWholeNakkaTournamentDialog } from '@/features/tournament-import-export/ImportWholeNakkaTournamentDialog';
import { TournamentBracket } from '@/features/tournament-bracket/TournamentBracket';
import { TournamentStatsLeaderboard } from '@/features/tournament-stats/TournamentStatsLeaderboard';
import { createDefaultTournamentPhases } from '@/domain/tournament/phases';
import { useUserAccess } from '@/hooks/useUserAccess';
import { cn } from '@/lib/utils';
import { matchToNakkaTmid } from '@/domain/integrations/nakka/live-sync';
import type { PlannedNakkaImport, NakkaTournamentMatchSummary } from '@/domain/integrations/nakka/types';
import type { MatchRow, PlayerRow, ThrowRow } from '@/types/rows';

interface EphemeralTournamentViewProps {
  id: string;
}

interface EphemeralTournamentResponse {
  success?: boolean;
  data?: PlannedNakkaImport;
  error?: string;
}

export function EphemeralTournamentView({ id }: EphemeralTournamentViewProps) {
  const tTourn = useTranslations('Tournament');
  const tPublic = useTranslations('Tournament.publicView');
  const tNakka = useTranslations('Tournament.nakkaViewer');
  const tJoin = useTranslations('PlayerJoin');
  const tCommon = useTranslations('Common');

  const { isOrganizer, isAdmin } = useUserAccess();
  const canImport = isOrganizer || isAdmin;

  const [isImportOpen, setIsImportOpen] = useState(false);
  const [publicViewTab, setPublicViewTab] = useState<'bracket' | 'standings'>('bracket');
  const [copied, setCopied] = useState(false);
  const [isFetchingThrows, setIsFetchingThrows] = useState(false);
  const [ephemeralThrows, setEphemeralThrows] = useState<ThrowRow[]>([]);

  useEffect(() => {
    if (publicViewTab !== 'standings' || !id) return;
    if (ephemeralThrows.length > 0) return;

    let isMounted = true;
    setIsFetchingThrows(true);
    fetchEphemeralNakkaTournamentThrowsAction(id)
      .then((res) => {
        if (isMounted && res.success && res.throws.length > 0) {
          setEphemeralThrows(res.throws);
        }
      })
      .catch((err) => {
        console.error('Failed to fetch ephemeral tournament throws:', err);
      })
      .finally(() => {
        if (isMounted) {
          setIsFetchingThrows(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [publicViewTab, id, ephemeralThrows.length]);

  const { data: rawResult, isLoading, isRefreshing, error } = useNakkaEphemeralCache<EphemeralTournamentResponse | PlannedNakkaImport>({
    key: `tourney_${id}`,
    fetcher: () => fetchEphemeralNakkaTournamentAction(id),
    intervalMs: 30_000,
    shouldPoll: (d) => {
      if (!d) return true;
      const item = ('data' in d && d.data ? d.data : d) as PlannedNakkaImport;
      return item?.status === 'in_progress' && !item?.isCompleted;
    },
  });

  const tourney: PlannedNakkaImport | null = useMemo(() => {
    if (!rawResult) return null;
    if ('data' in rawResult && rawResult.data) {
      return rawResult.data as PlannedNakkaImport;
    }
    return rawResult as PlannedNakkaImport;
  }, [rawResult]);

  const isCompleted = tourney?.status === 'completed' || tourney?.isCompleted === true;
  const isLive = !isCompleted && tourney?.status === 'in_progress';

  const handleShare = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }, []);

  const configuredPhases = useMemo(() => {
    let phases = tourney?.phases;
    if (!phases || phases.length === 0) {
      const format =
        tourney?.bracketType === 'double_elimination'
          ? 'double_elimination'
          : tourney?.bracketType === 'round_robin'
            ? 'round_robin'
            : 'single_elimination';
      phases = createDefaultTournamentPhases(format, tourney?.players?.length || 16);
    }
    const hasThird = tourney?.importedMatches?.some(
      (m) => m.matchOrder === 2 && !m.groupNumber
    );
    if (hasThird && phases && phases.length > 0) {
      const lastIndex = phases.length - 1;
      const lastPhase = phases[lastIndex];
      if (lastPhase && !lastPhase.hasThirdPlaceMatch && lastPhase.format !== 'round_robin') {
        phases = phases.map((p, idx) =>
          idx === lastIndex ? { ...p, hasThirdPlaceMatch: true } : p
        );
      }
    }
    return phases;
  }, [tourney?.phases, tourney?.bracketType, tourney?.players?.length, tourney?.importedMatches]);

  const syntheticPlayers: PlayerRow[] = useMemo(() => {
    if (!tourney?.players) return [];
    return tourney.players.map((p, idx) => ({
      id: p.nakkaId || `p_${idx}`,
      tournament_id: tourney.tournamentId,
      nickname: p.name,
      seed_number: p.seed ?? null,
      check_in_status: 'checked_in',
      checked_in: true,
      checked_in_at: null,
      created_at: null,
      deleted_at: null,
      fee_paid: true,
      registration_data: {},
      user_id: null,
    }));
  }, [tourney]);

  const syntheticMatches: MatchRow[] = useMemo(() => {
    if (!tourney?.importedMatches) return [];
    const hist =
      rawResult && 'historyMatches' in rawResult && Array.isArray((rawResult as { historyMatches?: NakkaTournamentMatchSummary[] }).historyMatches)
        ? (rawResult as { historyMatches: NakkaTournamentMatchSummary[] }).historyMatches
        : [];
    const playerMap = new Map(tourney.players.map((p) => [p.nakkaId, p.name]));

    return tourney.importedMatches.map((m) => {
      let tmid = m.tmid;
      if (!tmid && hist.length > 0) {
        const p1Name = m.player1NakkaId ? playerMap.get(m.player1NakkaId) : undefined;
        const p2Name = m.player2NakkaId ? playerMap.get(m.player2NakkaId) : undefined;
        tmid =
          matchToNakkaTmid(
            {
              player1NakkaId: m.player1NakkaId,
              player2NakkaId: m.player2NakkaId,
              player1Name: p1Name,
              player2Name: p2Name,
              groupNumber: m.groupNumber,
              matchOrder: m.matchOrder,
              isThirdPlaceMatch: m.matchOrder === 2 && !m.groupNumber,
            },
            hist
          ) ?? undefined;
      }

      return {
        id: m.matchKey || `m_${m.phaseIndex}_${m.round}_${m.matchOrder}`,
        tournament_id: tourney.tournamentId,
        phase_index: m.phaseIndex,
        group_number: m.groupNumber ?? null,
        round: m.round,
        match_order: m.matchOrder,
        player1_id: m.player1NakkaId ?? null,
        player2_id: m.player2NakkaId ?? null,
        player1_legs_won: m.player1LegsWon,
        player2_legs_won: m.player2LegsWon,
        player1_score: tourney.format === '301' ? 301 : 501,
        player2_score: tourney.format === '301' ? 301 : 501,
        player1_average: m.player1Average ?? null,
        player2_average: m.player2Average ?? null,
        winner_id: m.winnerNakkaId ?? null,
        status: m.status,
        legs_to_win: m.legsToWin,
        game_mode: m.gameMode,
        active_station_name: tmid ? `nakka:${tmid}` : null,
        next_match_id: m.nextMatchKey ?? null,
        next_match_slot: m.nextMatchSlot ?? null,
        next_loser_match_id: null,
        next_loser_match_slot: null,
        board_id: null,
        current_leg: 1,
        current_turn_player_id: null,
        ended_at: null,
        max_turns_per_leg: null,
        referee_id: null,
        started_at: null,
        starter_player_id: null,
        updated_at: null,
      };
    });
  }, [tourney, rawResult]);

  if (isLoading && !tourney) {
    return (
      <AppFrame>
        <AppHeader context={tNakka('loadingTournament')} backHref="/join">
          <div />
        </AppHeader>
        <PageContainer className="items-center justify-center min-h-[60vh]">
          <div className="flex flex-col items-center gap-3 text-muted-foreground">
            <Loader2 className="size-8 animate-spin text-primary" />
            <p className="text-sm font-medium">{tNakka('loadingTournament')}</p>
          </div>
        </PageContainer>
      </AppFrame>
    );
  }

  if (error && !tourney) {
    return (
      <AppFrame>
        <AppHeader context={tNakka('tournamentNotFound')} backHref="/join">
          <div />
        </AppHeader>
        <PageContainer className="items-center justify-center min-h-[60vh]">
          <EmptyState
            icon={<Trophy className="size-8 text-destructive" />}
            title={tNakka('tournamentNotFound')}
            description={error || tNakka('tournamentNotFoundDesc')}
            action={
              <Button asChild variant="outline" size="sm" className="h-9 rounded-xl gap-2 text-xs">
                <Link href="/join">
                  <ArrowLeft className="w-3.5 h-3.5 rtl:-scale-x-100" />
                  <span>{tPublic('backHome')}</span>
                </Link>
              </Button>
            }
          />
        </PageContainer>
      </AppFrame>
    );
  }

  return (
    <AppFrame>
      {/* Top Header: Shared between all views, no additional CTAs */}
      <AppHeader context={tourney?.name || tTourn('title')} backHref="/join">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleShare}
            className="h-9 px-2.5 sm:px-3 rounded-xl text-xs font-semibold border-border/60 hover:bg-muted/30 gap-1.5"
            title={tPublic('copyShareLink')}
          >
            {copied ? (
              <>
                <Check className="size-3.5 text-primary" />
                <span className="text-primary hidden sm:inline">
                  {tPublic('linkCopied')}
                </span>
              </>
            ) : (
              <>
                <Share2 className="size-3.5 text-muted-foreground" />
                <span className="hidden sm:inline">{tPublic('copyShareLink')}</span>
              </>
            )}
          </Button>
        </div>
      </AppHeader>

      <PageContainer width="max-w-6xl" className="py-6 sm:py-8 gap-6 sm:gap-8 transition-all duration-200 ease-out">
        <NakkaLiveInfoBanner
          isEphemeral
          isCompleted={isCompleted}
          isSyncing={(isLive && isRefreshing) || isFetchingThrows}
          syncingMessage={isFetchingThrows ? tTourn('nakkaDownloadingThrows') : undefined}
        />

        {/* Tournament Hero Card */}
        <div className="rounded-2xl sm:rounded-3xl border border-border/40 bg-card/20 p-5 sm:p-6 flex flex-col gap-4 sm:gap-5">
          {/* Card Top Row: Status badge on left, Nakka identifier on right */}
          <div className="flex items-center justify-between gap-3 w-full">
            <StatusBadge tone={getTournamentStatusTone(tourney?.status || 'in_progress')}>
              {tourney?.status === 'completed'
                ? tTourn('status.completed')
                : tourney?.status === 'open'
                  ? tTourn('status.open')
                  : tTourn('status.in_progress')}
            </StatusBadge>

            <span className="text-xs font-mono text-muted-foreground px-2.5 py-1 rounded-full bg-muted/20 border border-border/40">
              {id}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
            <div className="flex flex-col gap-2.5 min-w-0">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground break-words">
                {tourney?.name}
              </h1>

              <div className="flex flex-col gap-2 min-w-0">
                <span className="inline-flex items-center gap-1.5 text-xs text-foreground/85 font-mono font-medium">
                  <Target className="size-3.5 text-muted-foreground/70 shrink-0" />
                  <span>{tourney?.format?.toUpperCase() || '501 DO'}</span>
                </span>

                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                  <Users className="size-3.5 text-muted-foreground/70 shrink-0" />
                  <span>
                    {tJoin('livePlayersCount', {
                      count: tourney?.players?.length ?? 0,
                      max: tourney?.players?.length ?? 0,
                    })}
                  </span>
                </span>
              </div>
            </div>

            {/* Content Actions moved from top bar inside the hero card */}
            <div className="shrink-0 flex items-center gap-2 w-full sm:w-auto">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 px-3 rounded-xl border-border/60 font-semibold text-xs gap-1.5 text-foreground/80 hover:text-foreground"
              >
                <a
                  href={`https://n01darts.com/n01/tournament/comp.php?id=${encodeURIComponent(id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="size-3.5" />
                  <span>{tNakka('openInNakka')}</span>
                </a>
              </Button>

              {canImport && (
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={() => setIsImportOpen(true)}
                  className="h-9 px-3.5 rounded-xl font-bold text-xs gap-1.5 shadow-xs enabled:active:scale-[0.96]"
                >
                  <Download className="size-3.5" />
                  <span>{tCommon('import')}</span>
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Tier-2 View Switcher (Bracket vs Standings) */}
        <div className="flex items-center gap-1.5 p-0 bg-transparent border-0 -mb-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPublicViewTab('bracket')}
            className={cn(
              'h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 transition-colors',
              publicViewTab === 'bracket'
                ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
            )}
          >
            <Trophy className="size-3.5 text-primary" />
            <span>{tPublic('viewBracket')}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPublicViewTab('standings')}
            className={cn(
              'h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 transition-all duration-200 ease-out',
              publicViewTab === 'standings'
                ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
            )}
          >
            {isFetchingThrows ? (
              <RotateCw className="size-3.5 text-primary motion-safe:animate-spin shrink-0 transition-transform duration-200" />
            ) : (
              <BarChart2 className="size-3.5 text-muted-foreground shrink-0 transition-transform duration-200" />
            )}
            <span>{tPublic('viewStandings')}</span>
            {isFetchingThrows && (
              <span className="size-1.5 rounded-full bg-primary shrink-0" />
            )}
          </Button>
        </div>

        {/* View Content Area: Matches standard tournament presentation with reused MatchThrowsModal */}
        {publicViewTab === 'standings' ? (
          <TournamentStatsLeaderboard
            matches={syntheticMatches}
            players={syntheticPlayers}
            phases={configuredPhases}
            throws={ephemeralThrows}
            tournamentStatus={isCompleted ? 'completed' : 'in_progress'}
          />
        ) : (
          <div className="flex flex-col gap-6">
            <TournamentBracket
              tournamentId={tourney?.tournamentId || id}
              tournamentStatus={tourney?.status || 'in_progress'}
              legsToWin={tourney?.legsToWin || 3}
              gameMode={tourney?.format || '501'}
              initialMatches={syntheticMatches}
              phases={configuredPhases}
              players={syntheticPlayers}
              boards={[]}
              mode="public"
              maxPlayers={tourney?.players?.length || null}
              liveSyncEnabled={false}
            />
          </div>
        )}
      </PageContainer>

      {/* Organizer / Admin Whole Tournament Import Dialog */}
      {canImport && (
        <ImportWholeNakkaTournamentDialog
          isOpen={isImportOpen}
          onClose={() => setIsImportOpen(false)}
          initialUrlOrId={id}
        />
      )}
    </AppFrame>
  );
}

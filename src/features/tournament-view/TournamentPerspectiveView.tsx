'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Sliders,
  Eye,
  Users,
  Layers,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Calendar,
  Clock,
  Target,
  Flame,
  Globe,
  Lock,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { CollapsibleBanner } from '@/components/ui/collapsible-banner';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/StatusBadge';
import { BoardMonitor } from '@/features/board-monitor/BoardMonitor';
import { TournamentBracket } from '@/features/tournament-bracket/TournamentBracket';
import { ManualPlayerManager } from '@/features/roster-manager/ManualPlayerManager';
import { StartTournamentDraftCanvas } from '@/features/tournament-lifecycle/StartTournamentDraftCanvas';
import { useTournamentDraftSafe } from '@/features/tournament-lifecycle/TournamentDraftContext';
import { TournamentQRCodeCard } from '@/features/sharing/TournamentQRCodeCard';
import { TournamentPasswordInfoBox } from '@/features/tournament-details/TournamentPasswordInfoBox';
import { BracketPreview } from '@/components/BracketPreview';
import { parseRegistrationFieldsJson } from '@/domain/tournament/registration-fields';
import { resolvePhaseSemanticName, type TournamentPhase } from '@/domain/tournament/phases';
import { resolveCheckInStatus } from '@/domain/tournament/roster';
import { isTournamentTodayOrPast } from '@/domain/tournament/schedule';
import { subscribeToPlayers } from '@/lib/supabase/realtime';
import type { BoardDispatchMode } from '@/domain/tournament/board-allocation';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import { generateOrderedPlayers, type DraftGenerationMode, type GroupDraft } from '@/domain/tournament/seeding';
import { useTabQueryState } from '@/hooks/useTabQueryState';
import { cn } from '@/lib/utils';

export type PerspectiveMode = 'organizer' | 'viewer' | 'roster';

const VALID_MODES: readonly PerspectiveMode[] = ['viewer', 'organizer', 'roster'] as const;

interface TournamentPerspectiveViewProps {
  tournament: TournamentRow;
  initialBoards: BoardRow[];
  initialMatches: MatchRow[];
  players: PlayerRow[];
  archivedPlayers?: PlayerRow[];
  configuredPhases: TournamentPhase[];
}

export function TournamentPerspectiveView({
  tournament,
  initialBoards,
  initialMatches,
  players,
  archivedPlayers,
  configuredPhases,
}: TournamentPerspectiveViewProps) {
  const t = useTranslations('Tournament');
  const searchParams = useSearchParams();

  const isOpen = tournament.status === 'open';
  const defaultMode: PerspectiveMode = isOpen ? 'viewer' : 'organizer';

  const [mode, setMode] = useTabQueryState<PerspectiveMode>({
    defaultValue: defaultMode,
    validTabs: VALID_MODES,
  });

  const [visitedModes, setVisitedModes] = useState<Set<PerspectiveMode>>(() => new Set([mode]));

  // Track visited modes whenever active mode changes
  useEffect(() => {
    setVisitedModes((prev) => {
      if (prev.has(mode)) return prev;
      const next = new Set(prev);
      next.add(mode);
      return next;
    });
  }, [mode]);

  // Backward-compatibility: if legacy ?view= is present without ?tab=, honor ?view=
  useEffect(() => {
    const viewParam = searchParams?.get('view') as PerspectiveMode | null;
    const tabParam = searchParams?.get('tab');
    if (!tabParam && viewParam && (VALID_MODES as readonly string[]).includes(viewParam)) {
      setMode(viewParam);
    }
  }, [searchParams, setMode]);

  // Live reactive players synchronized with real-time updates
  const [livePlayers, setLivePlayers] = useState<PlayerRow[]>(players || []);
  const livePlayersRef = useRef(livePlayers);

  useEffect(() => {
    setLivePlayers(players || []);
  }, [players]);

  useEffect(() => {
    livePlayersRef.current = livePlayers;
  }, [livePlayers]);

  useEffect(() => {
    return subscribeToPlayers<PlayerRow>(
      tournament.id,
      (id) => livePlayersRef.current.some((p) => p.id === id),
      (event) => {
        if (event.type === 'INSERT') {
          if (!event.row.deleted_at) {
            setLivePlayers((prev) => [...prev.filter((p) => p.id !== event.row.id), event.row]);
          }
        } else if (event.type === 'UPDATE') {
          if (event.row.deleted_at) {
            setLivePlayers((prev) => prev.filter((p) => p.id !== event.row.id));
          } else {
            setLivePlayers((prev) => {
              const exists = prev.some((p) => p.id === event.row.id);
              return exists
                ? prev.map((p) => (p.id === event.row.id ? event.row : p))
                : [...prev, event.row];
            });
          }
        } else if (event.type === 'DELETE') {
          setLivePlayers((prev) => prev.filter((p) => p.id !== event.id));
        }
      }
    );
  }, [tournament.id]);

  // Draft Context integration
  const draftContext = useTournamentDraftSafe();
  const isDoubles = tournament.team_format === 'doubles';
  const eligiblePlayers = useMemo(
    () => (livePlayers || []).filter((p: PlayerRow) => !p.deleted_at && (!isDoubles || !p.is_unpaired)),
    [livePlayers, isDoubles]
  );
  const [fallbackOrderedPlayers, setFallbackOrderedPlayers] = useState<PlayerRow[]>(() =>
    eligiblePlayers.length > 0 ? generateOrderedPlayers(eligiblePlayers, 'random') : []
  );
  const [fallbackDraftMode, setFallbackDraftMode] = useState<DraftGenerationMode>('random');
  const [fallbackGroups, setFallbackGroups] = useState<GroupDraft[]>([]);

  const handleFallbackSetDraftMode = (newMode: DraftGenerationMode) => {
    setFallbackDraftMode(newMode);
    if (eligiblePlayers.length > 0) {
      const generated = generateOrderedPlayers(eligiblePlayers, newMode);
      setFallbackOrderedPlayers(generated);
    }
  };

  const effectivePlayers = draftContext ? (draftContext.players as PlayerRow[]) : eligiblePlayers;
  const effectiveConfirmedPlayers = draftContext
    ? (draftContext.confirmedPlayers as PlayerRow[])
    : eligiblePlayers.filter((p: PlayerRow) => resolveCheckInStatus(p) === 'confirmed');
  const effectiveUnconfirmedCount = draftContext
    ? draftContext.unconfirmedCount
    : eligiblePlayers.filter((p: PlayerRow) => resolveCheckInStatus(p) === 'registered').length;
  const effectiveIsConfirmingAll = draftContext ? draftContext.isConfirmingAll : false;
  const handleConfirmAll = draftContext ? draftContext.handleConfirmAll : async () => {};

  const effectiveOrderedPlayers = draftContext ? draftContext.orderedPlayers : fallbackOrderedPlayers;
  const setOrderedPlayers = draftContext ? draftContext.setOrderedPlayers : setFallbackOrderedPlayers;
  const effectiveDraftMode = draftContext ? draftContext.draftMode : fallbackDraftMode;
  const setDraftMode = draftContext ? draftContext.setDraftMode : handleFallbackSetDraftMode;
  const effectiveGroups = draftContext ? draftContext.customGroups : fallbackGroups;
  const setGroups = draftContext ? draftContext.setCustomGroups : setFallbackGroups;

  const handleSelectMode = (newMode: PerspectiveMode) => {
    if (newMode === mode) return;
    setMode(newMode);
  };

  // Helper formatting for setup view
  const formatDateTimeParts = (dateStr: string | null | undefined) => {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    return {
      date: d.toLocaleDateString(undefined, { dateStyle: 'short' }),
      time: d.toLocaleTimeString(undefined, { timeStyle: 'short' }),
    };
  };

  const startsAtSchedule = formatDateTimeParts(tournament.starts_at);
  const checkInDeadlineSchedule = formatDateTimeParts(tournament.check_in_deadline);

  const getModeLabel = (modeKey: string) => {
    switch (modeKey) {
      case '501': return t('modes.501');
      case '301': return t('modes.301');
      case '701': return t('modes.701');
      case 'cricket': return t('modes.cricket');
      default: return modeKey;
    }
  };

  const getBracketLabel = (bracket: string) => {
    switch (bracket) {
      case 'single_elimination': return t('brackets.single_elimination');
      case 'double_elimination': return t('brackets.double_elimination');
      case 'round_robin': return t('brackets.round_robin');
      case 'groups': return t('brackets.groups');
      default: return bracket;
    }
  };

  const getBoardStatusLabel = (boardStatus: string) => {
    switch (boardStatus) {
      case 'idle': return t('boardStatus.idle');
      case 'active': return t('boardStatus.active');
      case 'completed': return t('boardStatus.completed');
      default: return boardStatus;
    }
  };

  return (
    <div className="flex flex-col gap-6 sm:gap-8 w-full max-w-full min-w-0">
      {/* Perspective Switcher Strip (Design System Unboxed Tabs) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/40 pb-4">
        <div className="flex flex-col">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('perspective')}
          </span>
          <span className="text-xs text-muted-foreground/80">
            {isOpen
              ? mode === 'viewer'
                ? t('perspectiveOpenDrawDesc')
                : mode === 'roster'
                ? t('roster.perspectiveRosterDesc')
                : t('perspectiveOpenSetupDesc')
              : mode === 'organizer'
              ? t('perspectiveOrganizerDesc')
              : mode === 'viewer'
              ? t('perspectiveViewerDesc')
              : t('roster.perspectiveRosterDesc')}
          </span>
        </div>

        <div
          className="flex items-center gap-1.5 bg-transparent border-0 p-0 self-start sm:self-auto max-w-full overflow-x-auto no-scrollbar"
          role="tablist"
          aria-label={t('perspective')}
        >
          {isOpen ? (
            /* Open Tournament Tabs: 1. Draw/Bracket -> 2. Player Roster -> 3. Setup & Boards */
            <>
              <Button
                type="button"
                variant="outline"
                role="tab"
                aria-selected={mode === 'viewer'}
                onClick={() => handleSelectMode('viewer')}
                className={cn(
                  'flex items-center gap-2 h-9 px-3.5 text-xs font-semibold rounded-xl transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap',
                  mode === 'viewer'
                    ? 'bg-card text-foreground font-semibold shadow-xs border-border/60'
                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                )}
              >
                <Layers className="size-3.5 shrink-0" />
                <span>{t('perspectiveOpenDraw')}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                role="tab"
                aria-selected={mode === 'roster'}
                onClick={() => handleSelectMode('roster')}
                className={cn(
                  'flex items-center gap-2 h-9 px-3.5 text-xs font-semibold rounded-xl transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap',
                  mode === 'roster'
                    ? 'bg-card text-foreground font-semibold shadow-xs border-border/60'
                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                )}
              >
                <Users className="size-3.5 shrink-0" />
                <span>{t('roster.tabTitle')}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                role="tab"
                aria-selected={mode === 'organizer'}
                onClick={() => handleSelectMode('organizer')}
                className={cn(
                  'flex items-center gap-2 h-9 px-3.5 text-xs font-semibold rounded-xl transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap',
                  mode === 'organizer'
                    ? 'bg-card text-foreground font-semibold shadow-xs border-border/60'
                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                )}
              >
                <Sliders className="size-3.5 shrink-0" />
                <span>{t('perspectiveOpenSetup')}</span>
              </Button>
            </>
          ) : (
            /* In-Progress / Completed Tournament Tabs: 1. Board Monitor -> 2. Viewer -> 3. Roster */
            <>
              <Button
                type="button"
                variant="outline"
                role="tab"
                aria-selected={mode === 'organizer'}
                onClick={() => handleSelectMode('organizer')}
                className={cn(
                  'flex items-center gap-2 h-9 px-3.5 text-xs font-semibold rounded-xl transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap',
                  mode === 'organizer'
                    ? 'bg-card text-foreground font-semibold shadow-xs border-border/60'
                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                )}
              >
                <Sliders className="size-3.5 shrink-0" />
                <span>{t('perspectiveOrganizer')}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                role="tab"
                aria-selected={mode === 'viewer'}
                onClick={() => handleSelectMode('viewer')}
                className={cn(
                  'flex items-center gap-2 h-9 px-3.5 text-xs font-semibold rounded-xl transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap',
                  mode === 'viewer'
                    ? 'bg-card text-foreground font-semibold shadow-xs border-border/60'
                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                )}
              >
                <Eye className="size-3.5 shrink-0" />
                <span>{t('perspectiveViewer')}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                role="tab"
                aria-selected={mode === 'roster'}
                onClick={() => handleSelectMode('roster')}
                className={cn(
                  'flex items-center gap-2 h-9 px-3.5 text-xs font-semibold rounded-xl transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap',
                  mode === 'roster'
                    ? 'bg-card text-foreground font-semibold shadow-xs border-border/60'
                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                )}
              >
                <Users className="size-3.5 shrink-0" />
                <span>{t('roster.tabTitle')}</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Persistent Unconfirmed Players Banner (Only visible at the day of the tournament to avoid clutter) */}
      <CollapsibleBanner open={Boolean(isOpen && effectiveUnconfirmedCount > 0 && isTournamentTodayOrPast(tournament.starts_at))}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 shadow-2xs mb-4">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <AlertTriangle className="size-4 sm:size-5 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
            <div className="flex flex-col">
              <span className="text-xs sm:text-sm font-bold text-amber-300">
                {t('startDialog.unconfirmedBannerTitle')}
              </span>
              <span className="text-[11px] sm:text-xs text-muted-foreground">
                {t('startDialog.unconfirmedBannerSubtitle', { count: effectiveUnconfirmedCount })}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={effectiveIsConfirmingAll}
              onClick={handleConfirmAll}
              className="h-8 px-3 text-xs font-semibold border-amber-500/40 text-amber-300 hover:bg-amber-500/20 gap-1.5 cursor-pointer rounded-xl"
            >
              {effectiveIsConfirmingAll ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="size-3.5 text-emerald-400" />
              )}
              <span>{t('startDialog.confirmAllBtn', { count: effectiveUnconfirmedCount })}</span>
            </Button>
          </div>
        </div>
      </CollapsibleBanner>

      {/* Perspective Views */}
      <div className="relative w-full max-w-full min-w-0">
        <div className="flex flex-col gap-8 sm:gap-10 w-full max-w-full min-w-0">
          {/* TAB 1: Viewer / Live Draft Bracket */}
          {visitedModes.has('viewer') && (
            <section
              aria-label={isOpen ? t('perspectiveOpenDraw') : t('perspectiveViewer')}
              className={cn('w-full max-w-full min-w-0', mode !== 'viewer' && 'hidden')}
            >
              {isOpen ? (
                <StartTournamentDraftCanvas
                  players={effectivePlayers}
                  confirmedPlayers={effectiveConfirmedPlayers}
                  bracketType={tournament.bracket_type}
                  phases={tournament.phases}
                  orderedPlayers={effectiveOrderedPlayers}
                  onOrderedPlayersChange={setOrderedPlayers}
                  draftMode={effectiveDraftMode}
                  onDraftModeChange={setDraftMode}
                  groups={effectiveGroups}
                  onGroupsChange={setGroups}
                  teamFormat={tournament.team_format as 'singles' | 'doubles'}
                />
              ) : (
                <TournamentBracket
                  tournamentId={tournament.id}
                  tournamentStatus={tournament.status}
                  legsToWin={tournament.legs_to_win}
                  gameMode={tournament.game_mode}
                  initialMatches={initialMatches}
                  phases={configuredPhases}
                  players={effectivePlayers}
                  boards={initialBoards}
                  isVisible={mode === 'viewer'}
                />
              )}
            </section>
          )}

          {/* TAB 2: Player Roster & Attendance Check-in */}
          {visitedModes.has('roster') && (
            <section
              aria-label={t('roster.tabTitle')}
              className={cn('w-full max-w-full min-w-0', mode !== 'roster' && 'hidden')}
            >
              <ManualPlayerManager
                tournamentId={tournament.id}
                players={effectivePlayers}
                archivedPlayers={archivedPlayers}
                maxPlayers={tournament.max_players}
                isOpen={isOpen}
                tournamentStatus={tournament.status}
                requiresFee={tournament.requires_fee ?? true}
                entryFeeAmount={tournament.entry_fee_amount}
                registrationFields={parseRegistrationFieldsJson(tournament.registration_fields)}
                teamFormat={tournament.team_format as 'singles' | 'doubles'}
                doublesRegistrationMode={tournament.doubles_registration_mode as 'pairs_only' | 'open_individuals'}
                matches={initialMatches}
                phases={configuredPhases}
              />
            </section>
          )}

          {/* TAB 3: Organizer View (Setup & Boards on open; Board Monitor on in_progress) */}
          {visitedModes.has('organizer') && (
            <section
              aria-label={isOpen ? t('perspectiveOpenSetup') : t('perspectiveOrganizer')}
              className={cn('w-full max-w-full min-w-0', mode !== 'organizer' && 'hidden')}
            >
              {isOpen ? (
                /* 2-Column Layout: Tournament Setup Parameters, Venue Boards & QR Code */
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  {/* Left Column: Config, Parameters & Boards (7 cols) */}
                  <div className="lg:col-span-7 flex flex-col gap-8 min-w-0">
                    {/* Tournament Parameters - Divided Card */}
                    <div className="rounded-2xl border border-border/40 bg-card/10 backdrop-blur-[2px] overflow-hidden shadow-xs flex flex-col">
                      <div className="p-5 border-b border-border/40 bg-muted/5 flex items-center justify-between">
                        <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                          <Target className="size-4 text-muted-foreground" />
                          <span>{t('overview')}</span>
                        </h2>
                      </div>

                      {/* Schedule & Timing Strip */}
                      {tournament.starts_at && (
                        <div className="flex flex-col sm:flex-row items-stretch divide-y sm:divide-y-0 sm:divide-x divide-border/40 border-b border-border/40 bg-card/25">
                          {/* Planned Start */}
                          <div className="flex-1 p-3.5 sm:p-4 flex flex-col gap-1.5 transition-colors hover:bg-card/20 min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Calendar className="size-3.5 text-primary shrink-0" />
                              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                                {t('tilePlannedStart')}
                              </span>
                            </div>
                            {startsAtSchedule ? (
                              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                <span className="font-mono text-sm sm:text-base font-bold text-foreground whitespace-nowrap">
                                  {startsAtSchedule.date}
                                </span>
                                <span className="font-mono text-xs sm:text-sm font-semibold text-primary whitespace-nowrap">
                                  {startsAtSchedule.time}
                                </span>
                              </div>
                            ) : (
                              <span className="font-mono text-sm font-bold text-muted-foreground">—</span>
                            )}
                          </div>

                          {/* Check-in Deadline */}
                          <div className="flex-1 p-3.5 sm:p-4 flex flex-col gap-1.5 transition-colors hover:bg-card/20 min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Clock className="size-3.5 text-amber-500 shrink-0" />
                              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                                {t('tileCheckInDeadline')}
                              </span>
                            </div>
                            {checkInDeadlineSchedule ? (
                              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                <span className="font-mono text-sm sm:text-base font-bold text-foreground whitespace-nowrap">
                                  {checkInDeadlineSchedule.date}
                                </span>
                                <span className="font-mono text-xs sm:text-sm font-semibold text-amber-500 whitespace-nowrap">
                                  {checkInDeadlineSchedule.time}
                                </span>
                              </div>
                            ) : (
                              <span className="font-mono text-sm font-bold text-muted-foreground">—</span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Primary Parameters: Unified Divided Strip */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-border/40">
                        <div className="p-4 flex flex-col gap-1 transition-colors hover:bg-card/20 border-r border-b sm:border-b-0 border-border/40">
                          <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5 min-w-0">
                            <Target className="size-3.5 text-muted-foreground shrink-0" />
                            <span className="truncate">{t('gameModeLabel')}</span>
                          </span>
                          <span className="font-bold text-sm text-foreground">
                            {getModeLabel(tournament.game_mode)}
                          </span>
                        </div>

                        <div className="p-4 flex flex-col gap-1 transition-colors hover:bg-card/20 border-b sm:border-b-0 sm:border-r border-border/40">
                          <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5 min-w-0">
                            <Layers className="size-3.5 text-muted-foreground shrink-0" />
                            <span className="truncate">{t('bracketTypeLabel')}</span>
                          </span>
                          <span className="font-bold text-sm text-foreground">
                            {getBracketLabel(tournament.bracket_type)}
                          </span>
                        </div>

                        <div className="p-4 flex flex-col gap-1 transition-colors hover:bg-card/20 border-r sm:border-r border-border/40">
                          <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5 min-w-0">
                            <Flame className="size-3.5 text-muted-foreground shrink-0" />
                            <span className="truncate">{t('matchLength')}</span>
                          </span>
                          <span className="font-bold text-sm text-foreground font-mono">
                            {t('firstToLegs', { count: tournament.legs_to_win })}
                          </span>
                        </div>

                        <div className="p-4 flex flex-col gap-1 transition-colors hover:bg-card/20">
                          <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5 min-w-0">
                            {tournament.is_private ? (
                              <Lock className="size-3.5 text-muted-foreground shrink-0" />
                            ) : (
                              <Globe className="size-3.5 text-muted-foreground shrink-0" />
                            )}
                            <span className="truncate">{t('visibilityLabel')}</span>
                          </span>
                          <span className="font-bold text-sm text-foreground">
                            {tournament.is_private ? t('visibilityPrivate') : t('visibilityPublic')}
                          </span>
                        </div>
                      </div>

                      {/* Tournament Phases */}
                      <div className="divide-y divide-border/40">
                        <div className="px-5 py-2.5 bg-muted/5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          <span>{t('phases.title')}</span>
                          <span className="font-mono text-[11px]">{configuredPhases.length}</span>
                        </div>
                        {configuredPhases.map((phase, index) => (
                          <div
                            key={`${phase.name}-${index}`}
                            className="px-5 py-3.5 flex flex-col gap-2 hover:bg-card/20 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="font-mono text-xs font-bold text-muted-foreground/60 shrink-0">
                                  #{index + 1}
                                </span>
                                <span className="text-sm font-bold text-foreground truncate">
                                  {(() => {
                                    const semantic = resolvePhaseSemanticName(phase);
                                    if (semantic.kind === 'format') {
                                      const base = t(`brackets.${semantic.format}`);
                                      return semantic.number ? `${base} ${semantic.number}` : base;
                                    }
                                    if (semantic.kind === 'phase') {
                                      return t('phases.phaseNumber', { number: semantic.number });
                                    }
                                    return semantic.name;
                                  })()}
                                </span>
                              </div>
                              <Badge
                                variant="outline"
                                className="font-mono text-[11px] font-semibold shrink-0 border-primary/30 text-primary bg-primary/10"
                              >
                                {t(`brackets.${phase.format}`)}
                              </Badge>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                              <span className="inline-flex items-center gap-1.5">
                                <Target className="size-3 text-muted-foreground/70 shrink-0" />
                                <span>{getModeLabel(phase.gameMode || tournament.game_mode)}</span>
                              </span>
                              <span>•</span>
                              <span className="inline-flex items-center gap-1.5 font-mono">
                                <Flame className="size-3 text-muted-foreground/70 shrink-0" />
                                <span>{t('firstToLegs', { count: phase.legsToWin ?? tournament.legs_to_win })}</span>
                              </span>
                              {phase.format === 'groups' ? (
                                <>
                                  <span>•</span>
                                  <span>
                                    {t('phases.groupsSummary', {
                                      groups: phase.groupCount,
                                      qualifiers: phase.qualifiersPerGroup,
                                    })}
                                  </span>
                                </>
                              ) : phase.format === 'round_robin' ? (
                                <>
                                  <span>•</span>
                                  <span>
                                    {t('phases.groupsSummary', {
                                      groups: 1,
                                      qualifiers: phase.qualifiersPerGroup,
                                    })}
                                  </span>
                                </>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Bracket Simulation */}
                      <BracketPreview
                        playerCount={tournament.max_players}
                        boardsCount={initialBoards.length}
                        phases={configuredPhases}
                        gameMode={tournament.game_mode}
                        legsToWin={tournament.legs_to_win}
                      />
                    </div>

                    {/* Venue Physical Boards - Divided Card */}
                    <div className="rounded-2xl border border-border/40 bg-card/10 backdrop-blur-[2px] overflow-hidden shadow-xs">
                      <div className="p-5 border-b border-border/40 bg-muted/5 flex items-center justify-between gap-4">
                        <div>
                          <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                            <Layers className="size-4 text-emerald-400" />
                            <span>{t('boardsListTitle', { count: initialBoards.length })}</span>
                          </h2>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {t('boardsListSubtitle')}
                          </p>
                        </div>
                        <Badge variant="outline" className="font-mono text-xs rounded-md border-border/40 bg-muted/30 text-muted-foreground">
                          {t('boardsActiveBadge', { count: initialBoards.length })}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4">
                        {initialBoards.map((board, index) => {
                          const total = initialBoards.length;

                          // Mobile: 2 columns
                          const totalRowsMobile = Math.ceil(total / 2);
                          const rowMobile = Math.floor(index / 2);
                          const isLastRowMobile = rowMobile === totalRowsMobile - 1;
                          const hasNextInRowMobile = index % 2 === 0 && index < total - 1;

                          // Desktop (sm): 4 columns
                          const totalRowsDesktop = Math.ceil(total / 4);
                          const rowDesktop = Math.floor(index / 4);
                          const isLastRowDesktop = rowDesktop === totalRowsDesktop - 1;
                          const hasNextInRowDesktop =
                            index % 4 !== 3 && index < total - 1 && Math.floor((index + 1) / 4) === rowDesktop;

                          const bottomBorderClass = isLastRowMobile
                            ? isLastRowDesktop
                              ? 'border-b-0'
                              : 'border-b-0 sm:border-b sm:border-border/40'
                            : isLastRowDesktop
                            ? 'border-b border-border/40 sm:border-b-0'
                            : 'border-b border-border/40';

                          const rightBorderClass = hasNextInRowMobile
                            ? hasNextInRowDesktop
                              ? 'border-r border-border/40'
                              : 'border-r border-border/40 sm:border-r-0'
                            : hasNextInRowDesktop
                            ? 'border-r-0 sm:border-r sm:border-border/40'
                            : 'border-r-0';

                          return (
                            <div
                              key={board.id}
                              className={`p-4 flex flex-col items-center text-center gap-2 hover:bg-card/20 transition-colors ${bottomBorderClass} ${rightBorderClass}`}
                            >
                              <span className="font-mono font-black text-sm text-primary">
                                #{board.board_number}
                              </span>
                              <span className="text-xs font-semibold text-foreground">
                                {t('boardNumber', { number: board.board_number })}
                              </span>
                              <StatusBadge
                                tone={board.status === 'active' ? 'positive' : 'neutral'}
                                className="px-2 py-0.5 text-[10px] uppercase font-mono"
                              >
                                {getBoardStatusLabel(board.status)}
                              </StatusBadge>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Live QR Code & Poster Generator + Tournament Password Info Box (5 cols) */}
                  <div className="lg:col-span-5 min-w-0">
                    <div className="flex flex-col gap-6">
                      <TournamentQRCodeCard
                        slug={tournament.public_slug}
                        tournamentName={tournament.name}
                      />
                      <TournamentPasswordInfoBox
                        tournamentId={tournament.id}
                        initialPassword={tournament.password ?? ''}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <BoardMonitor
                  tournamentId={tournament.id}
                  tournamentName={tournament.name}
                  tournamentPassword={tournament.password}
                  tournamentStatus={tournament.status}
                  gameMode={tournament.game_mode}
                  phases={configuredPhases}
                  initialBoards={initialBoards}
                  matches={initialMatches}
                  players={livePlayers}
                  legsToWin={tournament.legs_to_win}
                  initialAutoAssignBoards={tournament.auto_assign_boards ?? true}
                  initialBoardDispatchMode={(tournament.board_dispatch_mode as BoardDispatchMode) ?? 'dynamic'}
                  initialGroupAssignments={(tournament.board_group_assignments ?? {}) as Record<number, number>}
                />
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

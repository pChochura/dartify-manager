import { createClient } from '@/lib/supabase/server';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TournamentQRCodeCard } from '@/features/sharing/TournamentQRCodeCard';
import { BracketPreview } from '@/components/BracketPreview';
import { ManualPlayerManager } from '@/features/roster-manager/ManualPlayerManager';
import { TournamentStatusControls } from '@/features/tournament-lifecycle/TournamentStatusControls';
import { TournamentPerspectiveView } from '@/features/tournament-view/TournamentPerspectiveView';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { getTournamentStatusTone, StatusBadge } from '@/components/StatusBadge';
import { findTournamentById, findTournamentDivisions, loadTournamentLiveData, loadArchivedPlayers } from '@/infrastructure/supabase/read-models/tournament-views';
import { createDefaultTournamentPhases, parseTournamentPhases, resolvePhaseSemanticName, type TournamentPhaseFormat } from '@/domain/tournament/phases';
import { parseRegistrationFieldsJson } from '@/domain/tournament/registration-fields';
import { resolveDivisionSemanticKey } from '@/domain/tournament/divisions';
import { calculateStructurePreview } from '@/domain/tournament/structure-preview';
import { formatEstimatedTimeDisplay } from '@/domain/tournament/remaining-time';
import { 
  Tv, 
  Target, 
  Layers, 
  Flame,
  Globe,
  Lock,
  Clock,
  Calendar,
} from '@/components/icons';
import { TournamentPasswordInfoBox } from '@/features/tournament-details/TournamentPasswordInfoBox';
import { DivisionSwitcherBar } from '@/features/tournament-divisions/DivisionSwitcherBar';

interface TournamentDetailPageProps {
  params: {
    id: string;
  };
}

export default async function TournamentDetailPage({ params }: TournamentDetailPageProps) {
  const { id } = params;
  const t = await getTranslations('Tournament');

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login');
  }

  const tournament = await findTournamentById(supabase, id);
  if (!tournament) {
    notFound();
  }

  if (tournament.deleted_at) {
    redirect('/dashboard');
  }

  const { players: playersList, boards: boardsList, matches: matchesList } = await loadTournamentLiveData(
    supabase,
    tournament
  );

  const archivedPlayersList = await loadArchivedPlayers(supabase, tournament.id);

  const rootTournamentId = tournament.parent_tournament_id || tournament.id;
  const divisionsList = await findTournamentDivisions(supabase, tournament);
  const maxBoard = (boardsList || []).reduce((max, b) => Math.max(max, b.board_number), 0);
  const totalVenueBoards = Math.max(maxBoard, tournament.boards_count, 4);

  const isOpen = tournament.status === 'open';
  const tournamentPhases = parseTournamentPhases(tournament.phases);
  const configuredPhases = tournamentPhases.length
    ? tournamentPhases
    : createDefaultTournamentPhases(
      isOpen ? tournament.bracket_type as TournamentPhaseFormat : 'single_elimination',
      tournament.max_players
    );

  const projectedDuration = calculateStructurePreview({
    playerCount: Math.max(2, tournament.max_players || playersList.length || 2),
    boardsCount: Math.max(1, boardsList.length),
    phases: configuredPhases,
    baseGameMode: tournament.game_mode || '501',
    baseLegsToWin: tournament.legs_to_win || 2,
  });
  const dashboardEstimatedTimeString = formatEstimatedTimeDisplay(projectedDuration.pacing.estimatedMinutes);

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

  const getModeLabel = (mode: string) => {
    switch (mode) {
      case '501': return t('modes.501');
      case '301': return t('modes.301');
      case '701': return t('modes.701');
      case 'cricket': return t('modes.cricket');
      default: return mode;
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

  const getBoardStatusLabel = (status: string) => {
    switch (status) {
      case 'idle': return t('boardStatus.idle');
      case 'active': return t('boardStatus.active');
      case 'completed': return t('boardStatus.completed');
      default: return status;
    }
  };

  return (
    <AppFrame>
      <AppHeader
        context={tournament.name}
        backHref="/dashboard"
        backLabel={t('backToDashboard')}
        showPlayerNav={false}
        isAuthenticated={true}
      >
        <Button asChild variant="outline" size="sm" className="h-9 rounded-xl border-border/60 px-3 text-xs gap-1.5">
          <Link href={`/tv/${tournament.id}`} target="_blank">
            <Tv className="size-4" />
            <span className="hidden sm:inline">{t('tvView')}</span>
          </Link>
        </Button>
      </AppHeader>

      {/* Main Content */}
      <PageContainer className="gap-8 py-8 md:py-10">
        {/* Divisions / Categories Switcher Strip */}
        <DivisionSwitcherBar
          currentTournamentId={tournament.id}
          rootTournamentId={rootTournamentId}
          divisions={divisionsList}
          totalVenueBoards={totalVenueBoards}
        />

        {/* Header Command Bar */}
        <TournamentStatusControls
          tournamentId={tournament.id}
          tournamentName={tournament.name}
          status={tournament.status}
          playerCount={playersList.length}
          players={playersList}
          bracketType={tournament.bracket_type}
          phases={tournament.phases}
          boardsCount={boardsList.length}
          legsToWin={tournament.legs_to_win}
          gameMode={tournament.game_mode}
          matches={matchesList}
        >
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                tone={getTournamentStatusTone(tournament.status)}
                live={tournament.status === 'in_progress'}
              >
                {tournament.status === 'open'
                  ? t('status.open')
                  : tournament.status === 'in_progress'
                  ? t('status.in_progress')
                  : tournament.status === 'completed'
                  ? t('status.completed')
                  : tournament.status}
              </StatusBadge>
              <span className="font-mono text-xs text-muted-foreground">/{tournament.public_slug}</span>
              {tournament.division_name && (
                <Badge variant="outline" className="text-xs font-semibold px-2 py-0.5 rounded-lg border-primary/30 bg-primary/10 text-primary">
                  {(() => {
                    const key = resolveDivisionSemanticKey(tournament.division_name);
                    if (key === 'open') return t('divisions.divisionOpen');
                    if (key === 'women') return t('divisions.divisionWomen');
                    if (key === 'juniors') return t('divisions.divisionJuniors');
                    if (key === 'lucky_loser') return t('divisions.divisionLuckyLoser');
                    return tournament.division_name;
                  })()}
                </Badge>
              )}
              {tournament.is_consolation && (
                <Badge variant="outline" className="text-xs font-semibold px-2 py-0.5 rounded-lg border-amber-500/30 bg-amber-500/10 text-amber-400">
                  {t('divisions.consolationBadge')}
                </Badge>
              )}
              {tournament.is_private && (
                <Badge variant="outline" className="text-xs border-amber-500/30 bg-amber-500/10 text-amber-400 gap-1 rounded-lg">
                  <Lock className="size-3" />
                  <span>{t('visibilityPrivate')}</span>
                </Badge>
              )}
            </div>
            <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">{tournament.name}</h1>
          </div>
        </TournamentStatusControls>

        {!isOpen ? (
          <TournamentPerspectiveView
            tournament={tournament}
            initialBoards={boardsList}
            initialMatches={matchesList}
            players={playersList}
            archivedPlayers={archivedPlayersList}
            configuredPhases={configuredPhases}
          />
        ) : (
          /* 2-Column Layout: Setup Details & Live QR Code */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Config, Boards & Players Lobby (7 cols) */}
            <div className="lg:col-span-7 flex flex-col gap-8">
              {/* Tournament Parameters - Divided Card */}
              <div className="rounded-2xl border border-border/40 bg-card/10 backdrop-blur-[2px] overflow-hidden shadow-xs flex flex-col">
                <div className="p-5 border-b border-border/40 bg-muted/5 flex items-center justify-between">
                  <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                    <Target className="size-4 text-muted-foreground" />
                    <span>{t('overview')}</span>
                  </h2>
                  {!tournament.starts_at && (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-card border border-border/50 text-xs font-semibold shadow-2xs">
                      <Clock className="size-3.5 text-primary shrink-0" />
                      <span className="text-muted-foreground font-sans">{t('bracketSimulation.metrics.time')}:</span>
                      <span className="font-mono font-bold text-foreground">{dashboardEstimatedTimeString}</span>
                    </div>
                  )}
                </div>

                {/* Schedule & Timing Strip */}
                {tournament.starts_at && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border/40 border-b border-border/40 bg-card/25">
                    {/* Planned Start */}
                    <div className="p-3.5 sm:p-4 flex flex-col gap-1.5 transition-colors hover:bg-card/20 min-w-0">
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
                    <div className="p-3.5 sm:p-4 flex flex-col gap-1.5 transition-colors hover:bg-card/20 min-w-0">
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

                    {/* Estimated Duration */}
                    <div className="p-3.5 sm:p-4 flex flex-col gap-1.5 transition-colors hover:bg-card/20 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Clock className="size-3.5 text-primary shrink-0" />
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                          {t('tileEstDuration')}
                        </span>
                      </div>
                      <div className="flex items-baseline">
                        <span className="font-mono text-sm sm:text-base font-bold text-foreground whitespace-nowrap">
                          {dashboardEstimatedTimeString}
                        </span>
                      </div>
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
                  boardsCount={boardsList.length}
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
                      <span>{t('boardsListTitle', { count: boardsList.length })}</span>
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {t('boardsListSubtitle')}
                    </p>
                  </div>
                  <Badge variant="outline" className="font-mono text-xs rounded-md border-border/40 bg-muted/30 text-muted-foreground">
                    {t('boardsActiveBadge', { count: boardsList.length })}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4">
                  {boardsList.map((board, index) => {
                    const total = boardsList.length;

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

              {/* Players Waiting Lobby & Manual Management */}
              <ManualPlayerManager
                tournamentId={tournament.id}
                players={playersList}
                archivedPlayers={archivedPlayersList}
                maxPlayers={tournament.max_players}
                isOpen={isOpen}
                tournamentStatus={tournament.status}
                registrationFields={parseRegistrationFieldsJson(tournament.registration_fields)}
              />
            </div>

            {/* Right Column: Live QR Code & Poster Generator + Tournament Password Info Box (5 cols) */}
            <div className="lg:col-span-5 sticky top-24 flex flex-col gap-6">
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
        )}
      </PageContainer>
    </AppFrame>
  );
}

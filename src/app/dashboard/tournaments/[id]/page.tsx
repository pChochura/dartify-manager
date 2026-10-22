import { createClient } from '@/lib/supabase/server';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TournamentDraftProvider } from '@/features/tournament-lifecycle/TournamentDraftContext';
import { TournamentStatusControls } from '@/features/tournament-lifecycle/TournamentStatusControls';
import { TournamentPerspectiveView } from '@/features/tournament-view/TournamentPerspectiveView';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { getTournamentStatusTone, StatusBadge } from '@/components/StatusBadge';
import {
  findTournamentById,
  findTournamentDivisions,
  loadTournamentLiveData,
  loadArchivedPlayers,
  loadAllocatedBoardsForOrganizer,
  loadOrganizerVenueProfile,
} from '@/infrastructure/supabase/read-models/tournament-views';
import {
  createDefaultTournamentPhases,
  parseTournamentPhases,
  type TournamentPhaseFormat,
} from '@/domain/tournament/phases';
import { resolveDivisionSemanticKey } from '@/domain/tournament/divisions';
import { Tv, Lock, Building2, Calendar, MapPin, Users } from '@/components/icons';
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

  const [
    { players: playersList, boards: boardsList, matches: matchesList },
    archivedPlayersList,
    allocatedBoards,
    divisionsList,
    organizerProfile,
  ] = await Promise.all([
    loadTournamentLiveData(supabase, tournament),
    loadArchivedPlayers(supabase, tournament.id),
    loadAllocatedBoardsForOrganizer(supabase, user.id, tournament.id),
    findTournamentDivisions(supabase, tournament),
    loadOrganizerVenueProfile(supabase, tournament.organizer_id),
  ]);

  const locale = await getLocale();
  const tJoin = await getTranslations('PlayerJoin');
  const dateFormatter = new Intl.DateTimeFormat(locale === 'pl' ? 'pl-PL' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const startsFormatted = tournament.starts_at
    ? dateFormatter.format(new Date(tournament.starts_at))
    : null;
  const venueName = organizerProfile?.venue_name || organizerProfile?.full_name || null;
  const venueAddress = organizerProfile?.address || null;

  const rootTournamentId = tournament.parent_tournament_id || tournament.id;
  const maxBoard = (boardsList || []).reduce((max, b) => Math.max(max, b.board_number), 0);
  const totalVenueBoards = Math.max(maxBoard, tournament.boards_count, 4);

  const isOpen = tournament.status === 'open';
  const tournamentPhases = parseTournamentPhases(tournament.phases);
  const configuredPhases = tournamentPhases.length
    ? tournamentPhases
    : createDefaultTournamentPhases(
        isOpen ? (tournament.bracket_type as TournamentPhaseFormat) : 'single_elimination',
        tournament.max_players
      );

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
          allocatedBoards={allocatedBoards}
        />

        {/* Coordinated Draft & Perspective Environment */}
        <TournamentDraftProvider
          tournamentId={tournament.id}
          tournamentStatus={tournament.status}
          bracketType={tournament.bracket_type}
          phases={tournament.phases}
          initialPlayers={playersList}
        >
          {/* Header Command Bar */}
          <TournamentStatusControls
            tournamentId={tournament.id}
            tournamentName={tournament.name}
            status={tournament.status}
            startsAt={tournament.starts_at}
            playerCount={playersList.length}
            players={playersList}
            bracketType={tournament.bracket_type}
            phases={tournament.phases}
            boardsCount={boardsList.length}
            legsToWin={tournament.legs_to_win}
            gameMode={tournament.game_mode}
            matches={matchesList}
          >
            <div className="flex min-w-0 flex-col gap-2.5">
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
                {tournament.is_private && (
                  <Badge variant="outline" className="text-xs border-amber-500/30 bg-amber-500/10 text-amber-400 gap-1.5 px-2.5 py-0.5 rounded-lg font-mono inline-flex items-center shrink-0">
                    <Lock className="size-3 shrink-0" />
                    <span className="whitespace-nowrap">{t('visibilityPrivate')}</span>
                  </Badge>
                )}
              </div>

              <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl text-foreground">
                {tournament.name}
              </h1>

              {/* Unified secondary metadata stack */}
              <div className="flex flex-col gap-2 min-w-0">
                {(venueName || venueAddress) && (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                    {venueName && (
                      <span className="flex items-center gap-1.5 font-medium text-foreground/90 truncate shrink-0">
                        <Building2 className="size-3.5 text-primary shrink-0" />
                        <span className="truncate">{venueName}</span>
                      </span>
                    )}
                    {venueName && venueAddress && <span className="text-border/60 select-none">•</span>}
                    {venueAddress && (
                      <span className="flex items-center gap-1 truncate text-muted-foreground min-w-0">
                        <MapPin className="size-3 text-muted-foreground shrink-0" />
                        <span className="truncate">{venueAddress}</span>
                      </span>
                    )}
                  </div>
                )}

                {startsFormatted ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-foreground/85 font-mono font-medium">
                    <Calendar className="size-3.5 text-muted-foreground/70 shrink-0" />
                    <span>
                      {tournament.status === 'open'
                        ? t('scheduledShortBadge', { date: startsFormatted })
                        : startsFormatted}
                    </span>
                  </span>
                ) : null}

                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                  <Users className="size-3.5 text-muted-foreground/70 shrink-0" />
                  <span>
                    {tJoin('livePlayersCount', {
                      count: playersList.length,
                      max: tournament.max_players,
                    })}
                  </span>
                </span>
              </div>
            </div>
          </TournamentStatusControls>

          {/* Unified Perspective Views (Tabs) */}
          <TournamentPerspectiveView
            tournament={tournament}
            initialBoards={boardsList}
            initialMatches={matchesList}
            players={playersList}
            archivedPlayers={archivedPlayersList}
            configuredPhases={configuredPhases}
          />
        </TournamentDraftProvider>
      </PageContainer>
    </AppFrame>
  );
}

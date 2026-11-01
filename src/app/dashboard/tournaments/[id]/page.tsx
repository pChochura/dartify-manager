import { createClient } from '@/lib/supabase/server';
import { notFound, redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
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
} from '@/infrastructure/supabase/read-models/tournament-views';
import {
  createDefaultTournamentPhases,
  parseTournamentPhases,
  type TournamentPhaseFormat,
} from '@/domain/tournament/phases';
import { resolveDivisionSemanticKey } from '@/domain/tournament/divisions';
import { parseDraftGenerationMode, type DraftGenerationMode } from '@/domain/tournament/seeding';
import { Tv } from '@/components/icons';
import { DivisionSwitcherBar } from '@/features/tournament-divisions/DivisionSwitcherBar';
import { TournamentVisibilityBadgeToggle } from '@/features/tournament-details/TournamentVisibilityBadgeToggle';
import { TournamentSlugBadge } from '@/components/TournamentSlugBadge';
import { LiveTournamentDashboard } from '@/features/tournament-live/LiveTournamentDashboard';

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
  ] = await Promise.all([
    loadTournamentLiveData(supabase, tournament),
    loadArchivedPlayers(supabase, tournament.id),
    loadAllocatedBoardsForOrganizer(supabase, user.id, tournament.id),
    findTournamentDivisions(supabase, tournament),
  ]);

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

  const cookieStore = cookies();
  const savedDraftModeCookie = cookieStore.get(`dartify_draft_mode_${tournament.id}`)?.value;
  const initialDraftMode: DraftGenerationMode = parseDraftGenerationMode(savedDraftModeCookie) ?? 'seeded';

  if (tournament.status === 'in_progress') {
    return (
      <LiveTournamentDashboard
        tournament={tournament}
        divisions={divisionsList}
        initialBoards={boardsList}
        initialMatches={matchesList}
        initialPlayers={playersList}
        archivedPlayers={archivedPlayersList}
        configuredPhases={configuredPhases}
      />
    );
  }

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
      <PageContainer className={tournament.status === 'in_progress' ? 'gap-4 py-4 md:py-5' : 'gap-8 py-8 md:py-10'}>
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
          teamFormat={(tournament.team_format as 'singles' | 'doubles') ?? 'singles'}
          initialDraftMode={initialDraftMode}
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
            teamFormat={(tournament.team_format as 'singles' | 'doubles') ?? 'singles'}
            matches={matchesList}
          >
            <div className={tournament.status === 'in_progress' ? 'flex min-w-0 flex-col gap-1.5' : 'flex min-w-0 flex-col gap-2.5'}>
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
                <TournamentVisibilityBadgeToggle
                  tournamentId={tournament.id}
                  isPrivate={Boolean(tournament.is_private)}
                />
              </div>

              <h1 className={tournament.status === 'in_progress' ? 'break-words text-lg font-bold tracking-tight sm:text-xl text-foreground' : 'break-words text-2xl font-bold tracking-tight sm:text-3xl text-foreground'}>
                {tournament.name}
              </h1>

              {tournament.public_slug && (
                <div className="flex items-center gap-2 flex-wrap pt-0.5">
                  <TournamentSlugBadge
                    slug={tournament.public_slug}
                    tournamentName={tournament.name}
                    showShareButton={true}
                    shareType="join"
                  />
                </div>
              )}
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

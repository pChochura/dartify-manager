import { createClient } from '@/lib/supabase/server';
import {
  findTournamentById,
  findTournamentDivisions,
  loadAllocatedBoardsForOrganizer,
  loadTournamentBoards,
  loadTournamentMatchesStatusSummary,
} from '@/infrastructure/supabase/read-models/tournament-views';
import {
  createSupabaseLeagueRepository,
  createSupabaseLeagueSeasonRepository,
} from '@/infrastructure/supabase/league-repositories';
import { createSupabaseClubRepository } from '@/infrastructure/supabase/club-repositories';
import type { LeagueWithSeasonsOption } from '@/components/TournamentLeagueSelector';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { EditTournamentClient } from './EditTournamentClient';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { Lock } from '@/components/icons';

interface EditTournamentPageProps {
  params: {
    id: string;
  };
  searchParams?: {
    cloned?: string;
    sourceName?: string;
  };
}

export default async function EditTournamentPage({ params, searchParams }: EditTournamentPageProps) {
  const { id } = params;
  const t = await getTranslations('Tournament');
  const tCommon = await getTranslations('Common');

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login');
  }

  const tournament = await findTournamentById(supabase, id);
  if (!tournament) {
    notFound();
  }

  // Ensure only the organizer can edit
  if (tournament.organizer_id !== user.id) {
    redirect('/dashboard');
  }

  let clonedFromName: string | null = null;
  if (tournament.cloned_from_id) {
    const sourceTournament = await findTournamentById(supabase, tournament.cloned_from_id);
    clonedFromName = sourceTournament?.name ?? null;
  }
  if (!clonedFromName && searchParams?.sourceName) {
    clonedFromName = searchParams.sourceName;
  }

  const isClone = Boolean(tournament.cloned_from_id || searchParams?.cloned === 'true');

  const isLive = tournament.status === 'in_progress';
  const isEditable = tournament.status === 'open' || isLive;

  let hasPlayedMatches = false;
  let currentPhaseIndex = 0;
  if (isLive) {
    const summary = await loadTournamentMatchesStatusSummary(supabase, tournament.id);
    hasPlayedMatches = summary.hasPlayedMatches;
    currentPhaseIndex = summary.currentPhaseIndex;
  }

  // Load existing boards of this tournament via read-model
  const currentBoards = await loadTournamentBoards(supabase, tournament.id);
  const currentBoardNumbers = currentBoards.length > 0
    ? currentBoards.map((b) => b.board_number)
    : Array.from({ length: tournament.boards_count }, (_, i) => i + 1);

  const venueBoardsCount = Number(user.user_metadata?.default_boards_count) || 4;

  // Load allocated boards from OTHER active tournaments via read-model
  const allocatedBoards = await loadAllocatedBoardsForOrganizer(supabase, user.id, tournament.id);

  // Load umbrella divisions via read-model
  const divisions = await findTournamentDivisions(supabase, tournament);

  // Load leagues & seasons for affiliation
  const leagueRepo = createSupabaseLeagueRepository(supabase);
  const seasonRepo = createSupabaseLeagueSeasonRepository(supabase);
  const myLeagues = await leagueRepo.listByOrganizer(user.id);
  const myClubs = await createSupabaseClubRepository(supabase).listByOwner(user.id);
  const leaguesWithSeasons: LeagueWithSeasonsOption[] = await Promise.all(
    myLeagues.map(async (league) => {
      const seasons = await seasonRepo.listByLeague(league.id);
      return { league, seasons };
    })
  );

  return (
    <AppFrame>
      <AppHeader
        context={tournament.name}
        backHref={`/dashboard/tournaments/${tournament.id}`}
        backLabel={tCommon('back')}
        showPlayerNav={false}
        isAuthenticated={true}
      />

      {/* Main Content - Unboxed layout matching tournament creation screen */}
      <PageContainer width="max-w-6xl" className="py-6 sm:py-8">
        {!isEditable ? (
          <div className="border border-border/50 bg-card/25 backdrop-blur-[2px] rounded-2xl p-8 text-center flex flex-col items-center gap-4">
            <Lock className="size-12 text-muted-foreground mb-1" />
            <div className="flex flex-col gap-1.5 max-w-md">
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                {t('editLockedTitle')}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t('editLockedDesc')}
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="rounded-xl mt-2 font-semibold enabled:active:scale-[0.97]">
              <Link href={`/dashboard/tournaments/${tournament.id}`}>
                {tCommon('back')}
              </Link>
            </Button>
          </div>
        ) : (
          <EditTournamentClient
            tournament={tournament}
            initialBoardNumbers={currentBoardNumbers}
            venueBoardsCount={venueBoardsCount}
            allocatedBoards={allocatedBoards}
            divisions={divisions}
            isLive={isLive}
            hasPlayedMatches={hasPlayedMatches}
            currentPhaseIndex={currentPhaseIndex}
            leaguesWithSeasons={leaguesWithSeasons}
            clubs={myClubs.map(({ club }) => club)}
            isClone={isClone}
            clonedFromName={clonedFromName}
          />
        )}
      </PageContainer>
    </AppFrame>
  );
}

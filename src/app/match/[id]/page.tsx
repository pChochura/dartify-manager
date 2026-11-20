export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadScorerView } from '@/infrastructure/supabase/read-models/match-views';
import { MatchScorerPageClient } from '@/features/match-scorer/MatchScorerPageClient';
import { PublicMatchView } from '@/features/match-details/PublicMatchView';
import { Button } from '@/components/ui/button';
import { AppFrame, AppHeader } from '@/components/AppLayout';
import { Smartphone, ArrowLeft } from '@/components/icons';
import { createTournamentAuthToken } from '@/domain/tournament/password';
import { tournamentAuthCookie } from '@/app/match/actions';

  interface MatchPageProps {
  params: {
    id: string;
  };
  searchParams?: {
    from?: string;
    returnUrl?: string;
    scorer?: string;
    player?: string;
  };
}

export default async function MatchScorerPage({ params, searchParams }: MatchPageProps) {
  const matchId = params.id;
  const backHref = searchParams?.from || searchParams?.returnUrl;
  const t = await getTranslations('MatchScorer');
  const supabase = createClient();

  const view = await loadScorerView(supabase, matchId);
  if (view.status === 'tournament_not_found') notFound();

  if (view.status === 'match_not_found') {
    return (
      <AppFrame>
        <AppHeader context={t('title')} showPlayerNav={false} />

        <main className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs p-8 text-center flex flex-col items-center">
            <Smartphone className="size-12 text-muted-foreground mb-4" />
            <h1 className="text-2xl font-bold tracking-tight mb-2 text-foreground">
              {t('matchNotFound')}
            </h1>
            <p className="text-sm text-muted-foreground max-w-sm mb-6 leading-relaxed">
              {t('matchNotFoundDesc')}
            </p>
            <Button asChild className="rounded-xl h-11 px-5 font-bold gap-2">
              <Link href={backHref || "/scorer"}>
                <ArrowLeft className="size-4 rtl:-scale-x-100" />
                <span>{t('returnToHub')}</span>
              </Link>
            </Button>
          </div>
        </main>
      </AppFrame>
    );
  }

  const {
    match,
    tournament,
    player1,
    player2,
    referee,
    throws,
    tournamentMatches,
    tournamentPlayers,
    tournamentBoards,
  } = view.context;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isOrganizer = Boolean(user && user.id === tournament.organizer_id);

  // Check if logged-in user is an active participant or referee in this match
  const isParticipantUser = Boolean(
    user &&
      (user.id === player1?.user_id ||
        user.id === player2?.user_id ||
        user.id === player1?.team_player1_user_id ||
        user.id === player1?.team_player2_user_id ||
        user.id === player2?.team_player1_user_id ||
        user.id === player2?.team_player2_user_id ||
        user.id === referee?.user_id)
  );

  // Check if player query param matches an active participant
  const queryPlayerId = searchParams?.player;
  const isParticipantByQuery = Boolean(
    queryPlayerId &&
      (queryPlayerId === match.player1_id ||
        queryPlayerId === match.player2_id ||
        queryPlayerId === match.referee_id)
  );

  const expectedToken = createTournamentAuthToken(tournament.id, tournament.password);
  const cookieStore = cookies();
  const cookieAuthToken = cookieStore.get(tournamentAuthCookie(tournament.id))?.value;
  const isCookieAuthorized = Boolean(cookieAuthToken) && cookieAuthToken === expectedToken;
  const isInitiallyAuthorized =
    !tournament.password ||
    isOrganizer ||
    isParticipantUser ||
    isParticipantByQuery ||
    isCookieAuthorized;

  const isParticipant = isParticipantUser || isParticipantByQuery;
  const resolvedParticipantPlayerId =
    (user && (user.id === player1?.user_id || user.id === player1?.team_player1_user_id || user.id === player1?.team_player2_user_id) && player1?.id) ||
    (user && (user.id === player2?.user_id || user.id === player2?.team_player1_user_id || user.id === player2?.team_player2_user_id) && player2?.id) ||
    (user && user.id === referee?.user_id && referee?.id) ||
    queryPlayerId ||
    null;

  const isCompleted = match.status === 'completed' || match.status === 'walkover';
  const showScorerExplicitly = searchParams?.scorer === 'true';

  if (isCompleted && !showScorerExplicitly) {
    return (
      <PublicMatchView
        match={match}
        tournament={tournament}
        player1={player1}
        player2={player2}
        referee={referee}
        board={view.board}
        throws={throws}
        backHref={backHref}
      />
    );
  }

  return (
    <MatchScorerPageClient
      initialMatch={match}
      tournament={tournament}
      player1={player1}
      player2={player2}
      referee={referee}
      board={view.board}
      initialThrows={throws}
      tournamentMatches={tournamentMatches}
      tournamentPlayers={tournamentPlayers}
      tournamentBoards={tournamentBoards}
      backHref={backHref}
      returnHref={backHref}
      isInitiallyAuthorized={isInitiallyAuthorized}
      isOrganizer={isOrganizer}
      isParticipant={isParticipant}
      participantPlayerId={resolvedParticipantPlayerId}
    />
  );
}

import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Target, ArrowLeft } from '@/components/icons';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { AppFrame, AppHeader } from '@/components/AppLayout';
import { loadBoardStationView } from '@/infrastructure/supabase/read-models/match-views';
import { BoardPanelClient } from '@/features/board-station/BoardPanelClient';
import { createTournamentAuthToken } from '@/domain/tournament/password';
import { tournamentAuthCookie } from '@/app/match/actions';

interface BoardPageProps {
  params: {
    id: string;
  };
  searchParams?: {
    key?: string;
  };
}

export default async function BoardStationPage({ params, searchParams }: BoardPageProps) {
  const boardId = params.id;
  const t = await getTranslations('Tournament.boardPanel');
  const supabase = createClient();

  const view = await loadBoardStationView(supabase, boardId);
  if (view.status === 'tournament_not_found') notFound();

  if (view.status === 'board_not_found') {
    return (
      <AppFrame>
        <AppHeader
          context={t('boardNotFound')}
          showPlayerNav={false}
          backHref="/"
          backLabel={t('returnHome')}
        />

        <main className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs p-8 text-center flex flex-col items-center">
            <Target className="size-12 text-muted-foreground mb-4" />
            <h1 className="text-2xl font-bold tracking-tight mb-2 text-foreground">{t('boardNotFound')}</h1>
            <p className="text-sm text-muted-foreground max-w-sm mb-6 leading-relaxed">
              {t('boardNotFoundDesc')}
            </p>
            <Button asChild className="rounded-xl h-11 px-5 font-bold gap-2">
              <Link href="/">
                <ArrowLeft className="size-4 rtl:-scale-x-100" />
                <span>{t('returnHome')}</span>
              </Link>
            </Button>
          </div>
        </main>
      </AppFrame>
    );
  }

  const { board, tournament, match: currentMatch, player1, player2, referee, throws: initialThrows } = view;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isOrganizer = Boolean(user && user.id === tournament.organizer_id);

  // Verify tournament session from pre-authorized URL key, organizer, or remembered auth cookie
  const expectedToken = createTournamentAuthToken(tournament.id, tournament.password);
  const cookieStore = cookies();
  const cookieAuthToken = cookieStore.get(tournamentAuthCookie(tournament.id))?.value;
  const isCookieAuthorized = Boolean(cookieAuthToken) && cookieAuthToken === expectedToken;
  const isKeyAuthorized = Boolean(searchParams?.key) && searchParams?.key === expectedToken;
  const isInitiallyAuthorized =
    !tournament.password || isOrganizer || isKeyAuthorized || isCookieAuthorized;

  // Sanitize board object so secret pin and session token are never exposed in client props
  const sanitizedBoard = {
    ...board,
    pin: null,
    pin_session_token: null,
  };

  return (
    <BoardPanelClient
      key={`${board.id}_${currentMatch?.id || 'idle'}`}
      initialBoard={sanitizedBoard}
      tournament={tournament}
      initialMatch={currentMatch}
      initialPlayer1={player1}
      initialPlayer2={player2}
      initialReferee={referee}
      initialThrows={initialThrows}
      tournamentMatches={view.tournamentMatches}
      tournamentPlayers={view.tournamentPlayers}
      tournamentBoards={view.tournamentBoards}
      isInitiallyAuthorized={isInitiallyAuthorized}
      isOrganizer={isOrganizer}
    />
  );
}

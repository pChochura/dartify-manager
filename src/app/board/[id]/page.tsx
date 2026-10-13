import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Target, ArrowLeft } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { AppFrame, AppHeader, BrandLink } from '@/components/AppLayout';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { loadBoardStationView } from '@/infrastructure/supabase/read-models/match-views';
import { BoardPanelClient } from '@/features/board-station/BoardPanelClient';

interface BoardPageProps {
  params: {
    id: string;
  };
}

export default async function BoardStationPage({ params }: BoardPageProps) {
  const boardId = params.id;
  const t = await getTranslations('Tournament.boardPanel');
  const tCommon = await getTranslations('Common');
  const supabase = createClient();

  const view = await loadBoardStationView(supabase, boardId);
  if (view.status === 'tournament_not_found') notFound();

  if (view.status === 'board_not_found') {
    return (
      <AppFrame>
        <AppHeader
          brand={<BrandLink label={tCommon('appName')} icon={<Target className="size-4" />} />}
          context={t('boardNotFound')}
        >
          <LanguageSwitcher />
        </AppHeader>

        <main className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs p-8 text-center flex flex-col items-center">
            <div className="size-14 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-center text-destructive mb-4">
              <Target className="size-7" />
            </div>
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

  // Verify session token from HTTP-only cookie
  const sessionCookie = cookies().get(`dartify_board_session_${boardId}`)?.value;
  const isSessionValid = Boolean(
    sessionCookie &&
    board.pin_session_token &&
    sessionCookie === board.pin_session_token
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isOrganizer = Boolean(user && user.id === tournament.organizer_id);

  // Sanitize board object so secret pin and session token are never exposed in client props
  const sanitizedBoard = {
    ...board,
    pin: null,
    pin_session_token: null,
  };

  return (
    <BoardPanelClient
      initialBoard={sanitizedBoard}
      tournament={tournament}
      initialMatch={currentMatch}
      initialPlayer1={player1}
      initialPlayer2={player2}
      initialReferee={referee}
      initialThrows={initialThrows}
      isInitiallyUnlocked={isSessionValid}
      initialPinVersion={board.pin_version || 1}
      isOrganizer={isOrganizer}
    />
  );
}

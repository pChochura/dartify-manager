import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Target, ArrowLeft } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { ThrowRow } from '@/app/match/actions';
import { BoardPanelClient } from '@/features/board-station/BoardPanelClient';

interface BoardPageProps {
  params: {
    id: string;
  };
}

export default async function BoardStationPage({ params }: BoardPageProps) {
  const boardId = params.id;
  const t = await getTranslations('Tournament.boardPanel');
  const supabase = createClient();

  // 1. Fetch board
  const { data: board, error: boardError } = await supabase
    .from('boards')
    .select('*')
    .eq('id', boardId)
    .single();

  if (boardError || !board) {
    return (
      <div className="min-h-[100dvh] bg-background text-foreground flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-3xl bg-destructive/10 border border-destructive/20 flex items-center justify-center text-destructive mb-4">
          <Target className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight mb-2">{t('boardNotFound')}</h1>
        <p className="text-sm text-muted-foreground max-w-sm mb-6 leading-relaxed">
          {t('boardNotFoundDesc')}
        </p>
        <Button asChild className="rounded-xl">
          <Link href="/" className="flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            <span>{t('returnHome')}</span>
          </Link>
        </Button>
      </div>
    );
  }

  // 2. Fetch tournament
  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', board.tournament_id)
    .single();

  if (tournError || !tournament) {
    notFound();
  }

  // 3. Verify session token from HTTP-only cookie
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

  // 4. Fetch current match if assigned
  let currentMatch = null;
  if (board.current_match_id) {
    const { data: matchData } = await supabase
      .from('matches')
      .select('*')
      .eq('id', board.current_match_id)
      .single();
    currentMatch = matchData;
  }

  if (!currentMatch) {
    const { data: fallbackMatch } = await supabase
      .from('matches')
      .select('*')
      .eq('board_id', board.id)
      .in('status', ['calling', 'in_progress'])
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    currentMatch = fallbackMatch;
  }

  // 5. Fetch players
  let player1 = null;
  let player2 = null;
  if (currentMatch) {
    const playerIds = [currentMatch.player1_id, currentMatch.player2_id].filter(
      Boolean
    ) as string[];
    if (playerIds.length > 0) {
      const { data: players } = await supabase
        .from('players')
        .select('*')
        .in('id', playerIds);

      player1 = players?.find((p) => p.id === currentMatch.player1_id) || null;
      player2 = players?.find((p) => p.id === currentMatch.player2_id) || null;
    }
  }

  // 6. Fetch throws history
  let initialThrows: ThrowRow[] = [];
  if (currentMatch) {
    const { data: throwsData } = await supabase
      .from('throws')
      .select('*')
      .eq('match_id', currentMatch.id)
      .order('created_at', { ascending: false });
    initialThrows = throwsData || [];
  }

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
      initialThrows={initialThrows}
      isInitiallyUnlocked={isSessionValid}
      initialPinVersion={board.pin_version || 1}
      isOrganizer={isOrganizer}
    />
  );
}

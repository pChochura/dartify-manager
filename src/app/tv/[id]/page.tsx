import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import { TVScoreboardClient } from '@/features/tv-scoreboard/TVScoreboardClient';
import { assignIdleBoardsToQueuedMatches } from '@/infrastructure/supabase/tournament-engine';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Tv } from 'lucide-react';

interface TVPageProps {
  params: {
    id: string;
  };
}

export default async function TVScoreboardPage({ params }: TVPageProps) {
  const { id } = params;
  const supabase = createClient();
  const t = await getTranslations('TV');

  // Try finding tournament by UUID id first, or fallback to public_slug
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

  let query = supabase.from('tournaments').select('*');
  if (isUuid) {
    query = query.eq('id', id);
  } else {
    query = query.eq('public_slug', id);
  }

  const { data: tournament, error } = await query.maybeSingle();

  if (error || !tournament) {
    return (
      <div className="min-h-screen bg-[#07090e] text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 mb-4">
          <Tv className="w-10 h-10 text-slate-500" />
        </div>
        <h1 className="text-2xl font-bold mb-2">{t('tournamentNotFound')}</h1>
        <p className="text-slate-400 text-sm max-w-sm mb-6">
          {t('tournamentNotFoundDesc')}
        </p>
        <Button asChild variant="outline" className="rounded-xl border-slate-800 bg-slate-900">
          <Link href="/dashboard" className="flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            <span>{t('backToDashboard')}</span>
          </Link>
        </Button>
      </div>
    );
  }

  // Ensure idle boards are assigned to queued playable matches if in progress
  if (tournament.status === 'in_progress') {
    await assignIdleBoardsToQueuedMatches(supabase, tournament.id);
  }

  // Fetch registered players
  const { data: players } = await supabase
    .from('players')
    .select('*')
    .eq('tournament_id', tournament.id)
    .order('created_at', { ascending: true });

  // Fetch venue boards
  let { data: boards } = await supabase
    .from('boards')
    .select('*')
    .eq('tournament_id', tournament.id)
    .order('board_number', { ascending: true });

  // Defensive self-healing for boards if needed
  if ((!boards || boards.length === 0) && tournament.boards_count > 0) {
    const initialBoards = Array.from({ length: tournament.boards_count }, (_, i) => ({
      tournament_id: tournament.id,
      board_number: i + 1,
      status: 'idle',
    }));
    const { data: insertedBoards } = await supabase
      .from('boards')
      .insert(initialBoards)
      .select('*')
      .order('board_number', { ascending: true });
    if (insertedBoards && insertedBoards.length > 0) {
      boards = insertedBoards;
    }
  }

  // Fetch matches
  const { data: matches } = await supabase
    .from('matches')
    .select('*')
    .eq('tournament_id', tournament.id)
    .order('round', { ascending: true })
    .order('match_order', { ascending: true });

  // Fetch active ads for venue sponsor ticker
  const { data: ads } = await supabase
    .from('ads')
    .select('*')
    .or(`tournament_id.eq.${tournament.id},tournament_id.is.null`)
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  return (
    <TVScoreboardClient
      tournament={tournament}
      initialPlayers={players || []}
      initialBoards={boards || []}
      initialMatches={matches || []}
      initialAds={ads || []}
    />
  );
}

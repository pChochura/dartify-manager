import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MatchScorerClient } from '@/features/match-scorer/MatchScorerClient';
import { Button } from '@/components/ui/button';
import { Smartphone, ArrowLeft } from 'lucide-react';

interface MatchPageProps {
  params: {
    id: string;
  };
}

export default async function MatchScorerPage({ params }: MatchPageProps) {
  const matchId = params.id;
  const t = await getTranslations('MatchScorer');
  const supabase = createClient();

  // 1. Fetch match
  const { data: match, error: matchError } = await supabase
    .from('matches')
    .select('*')
    .eq('id', matchId)
    .single();

  if (matchError || !match) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-3xl bg-destructive/10 border border-destructive/20 flex items-center justify-center text-destructive mb-4">
          <Smartphone className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight mb-2">{t('matchNotFound')}</h1>
        <p className="text-sm text-muted-foreground max-w-sm mb-6 leading-relaxed">
          {t('matchNotFoundDesc')}
        </p>
        <Button asChild className="rounded-xl">
          <Link href="/scorer" className="flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            <span>{t('returnToHub')}</span>
          </Link>
        </Button>
      </div>
    );
  }

  // 2. Fetch tournament
  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', match.tournament_id)
    .single();

  if (tournError || !tournament) {
    notFound();
  }

  // 3. Fetch players
  const playerIds = [match.player1_id, match.player2_id].filter(Boolean) as string[];
  const { data: players } = await supabase
    .from('players')
    .select('*')
    .in('id', playerIds);

  const player1 = players?.find((p) => p.id === match.player1_id) || null;
  const player2 = players?.find((p) => p.id === match.player2_id) || null;

  // 4. Fetch board if assigned
  let board = null;
  if (match.board_id) {
    const { data: boardData } = await supabase
      .from('boards')
      .select('*')
      .eq('id', match.board_id)
      .single();
    board = boardData;
  }

  // 5. Fetch throws for this match (history)
  const { data: initialThrows } = await supabase
    .from('throws')
    .select('*')
    .eq('match_id', matchId)
    .order('created_at', { ascending: false });

  return (
    <MatchScorerClient
      initialMatch={match}
      tournament={tournament}
      player1={player1}
      player2={player2}
      board={board}
      initialThrows={initialThrows || []}
    />
  );
}

import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadScorerView } from '@/infrastructure/supabase/read-models/match-views';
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

  const view = await loadScorerView(supabase, matchId);
  if (view.status === 'tournament_not_found') notFound();

  if (view.status === 'match_not_found') {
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

  const { match, tournament, player1, player2, referee, throws } = view.context;

  return (
    <MatchScorerClient
      initialMatch={match}
      tournament={tournament}
      player1={player1}
      player2={player2}
      referee={referee}
      board={view.board}
      initialThrows={throws}
    />
  );
}

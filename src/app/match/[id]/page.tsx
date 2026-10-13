import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadScorerView } from '@/infrastructure/supabase/read-models/match-views';
import { MatchScorerClient } from '@/features/match-scorer/MatchScorerClient';
import { Button } from '@/components/ui/button';
import { AppFrame, AppHeader, BrandLink } from '@/components/AppLayout';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Smartphone, ArrowLeft } from 'lucide-react';

interface MatchPageProps {
  params: {
    id: string;
  };
}

export default async function MatchScorerPage({ params }: MatchPageProps) {
  const matchId = params.id;
  const t = await getTranslations('MatchScorer');
  const tCommon = await getTranslations('Common');
  const supabase = createClient();

  const view = await loadScorerView(supabase, matchId);
  if (view.status === 'tournament_not_found') notFound();

  if (view.status === 'match_not_found') {
    return (
      <AppFrame>
        <AppHeader
          brand={<BrandLink label={tCommon('appName')} icon={<Smartphone className="size-4" />} />}
          context={t('title')}
        >
          <LanguageSwitcher />
        </AppHeader>

        <main className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs p-8 text-center flex flex-col items-center">
            <div className="size-14 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-center text-destructive mb-4">
              <Smartphone className="size-7" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight mb-2 text-foreground">
              {t('matchNotFound')}
            </h1>
            <p className="text-sm text-muted-foreground max-w-sm mb-6 leading-relaxed">
              {t('matchNotFoundDesc')}
            </p>
            <Button asChild className="rounded-xl h-11 px-5 font-bold gap-2">
              <Link href="/scorer">
                <ArrowLeft className="size-4 rtl:-scale-x-100" />
                <span>{t('returnToHub')}</span>
              </Link>
            </Button>
          </div>
        </main>
      </AppFrame>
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

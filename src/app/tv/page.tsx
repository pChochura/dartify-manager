import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TournamentCard } from '@/components/TournamentCard';
import { AppFrame, AppHeader, BrandLink, PageContainer, PageHeading } from '@/components/AppLayout';
import { EmptyState } from '@/components/EmptyState';
import { getTournamentStatusTone, StatusBadge } from '@/components/StatusBadge';
import { 
  Tv, 
  Target, 
  Users, 
  Layers, 
  ArrowRight, 
  Trophy, 
  LayoutDashboard
} from 'lucide-react';
import { TVHubSearchForm } from './TVHubSearchForm';

export default async function TVHubPage() {
  const t = await getTranslations('TV');
  const tTourn = await getTranslations('Tournament');

  const supabase = createClient();

  // Fetch recent tournaments (in_progress, open, completed)
  const { data: tournaments } = await supabase
    .from('tournaments')
    .select('*, players(count)')
    .order('created_at', { ascending: false })
    .limit(24);

  // Prioritize active and open tournaments at the top
  const sortedTournaments = [...(tournaments || [])].sort((a, b) => {
    const statusScore: Record<string, number> = {
      in_progress: 3,
      open: 2,
      completed: 1,
      cancelled: 0,
    };
    const scoreA = statusScore[a.status] || 0;
    const scoreB = statusScore[b.status] || 0;
    if (scoreA !== scoreB) return scoreB - scoreA;
    return new Date(b.created_at || '').getTime() - new Date(a.created_at || '').getTime();
  });

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader
        brand={<BrandLink label="Dartify TV" icon={<Tv className="size-4" />} />}
        context={t('liveScoreboard')}
      >
        <LanguageSwitcher />
        <Button asChild variant="outline" size="sm">
          <Link href="/dashboard">
            <LayoutDashboard className="size-4" />
            <span className="hidden sm:inline">{t('backToDashboard')}</span>
          </Link>
        </Button>
      </AppHeader>

      {/* Main Content Area */}
      <PageContainer>
        {/* Hero banner */}
        <PageHeading
          title={t('hubTitle')}
          description={t('hubSubtitle')}
          actions={
            <TVHubSearchForm placeholder={t('enterSlugPlaceholder')} openText={t('openBoard')} />
          }
        />

        {/* Tournament Cards Grid */}
        <section className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>{t('activeTournaments')}</span>
            </h3>
          </div>

          {sortedTournaments.length === 0 ? (
            <EmptyState
              icon={<Tv className="size-6" />}
              title={t('noActiveTournaments')}
              description={t('noActiveTournamentsDesc')}
              action={
                <Button asChild>
                  <Link href="/dashboard/tournaments/new">{tTourn('createNewTitle')}</Link>
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {sortedTournaments.map((tournament) => {
                const playerCount = (tournament.players as unknown as { count: number }[])?.[0]?.count ?? 0;
                const targetSlug = tournament.public_slug || tournament.id;

                return (
                  <TournamentCard
                    key={tournament.id}
                    title={tournament.name}
                    status={
                      <StatusBadge
                        tone={getTournamentStatusTone(tournament.status)}
                        live={tournament.status === 'in_progress'}
                      >
                        {tournament.status === 'in_progress'
                          ? t('status.in_progress')
                          : tournament.status === 'completed'
                          ? t('status.completed')
                          : t('status.open')}
                      </StatusBadge>
                    }
                    identifier={`/${targetSlug}`}
                    metadata={
                      <>
                        <Badge variant="outline" className="font-normal">
                          <Target className="mr-1.5 size-3.5 text-primary" />
                          {tournament.game_mode}
                        </Badge>
                        <Badge variant="outline" className="font-normal">
                          <Layers className="mr-1.5 size-3.5" />
                          {t('boardsCount', { count: tournament.boards_count })}
                        </Badge>
                        <Badge variant="outline" className="font-normal">
                          <Users className="mr-1.5 size-3.5" />
                          {t('playersCount', { count: playerCount })}
                        </Badge>
                      </>
                    }
                    actions={
                      <Button
                        asChild
                        className="w-full"
                      >
                        <Link href={`/tv/${targetSlug}`}>
                          <span>{t('openBoard')}</span>
                          <ArrowRight className="size-4" />
                        </Link>
                      </Button>
                    }
                  />
                );
              })}
            </div>
          )}
        </section>
      </PageContainer>

    </AppFrame>
  );
}

import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { AppFrame, AppHeader, PageContainer, PageHeading, AppFooter } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { Shield, ArrowRight, Plus } from '@/components/icons';
import { createSupabaseLeagueRepository } from '@/infrastructure/supabase/league-repositories';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Leagues');
  return {
    title: `${t('title')} | Dartify`,
    description: t('subtitle'),
  };
}

export default async function LeaguesDirectoryPage() {
  const t = await getTranslations('Leagues');
  const supabase = createClient();
  const repo = createSupabaseLeagueRepository(supabase);

  const [leagues, { data: { user } }] = await Promise.all([
    repo.listPublicLeagues(),
    supabase.auth.getUser(),
  ]);

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader context={t('title')}>
        {user ? (
          <Button asChild size="sm" className="h-9 rounded-xl font-bold gap-1.5 shadow-xs">
            <Link href="/dashboard?tab=leagues">
              <Plus className="size-4" />
              <span>{t('createLeague')}</span>
            </Link>
          </Button>
        ) : null}
      </AppHeader>

      <PageContainer>
        <PageHeading
          title={t('title')}
          description={t('subtitle')}
        />

        {leagues.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {leagues.map((league) => (
              <Card
                key={league.id}
                className="group flex flex-col justify-between gap-5 p-5 sm:p-6 rounded-2xl border border-border/50 bg-card/40 hover:bg-card/70 transition-all duration-200"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge tone="positive">
                      {league.format === 'circuit' ? t('formatCircuit') : t('formatRoundRobin')}
                    </StatusBadge>
                  </div>

                  <div className="flex flex-col gap-1">
                    <h2 className="text-xl font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
                      {league.name}
                    </h2>
                    {league.description && (
                      <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                        {league.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-border/40">
                  <span className="text-xs text-muted-foreground font-mono">
                    {new Date(league.createdAt).toLocaleDateString()}
                  </span>
                  <Button
                    asChild
                    size="sm"
                    className="h-9 rounded-xl font-semibold gap-1.5 shadow-xs"
                  >
                    <Link href={`/leagues/${league.slug}`}>
                      <span>{t('viewStandings')}</span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Shield className="size-8 text-muted-foreground" />}
            title={t('emptyTitle')}
            description={t('emptyDescription')}
          />
        )}
      </PageContainer>
      <AppFooter />
    </AppFrame>
  );
}

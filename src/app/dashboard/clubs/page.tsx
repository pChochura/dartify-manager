import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeading } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Plus, Users, Clock, Shield, ArrowRight } from '@/components/icons';
import { createSupabaseClubRepository } from '@/infrastructure/supabase/club-repositories';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Clubs');
  return {
    title: `${t('myClubs')} | Dartify`,
  };
}

export default async function DashboardClubsPage() {
  const t = await getTranslations('Clubs');
  const tNav = await getTranslations('Nav');
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login?role=organizer&next=/dashboard/clubs');
  }

  const repo = createSupabaseClubRepository(supabase);
  const myClubs = await repo.listByOwner(user.id);

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader context={tNav('organizerConsole')} />

      <PageContainer>
        <PageHeading
          eyebrow={tNav('organizerConsole')}
          title={t('myClubs')}
          description={t('subtitle')}
          actions={
            <Button asChild className="h-9 rounded-xl font-bold gap-1.5 shadow-xs">
              <Link href="/dashboard/clubs/new">
                <Plus className="size-4" />
                <span>{t('createClub')}</span>
              </Link>
            </Button>
          }
        />

        {myClubs.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-border/60 bg-muted/10 gap-3">
            <div className="size-12 rounded-2xl bg-muted/30 border border-border/40 flex items-center justify-center">
              <Shield className="size-6 text-muted-foreground" />
            </div>
            <div className="flex flex-col gap-1 max-w-sm">
              <h3 className="font-bold text-base text-foreground">{t('emptySearchTitle')}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">{t('emptySearchDesc')}</p>
            </div>
            <Button asChild className="mt-2 h-9 rounded-xl font-bold gap-1.5">
              <Link href="/dashboard/clubs/new">
                <Plus className="size-4" />
                <span>{t('createClub')}</span>
              </Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {myClubs.map(({ club, memberCount, pendingCount }) => {
              const initial = club.name.charAt(0).toUpperCase();

              return (
                <div
                  key={club.id}
                  className="flex flex-col justify-between p-5 rounded-2xl bg-card border border-border/40 hover:border-border/70 transition-all hover:shadow-xs group"
                >
                  <div className="flex flex-col gap-3.5">
                    <div className="flex items-start gap-3">
                      {club.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={club.logoUrl}
                          alt={club.name}
                          className="size-12 rounded-xl object-cover bg-muted/20 border border-border/40 shrink-0"
                        />
                      ) : (
                        <div className="size-12 rounded-xl bg-muted/30 border border-border/40 flex items-center justify-center font-bold text-lg text-foreground shrink-0 group-hover:border-primary/40 transition-colors">
                          {initial}
                        </div>
                      )}

                      <div className="flex flex-col min-w-0">
                        <Link
                          href={`/dashboard/clubs/${club.id}`}
                          className="font-bold text-base text-foreground group-hover:text-primary transition-colors truncate"
                        >
                          {club.name}
                        </Link>
                        {club.city && (
                          <span className="text-xs text-muted-foreground truncate">{club.city}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pt-2">
                      <div className="flex items-center gap-1.5 text-xs font-mono text-muted-foreground">
                        <Users className="size-3.5 text-muted-foreground" />
                        <span>{t('membersCount', { count: memberCount })}</span>
                      </div>

                      {Number(pendingCount) > 0 && (
                        <div className="flex items-center gap-1.5 text-xs font-mono text-amber-700 dark:text-amber-300 font-semibold bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/30">
                          <Clock className="size-3" />
                          <span>{t('pendingCount', { count: pendingCount ?? 0 })}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4 mt-4 border-t border-border/40">
                    <Link
                      href={`/clubs/${club.slug}`}
                      target="_blank"
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      {t('viewClub')}
                    </Link>

                    <Button asChild size="sm" variant="ghost" className="h-8 rounded-xl text-xs font-semibold gap-1 text-primary">
                      <Link href={`/dashboard/clubs/${club.id}`}>
                        <span>{t('manageClub')}</span>
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </PageContainer>
    </AppFrame>
  );
}

import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeading } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { TournamentCard } from '@/components/TournamentCard';
import { TooltipGuide } from '@/components/ui/tooltip';
import {
  Plus,
  Users,
  Clock,
  ExternalLink,
  Edit3,
  ArrowRight,
} from '@/components/icons';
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
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {myClubs.map(({ club, memberCount, pendingCount }) => (
            <TournamentCard
              key={club.id}
              title={club.name}
              href={`/dashboard/clubs/${club.id}`}
              image={club.logoUrl}
              venueName={club.city || undefined}
              venueAddress={club.address || undefined}
              status={
                Number(pendingCount) > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono text-amber-700 dark:text-amber-300 font-semibold bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/30">
                    <Clock className="size-3" />
                    <span>{t('pendingCount', { count: pendingCount ?? 0 })}</span>
                  </span>
                ) : undefined
              }
              slug={`/clubs/${club.slug}`}
              metadata={
                <span className="inline-flex items-center gap-1.5">
                  <Users className="size-3.5 text-muted-foreground" />
                  {t('membersCount', { count: memberCount })}
                </span>
              }
              actions={
                <>
                  <div className="flex items-center gap-1.5">
                    <TooltipGuide content={t('viewClub')}>
                      <Button
                        asChild
                        size="icon"
                        variant="outline"
                        className="size-8 rounded-xl border-border/60 bg-card hover:bg-card hover:border-border text-foreground/80 hover:text-foreground shadow-xs enabled:active:scale-[0.96]"
                        aria-label={t('viewClub')}
                      >
                        <Link href={`/clubs/${club.slug}`} target="_blank">
                          <ExternalLink className="size-3.5" />
                        </Link>
                      </Button>
                    </TooltipGuide>
                    <TooltipGuide content={t('editClub')}>
                      <Button
                        asChild
                        size="icon"
                        variant="outline"
                        className="size-8 rounded-xl border-border/60 bg-card hover:bg-card hover:border-border text-foreground/80 hover:text-foreground shadow-xs enabled:active:scale-[0.96]"
                        aria-label={t('editClub')}
                      >
                        <Link href={`/dashboard/clubs/${club.id}?tab=settings`}>
                          <Edit3 className="size-3.5" />
                        </Link>
                      </Button>
                    </TooltipGuide>
                  </div>

                  <Button
                    asChild
                    size="sm"
                    className="rounded-xl font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
                  >
                    <Link href={`/dashboard/clubs/${club.id}`}>
                      <span>{t('manageClub')}</span>
                      <ArrowRight className="size-3.5 rtl:-scale-x-100" />
                    </Link>
                  </Button>
                </>
              }
            />
          ))}

          {/* Ghost Card to register a new club */}
          <Link
            href="/dashboard/clubs/new"
            className="flex min-h-[200px] flex-col items-center justify-center gap-3.5 rounded-xl border-2 border-dashed border-border/60 bg-muted/10 hover:bg-muted/20 hover:border-primary/50 transition-all p-6 text-center group cursor-pointer"
          >
            <div className="size-12 rounded-2xl bg-muted/30 border border-border/40 group-hover:border-primary/40 group-hover:bg-primary/10 flex items-center justify-center transition-colors">
              <Plus className="size-6 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-bold text-sm text-foreground group-hover:text-primary transition-colors">
                {t('createClub')}
              </span>
              <span className="text-xs text-muted-foreground max-w-xs leading-relaxed">
                {t('registerClubGhostDesc')}
              </span>
            </div>
          </Link>
        </div>
      </PageContainer>
    </AppFrame>
  );
}

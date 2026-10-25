import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeading } from '@/components/AppLayout';
import { Plus } from '@/components/icons';
import { OrganizerClubCard } from '@/features/club-management/OrganizerClubCard';
import { createSupabaseClubRepository } from '@/infrastructure/supabase/club-repositories';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Clubs');
  return {
    title: `${t('yourClubs')} | Dartify`,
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
      <AppHeader
        context={tNav('organizerConsole')}
        backHref="/dashboard"
        backLabel={tNav('dashboard')}
      />

      <PageContainer>
        <PageHeading
          eyebrow={tNav('organizerConsole')}
          title={t('yourClubs')}
          description={t('subtitle')}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {myClubs.map(({ club, memberCount, pendingCount }) => (
            <OrganizerClubCard
              key={club.id}
              club={club}
              memberCount={memberCount}
              pendingCount={Number(pendingCount)}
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

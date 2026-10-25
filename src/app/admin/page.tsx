import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/infrastructure/supabase/auth-guard';
import { createSupabaseOrganizerApplicationRepository } from '@/infrastructure/supabase/organizer-application-repository';
import { listOrganizerApplicationsUseCase } from '@/application/admin/organizer-application-use-cases';
import { AdminConsoleClient } from '@/features/admin/AdminConsoleClient';
import { AppFrame, AppHeader, PageContainer, PageHeading } from '@/components/AppLayout';
import { getTranslations } from 'next-intl/server';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Admin');
  return {
    title: `${t('title')} • Dartify`,
  };
}

export default async function AdminPage() {
  const t = await getTranslations('Admin');
  const tNav = await getTranslations('Nav');

  const supabase = createClient();
  const { user } = await requireAdmin(supabase, '/admin');

  const repo = createSupabaseOrganizerApplicationRepository(supabase);
  const result = await listOrganizerApplicationsUseCase(repo, user.id);
  const applications = result.ok ? result.value : [];

  return (
    <AppFrame>
      <AppHeader
        context={tNav('adminConsole')}
        isAuthenticated={true}
        isAdmin={true}
        isOrganizer={true}
      />

      <PageContainer className="gap-8 py-6 sm:py-8">
        <PageHeading
          title={t('title')}
          description={t('subtitle')}
        />

        <AdminConsoleClient initialApplications={applications} />
      </PageContainer>
    </AppFrame>
  );
}

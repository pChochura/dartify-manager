import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/infrastructure/supabase/auth-guard';
import { createSupabaseOrganizerApplicationRepository } from '@/infrastructure/supabase/organizer-application-repository';
import { listOrganizerApplicationsUseCase } from '@/application/admin/organizer-application-use-cases';
import { createSupabaseFeatureFlagRepository } from '@/infrastructure/supabase/feature-flag-repository';
import { listFeatureFlagsUseCase } from '@/application/admin/feature-flag-use-cases';
import { createSupabaseAdminUserTierRepository } from '@/infrastructure/supabase/admin-user-tier-repository';
import { listUserTiersUseCase } from '@/application/admin/user-tier-use-cases';
import { AdminConsoleClient } from '@/features/admin/AdminConsoleClient';
import { AppFrame, AppHeader, PageContainer, PageHeader } from '@/components/AppLayout';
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
  const flagRepo = createSupabaseFeatureFlagRepository(supabase);
  const tierRepo = createSupabaseAdminUserTierRepository(supabase);

  const [appsResult, flagsResult, tiersResult] = await Promise.all([
    listOrganizerApplicationsUseCase(repo, user.id),
    listFeatureFlagsUseCase(flagRepo),
    listUserTiersUseCase(tierRepo),
  ]);

  const applications = appsResult.ok ? appsResult.value : [];
  const featureFlags = flagsResult.ok ? flagsResult.value : [];
  const userTiers = tiersResult.ok ? tiersResult.value : [];

  return (
    <AppFrame>
      <AppHeader
        context={tNav('adminConsole')}
        isAuthenticated={true}
        isAdmin={true}
        isOrganizer={true}
      />

      <PageContainer className="gap-8 py-6 sm:py-8">
        <PageHeader
          title={t('title')}
          description={t('subtitle')}
        />

        <AdminConsoleClient
          initialApplications={applications}
          initialFeatureFlags={featureFlags}
          initialUserTiers={userTiers}
        />
      </PageContainer>
    </AppFrame>
  );
}

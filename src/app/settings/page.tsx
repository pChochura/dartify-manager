import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { SettingsClient } from '@/features/settings/SettingsClient';
import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUserAccess } from '@/infrastructure/supabase/auth-guard';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Settings');
  return {
    title: `${t('pageTitle')} • Dartify`,
    description: 'Customize sounds, vibrations, and tournament alerts.',
  };
}

export default async function SettingsPage() {
  const supabase = createClient();
  const access = await getAuthenticatedUserAccess(supabase);
  const t = await getTranslations('Settings');
  const tNav = await getTranslations('Nav');

  const backHref = access.isApprovedOrganizer ? '/dashboard' : '/player';
  const backLabel = access.isApprovedOrganizer ? tNav('dashboard') : tNav('playerDashboard');

  return (
    <AppFrame>
      <AppHeader
        context={t('pageTitle')}
        backHref={backHref}
        backLabel={backLabel}
        isAuthenticated={Boolean(access.user)}
        user={access.user}
        isOrganizer={access.isApprovedOrganizer}
        isAdmin={access.isAdmin}
      />
      <PageContainer className="py-6 sm:py-10">
        <SettingsClient />
      </PageContainer>
    </AppFrame>
  );
}

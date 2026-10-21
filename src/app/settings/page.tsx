import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { SettingsClient } from '@/features/settings/SettingsClient';
import { createClient } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Settings');
  return {
    title: `${t('pageTitle')} • Dartify`,
    description: 'Customize sounds, vibrations, and tournament alerts.',
  };
}

export default async function SettingsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AppFrame>
      <AppHeader isAuthenticated={Boolean(user)} user={user} />
      <PageContainer width="max-w-4xl" className="py-6 sm:py-10">
        <SettingsClient />
      </PageContainer>
    </AppFrame>
  );
}

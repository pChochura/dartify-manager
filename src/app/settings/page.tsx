import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { cookies } from 'next/headers';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { SettingsClient } from '@/features/settings/SettingsClient';
import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUserAccess } from '@/infrastructure/supabase/auth-guard';
import { createUserSessionRepository } from '@/infrastructure/supabase/user-session-repository';
import { SessionUseCases } from '@/application/user/session-use-cases';
import type { UserDeviceSession } from '@/domain/user/user-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Settings');
  return {
    title: `${t('pageTitle')} • Dartify`,
    description: 'Customize sounds, vibrations, active devices, and tournament alerts.',
  };
}

export default async function SettingsPage() {
  const supabase = createClient();
  const access = await getAuthenticatedUserAccess(supabase);
  const t = await getTranslations('Settings');
  const tNav = await getTranslations('Nav');

  let initialSessions: UserDeviceSession[] = [];
  if (access.user) {
    const currentSessionToken = cookies().get('dartify_session_token')?.value;
    const repo = createUserSessionRepository(supabase);
    const useCases = new SessionUseCases(repo);
    const result = await useCases.getActiveSessions(access.user.id, currentSessionToken);
    if (result.ok) {
      initialSessions = result.value;
    }
  }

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
        <SettingsClient initialSessions={initialSessions} />
      </PageContainer>
    </AppFrame>
  );
}

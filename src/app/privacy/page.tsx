import type { Metadata } from 'next';
import { getTranslations, getLocale } from 'next-intl/server';
import { AppFrame, AppHeader, AppFooter } from '@/components/AppLayout';
import { LegalDocumentLayout } from '@/features/legal/LegalDocumentLayout';
import { PrivacyPolicyContent, privacyTocEn, privacyTocPl } from '@/features/legal/PrivacyPolicyContent';
import { LEGAL_CONFIG } from '@/features/legal/legal-config';
import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUserAccess } from '@/infrastructure/supabase/auth-guard';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Legal');
  return {
    title: `${t('pageTitlePrivacy')} • Dartify`,
    description: t('pageDescPrivacy'),
  };
}

export default async function PrivacyPage() {
  const t = await getTranslations('Legal');
  const tCommon = await getTranslations('Common');
  const locale = (await getLocale()) as 'en' | 'pl';
  const supabase = createClient();
  const access = await getAuthenticatedUserAccess(supabase);
  const toc = locale === 'pl' ? privacyTocPl : privacyTocEn;

  return (
    <AppFrame>
      <AppHeader
        context={t('pageTitlePrivacy')}
        useHistoryBack
        backHref="/"
        backLabel={tCommon('back')}
        isAuthenticated={Boolean(access.user)}
        user={access.user}
        isOrganizer={access.isApprovedOrganizer}
        isAdmin={access.isAdmin}
      />
      <LegalDocumentLayout
        type="privacy"
        title={t('pageTitlePrivacy')}
        description={t('pageDescPrivacy')}
        tocTitle={t('tableOfContents')}
        toc={toc}
        contactTitle={t('contactTitle')}
        contactDesc={t('contactDesc')}
        contactButton={t('contactButton')}
        contactEmail={LEGAL_CONFIG.contact.privacyEmail}
      >
        <PrivacyPolicyContent locale={locale} />
      </LegalDocumentLayout>
      <AppFooter />
    </AppFrame>
  );
}

import type { Metadata } from 'next';
import { getTranslations, getLocale } from 'next-intl/server';
import { AppFrame, AppHeader, AppFooter } from '@/components/AppLayout';
import { LegalDocumentLayout } from '@/features/legal/LegalDocumentLayout';
import { TermsContent, termsTocEn, termsTocPl } from '@/features/legal/TermsContent';
import { LEGAL_CONFIG } from '@/features/legal/legal-config';
import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUserAccess } from '@/infrastructure/supabase/auth-guard';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Legal');
  return {
    title: `${t('pageTitleTerms')} • Dartify`,
    description: t('pageDescTerms'),
  };
}

export default async function TermsPage() {
  const t = await getTranslations('Legal');
  const tCommon = await getTranslations('Common');
  const locale = (await getLocale()) as 'en' | 'pl';
  const supabase = createClient();
  const access = await getAuthenticatedUserAccess(supabase);
  const toc = locale === 'pl' ? termsTocPl : termsTocEn;

  return (
    <AppFrame>
      <AppHeader
        context={t('pageTitleTerms')}
        useHistoryBack
        backHref="/"
        backLabel={tCommon('back')}
        isAuthenticated={Boolean(access.user)}
        user={access.user}
        isOrganizer={access.isApprovedOrganizer}
        isAdmin={access.isAdmin}
      />
      <LegalDocumentLayout
        type="terms"
        title={t('pageTitleTerms')}
        description={t('pageDescTerms')}
        tocTitle={t('tableOfContents')}
        toc={toc}
        contactTitle={t('contactTitle')}
        contactDesc={t('contactDesc')}
        contactButton={t('contactButton')}
        contactEmail={LEGAL_CONFIG.contact.termsEmail}
      >
        <TermsContent locale={locale} />
      </LegalDocumentLayout>
      <AppFooter />
    </AppFrame>
  );
}

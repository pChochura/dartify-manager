import Link from 'next/link';
import { MailCheck, ArrowLeft } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { AuthLayout } from '@/components/AuthLayout';

export default async function CheckEmailPage() {
  const t = await getTranslations('Auth');

  return (
    <AuthLayout
      title={t('checkEmailTitle')}
      description={t('checkEmailDesc')}
      illustration={
        <div className="flex size-12 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
          <MailCheck className="size-6" />
        </div>
      }
      footer={
        <Button asChild variant="ghost" size="sm">
          <Link href="/auth/login">
            <ArrowLeft className="size-4" />
            {t('backToSignIn')}
          </Link>
        </Button>
      }
    >
          <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
            <p className="mb-2 font-semibold text-foreground">{t('didntReceive')}</p>
            <ul className="list-inside list-disc space-y-1.5">
              <li>{t('checkSpam')}</li>
              <li>{t('checkEmailCorrect')}</li>
              <li>{t('waitMinutes')}</li>
            </ul>
          </div>
    </AuthLayout>
  );
}

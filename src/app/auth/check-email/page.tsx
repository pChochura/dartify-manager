import Link from 'next/link';
import { MailCheck, ArrowLeft, AlertCircle } from 'lucide-react';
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
        <div className="flex size-12 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
          <MailCheck className="size-6" />
        </div>
      }
      footer={
        <Button asChild variant="ghost" size="sm" className="h-9 rounded-xl px-3 text-xs font-semibold gap-1.5">
          <Link href="/auth/login">
            <ArrowLeft className="size-4" />
            <span>{t('backToSignIn')}</span>
          </Link>
        </Button>
      }
    >
      <div className="rounded-xl border border-border/50 bg-background/50 p-4 text-sm text-muted-foreground flex flex-col gap-2.5">
        <div className="flex items-center gap-2 font-semibold text-foreground">
          <AlertCircle className="size-4 text-primary shrink-0" />
          <span>{t('didntReceive')}</span>
        </div>
        <ul className="space-y-1.5 text-xs sm:text-sm pl-6 list-disc text-muted-foreground/90">
          <li>{t('checkSpam')}</li>
          <li>{t('checkEmailCorrect')}</li>
          <li>{t('waitMinutes')}</li>
        </ul>
      </div>
    </AuthLayout>
  );
}

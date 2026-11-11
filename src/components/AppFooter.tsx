'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { DartifyLogo } from '@/components/DartifyLogo';
import { cn } from '@/lib/utils';

export function AppFooter({ className }: { className?: string }) {
  const tNav = useTranslations('Nav');
  const tCommon = useTranslations('Common');

  return (
    <footer className={cn('border-t border-border/40 pt-8 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] mt-auto bg-card/60 backdrop-blur-md shrink-0 w-full', className)}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-2.5">
          <DartifyLogo size={18} />
          <span className="font-semibold text-foreground">{tCommon('appName')}</span>
          <span>© {new Date().getFullYear()}</span>
        </div>
        <nav aria-label="Legal & Information" className="flex flex-wrap items-center justify-center gap-6">
          <Link href="/terms" className="hover:text-foreground transition-colors">
            {tNav('terms')}
          </Link>
          <Link href="/privacy" className="hover:text-foreground transition-colors">
            {tNav('privacy')}
          </Link>
          <Link href="/settings" className="hover:text-foreground transition-colors">
            {tNav('settings')}
          </Link>
        </nav>
      </div>
    </footer>
  );
}

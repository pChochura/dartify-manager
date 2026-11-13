'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { DartifyLogo } from '@/components/DartifyLogo';
import { cn } from '@/lib/utils';

export interface AppFooterProps {
  className?: string;
  variant?: 'default' | 'contrast';
}

export function AppFooter({ className, variant = 'default' }: AppFooterProps) {
  const tNav = useTranslations('Nav');
  const tCommon = useTranslations('Common');

  const isContrast = variant === 'contrast';

  return (
    <footer
      className={cn(
        'border-t pt-8 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] mt-auto shrink-0 w-full transition-colors',
        isContrast
          ? 'bg-zinc-950 dark:bg-black border-zinc-800 text-zinc-400 select-none'
          : 'bg-card/60 border-border/40 text-muted-foreground backdrop-blur-md',
        className
      )}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2.5">
          <DartifyLogo size={18} forceDark={isContrast} />
          <span className={cn('font-semibold', isContrast ? 'text-white' : 'text-foreground')}>
            {tCommon('appName')}
          </span>
          <span className={isContrast ? 'text-zinc-500' : 'text-muted-foreground'}>
            © {new Date().getFullYear()}
          </span>
        </div>
        <nav aria-label="Legal & Information" className="flex flex-wrap items-center justify-center gap-6">
          <Link
            href="/terms"
            className={cn('transition-colors', isContrast ? 'hover:text-white' : 'hover:text-foreground')}
          >
            {tNav('terms')}
          </Link>
          <Link
            href="/privacy"
            className={cn('transition-colors', isContrast ? 'hover:text-white' : 'hover:text-foreground')}
          >
            {tNav('privacy')}
          </Link>
          <Link
            href="/settings"
            className={cn('transition-colors', isContrast ? 'hover:text-white' : 'hover:text-foreground')}
          >
            {tNav('settings')}
          </Link>
        </nav>
      </div>
    </footer>
  );
}

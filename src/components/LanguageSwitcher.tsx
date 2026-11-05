'use client';

import { useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Globe } from '@/components/icons';
import { useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function LanguageSwitcher() {
  const currentLocale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const switchLanguage = (newLocale: string) => {
    if (newLocale === currentLocale) return;

    document.cookie = `NEXT_LOCALE=${newLocale}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;

    startTransition(() => {
      router.refresh();
    });
  };

  return (
    <div className="inline-flex h-9 items-center gap-1 rounded-xl border border-border/70 bg-card/40 px-1.5 shadow-xs backdrop-blur-xs">
      <Globe className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0 ms-0.5" />
      <Button
        type="button"
        variant="ghost"
        disabled={isPending}
        onClick={() => switchLanguage('en')}
        className={cn(
          'h-6 px-2 rounded-lg text-xs font-semibold',
          currentLocale === 'en'
            ? 'bg-primary/15 text-primary border border-primary/30 shadow-xs hover:bg-primary/20 hover:text-primary'
            : 'text-muted-foreground hover:text-foreground hover:bg-muted/30'
        )}
      >
        EN
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={isPending}
        onClick={() => switchLanguage('pl')}
        className={cn(
          'h-6 px-2 rounded-lg text-xs font-semibold',
          currentLocale === 'pl'
            ? 'bg-primary/15 text-primary border border-primary/30 shadow-xs hover:bg-primary/20 hover:text-primary'
            : 'text-muted-foreground hover:text-foreground hover:bg-muted/30'
        )}
      >
        PL
      </Button>
    </div>
  );
}

'use client';

import { useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Globe } from 'lucide-react';
import { useTransition } from 'react';
import { Button } from '@/components/ui/button';

export function LanguageSwitcher() {
  const currentLocale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const switchLanguage = (newLocale: string) => {
    if (newLocale === currentLocale) return;

    // Set cookie for 1 year
    document.cookie = `NEXT_LOCALE=${newLocale}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;

    startTransition(() => {
      router.refresh();
    });
  };

  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-card/60 p-1 shadow-sm backdrop-blur">
      <Globe className="h-3.5 w-3.5 text-muted-foreground ml-1.5 mr-0.5" />
      <Button
        type="button"
        size="xs"
        variant={currentLocale === 'en' ? 'secondary' : 'ghost'}
        disabled={isPending}
        onClick={() => switchLanguage('en')}
        className={`font-semibold ${
          currentLocale === 'en' ? 'bg-secondary text-secondary-foreground shadow-xs' : 'text-muted-foreground'
        }`}
      >
        EN
      </Button>
      <Button
        type="button"
        size="xs"
        variant={currentLocale === 'pl' ? 'secondary' : 'ghost'}
        disabled={isPending}
        onClick={() => switchLanguage('pl')}
        className={`font-semibold ${
          currentLocale === 'pl' ? 'bg-secondary text-secondary-foreground shadow-xs' : 'text-muted-foreground'
        }`}
      >
        PL
      </Button>
    </div>
  );
}

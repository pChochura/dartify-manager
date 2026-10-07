'use client';

import { useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Globe } from 'lucide-react';
import { useTransition } from 'react';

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
    <div className="inline-flex items-center gap-1 rounded-xl border border-border/80 bg-background/60 p-1 shadow-xs backdrop-blur-sm">
      <Globe className="h-3.5 w-3.5 text-muted-foreground ml-1.5 mr-0.5" />
      <button
        type="button"
        disabled={isPending}
        onClick={() => switchLanguage('en')}
        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
          currentLocale === 'en'
            ? 'bg-secondary text-foreground shadow-xs'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={() => switchLanguage('pl')}
        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
          currentLocale === 'pl'
            ? 'bg-secondary text-foreground shadow-xs'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        PL
      </button>
    </div>
  );
}

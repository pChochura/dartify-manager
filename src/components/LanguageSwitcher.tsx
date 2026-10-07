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
    <div className="inline-flex items-center gap-0.5 rounded-xl border border-border/70 bg-card/40 p-0.5 shadow-sm backdrop-blur-sm">
      <Globe className="h-3 w-3 text-muted-foreground/70 ml-1.5 mr-0.5" />
      <button
        type="button"
        disabled={isPending}
        onClick={() => switchLanguage('en')}
        className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-all ${
          currentLocale === 'en'
            ? 'bg-primary/15 text-primary border border-primary/30 shadow-xs'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={() => switchLanguage('pl')}
        className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-all ${
          currentLocale === 'pl'
            ? 'bg-primary/15 text-primary border border-primary/30 shadow-xs'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        PL
      </button>
    </div>
  );
}

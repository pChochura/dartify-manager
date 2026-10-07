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

    // Set cookie for 1 year
    document.cookie = `NEXT_LOCALE=${newLocale}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;

    startTransition(() => {
      router.refresh();
    });
  };

  return (
    <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-xl p-1 text-xs">
      <Globe className="w-3.5 h-3.5 text-zinc-500 ml-1.5 mr-0.5" />
      <button
        type="button"
        disabled={isPending}
        onClick={() => switchLanguage('en')}
        className={`px-2 py-1 rounded-lg font-semibold transition-all ${
          currentLocale === 'en'
            ? 'bg-zinc-800 text-zinc-100 shadow-sm'
            : 'text-zinc-500 hover:text-zinc-300'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={() => switchLanguage('pl')}
        className={`px-2 py-1 rounded-lg font-semibold transition-all ${
          currentLocale === 'pl'
            ? 'bg-zinc-800 text-zinc-100 shadow-sm'
            : 'text-zinc-500 hover:text-zinc-300'
        }`}
      >
        PL
      </button>
    </div>
  );
}

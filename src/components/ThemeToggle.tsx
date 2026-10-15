'use client';

import * as React from 'react';
import { useTheme } from 'next-themes';
import { Sun, Moon } from '@/components/icons';
import { useTranslations } from 'next-intl';
import { TooltipGuide } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export function ThemeToggle({ className }: { className?: string }) {
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const t = useTranslations('Common');

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        className={cn(
          'size-9 rounded-xl border border-border/70 bg-card/40 shrink-0',
          className
        )}
        aria-hidden="true"
      />
    );
  }

  const isDark = resolvedTheme === 'dark';
  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  const label = isDark ? t('themeLight') : t('themeDark');

  return (
    <TooltipGuide content={label}>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={label}
        className={cn(
          'inline-flex size-9 items-center justify-center rounded-xl border border-border/70 bg-card/40 text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-all shadow-xs backdrop-blur-xs shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring enabled:active:scale-[0.96]',
          className
        )}
      >
        {isDark ? (
          <Sun className="size-4 text-amber-400 transition-transform duration-200 hover:rotate-45" />
        ) : (
          <Moon className="size-4 text-slate-700 transition-transform duration-200 hover:-rotate-12" />
        )}
      </button>
    </TooltipGuide>
  );
}

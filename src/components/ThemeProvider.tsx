'use client';

import * as React from 'react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  // Synchronize theme immediately if ?theme= is provided in URL (e.g. Cast receiver / DashCast)
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const themeParam = params.get('theme');
      if (themeParam === 'dark' || themeParam === 'light') {
        localStorage.setItem('theme', themeParam);
        document.documentElement.classList.remove('light', 'dark');
        document.documentElement.classList.add(themeParam);
        document.documentElement.style.colorScheme = themeParam;
      }
    } catch {
      // ignore
    }
  }, []);

  return <NextThemesProvider {...props}>{children}</NextThemesProvider>;
}

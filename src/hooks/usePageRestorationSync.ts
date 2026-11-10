'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

export interface PageRestorationOptions {
  /** Optional callback fired when the page becomes visible or is restored from bfcache. */
  onRestore?: () => void | Promise<void>;
  /** Whether to trigger router.refresh() on bfcache restoration. Defaults to false to prevent unwanted page refreshes. */
  refreshRouterOnBfcache?: boolean;
}

export function handlePageRestoration(
  event: { persisted: boolean },
  refreshRouter: () => void,
  onRestore?: () => void | Promise<void>
) {
  if (event.persisted) {
    try {
      refreshRouter();
    } catch {
      // ignore
    }
    if (onRestore) {
      void onRestore();
    }
  }
}

export function handleVisibilityRestoration(
  visibilityState: DocumentVisibilityState,
  onRestore?: () => void | Promise<void>
) {
  if (visibilityState === 'visible' && onRestore) {
    void onRestore();
  }
}

/**
 * Detects when a page is restored from browser BFCache (back/forward cache) or when
 * a user navigates back to an active view / unminimizes the tab.
 *
 * Ensures React Server Components are refreshed and local states reconciled with
 * latest database snapshots, preventing stale participant lists, frozen scores,
 * or false session evictions.
 */
export function usePageRestorationSync(options?: PageRestorationOptions) {
  const router = useRouter();
  const onRestoreRef = useRef(options?.onRestore);
  onRestoreRef.current = options?.onRestore;
  const refreshRouter = options?.refreshRouterOnBfcache ?? false;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePageShow = (event: PageTransitionEvent) => {
      handlePageRestoration(
        event,
        () => {
          if (refreshRouter) router.refresh();
        },
        onRestoreRef.current
      );
    };

    const handleVisibilityChange = () => {
      handleVisibilityRestoration(document.visibilityState, onRestoreRef.current);
    };

    window.addEventListener('pageshow', handlePageShow);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [router, refreshRouter]);
}

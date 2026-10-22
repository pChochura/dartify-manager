'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'next/navigation';

export interface UseTabQueryStateOptions<T extends string> {
  /**
   * The query parameter name in the URL. Defaults to 'tab'.
   */
  param?: string;
  /**
   * Default tab value to fallback to when no valid query parameter is present.
   */
  defaultValue: T;
  /**
   * Whitelist of valid tab values.
   */
  validTabs?: readonly T[];
  /**
   * History navigation mode. Defaults to 'push' so browser back/forward works.
   */
  mode?: 'push' | 'replace';
}

/**
 * Pure helper to resolve a valid tab from a query string.
 */
export function resolveTabFromQuery<T extends string>(
  searchString: string | null | undefined,
  param: string = 'tab',
  defaultValue: T,
  validTabs?: readonly T[]
): T {
  if (!searchString) return defaultValue;
  const normalized = searchString.startsWith('?') ? searchString.slice(1) : searchString;
  const params = new URLSearchParams(normalized);
  const val = params.get(param);
  if (val && (!validTabs || (validTabs as readonly string[]).includes(val))) {
    return val as T;
  }
  return defaultValue;
}

/**
 * Pure helper to build the updated URL when switching tabs, preserving other query parameters.
 */
export function buildTabUrl(currentHref: string, param: string, newTab: string): string {
  const url = new URL(currentHref, 'http://localhost');
  url.searchParams.set(param, newTab);
  // Return pathname + search (or full url if absolute was provided)
  if (currentHref.startsWith('http://') || currentHref.startsWith('https://')) {
    return url.toString();
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Custom hook to synchronize tab state with a URL query parameter (default: 'tab=?').
 *
 * Capabilities:
 * 1. Reads initial tab from URL search parameters on mount.
 * 2. On tab change, updates the browser URL via pushState (or replaceState), preserving other search parameters.
 * 3. Listens to browser popstate (back / forward navigation) and updates active tab state.
 * 4. Listens to Next.js searchParams updates (e.g. from internal Link navigation).
 * 5. Tags history state with `dartifyTab: true` to prevent NavigationProgressBar from flashing page reload indicators.
 */
export function useTabQueryState<T extends string>({
  param = 'tab',
  defaultValue,
  validTabs,
  mode = 'push',
}: UseTabQueryStateOptions<T>): [T, (newTab: T) => void] {
  let searchParams: ReturnType<typeof useSearchParams> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    searchParams = useSearchParams();
  } catch {
    // In contexts outside Next.js App Router (e.g. isolated test environments), searchParams will be null
    searchParams = null;
  }

  // Compute initial tab value
  const initialTab = useMemo(() => {
    if (typeof window !== 'undefined') {
      const fromWindow = resolveTabFromQuery(window.location.search, param, defaultValue, validTabs);
      if (fromWindow !== defaultValue) {
        return fromWindow;
      }
    }
    const fromNext = searchParams?.get(param);
    if (fromNext && (!validTabs || (validTabs as readonly string[]).includes(fromNext))) {
      return fromNext as T;
    }
    return defaultValue;
  }, [searchParams, param, validTabs, defaultValue]);

  const [activeTab, setActiveTabState] = useState<T>(initialTab);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  // Sync if external searchParams change (e.g. router.push or <Link href="?tab=...">)
  const currentSearchParam = searchParams?.get(param);
  useEffect(() => {
    if (currentSearchParam && (!validTabs || (validTabs as readonly string[]).includes(currentSearchParam))) {
      if (activeTabRef.current !== currentSearchParam) {
        setActiveTabState(currentSearchParam as T);
      }
    } else if (!currentSearchParam && typeof window !== 'undefined') {
      const windowVal = new URLSearchParams(window.location.search).get(param);
      if (windowVal && (!validTabs || (validTabs as readonly string[]).includes(windowVal))) {
        if (activeTabRef.current !== windowVal) {
          setActiveTabState(windowVal as T);
        }
      } else if (activeTabRef.current !== defaultValue) {
        setActiveTabState(defaultValue);
      }
    }
  }, [currentSearchParam, param, validTabs, defaultValue]);

  // Handle browser back and forward button navigation (popstate)
  useEffect(() => {
    const handlePopState = () => {
      if (typeof window === 'undefined') return;
      const resolved = resolveTabFromQuery(window.location.search, param, defaultValue, validTabs);
      if (activeTabRef.current !== resolved) {
        setActiveTabState(resolved);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [param, defaultValue, validTabs]);

  // Programmatic setter
  const setActiveTab = useCallback(
    (newTab: T) => {
      if (newTab === activeTabRef.current) return;
      setActiveTabState(newTab);
      activeTabRef.current = newTab;

      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set(param, newTab);

        const currentState = window.history.state;
        const nextState = {
          ...(typeof currentState === 'object' && currentState !== null ? currentState : {}),
          dartifyTab: true,
          [param]: newTab,
        };

        if (mode === 'replace') {
          window.history.replaceState(nextState, '', url.toString());
        } else {
          window.history.pushState(nextState, '', url.toString());
        }
      }
    },
    [param, mode]
  );

  return [activeTab, setActiveTab];
}

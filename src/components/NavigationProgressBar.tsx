'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export function NavigationProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [status, setStatus] = useState<'idle' | 'loading' | 'completing'>('idle');
  const [progress, setProgress] = useState<number>(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const finishTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (finishTimeoutRef.current) {
      clearTimeout(finishTimeoutRef.current);
      finishTimeoutRef.current = null;
    }
  }, []);

  const startProgress = useCallback(() => {
    clearTimers();
    setStatus('loading');
    setProgress(20);

    // Smoothly crawl progress from 20% towards 85%
    timerRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 85) {
          return prev;
        }
        const remaining = 85 - prev;
        const step = Math.max(0.5, remaining * 0.12);
        return Math.min(85, prev + step);
      });
    }, 150);
  }, [clearTimers]);

  const completeProgress = useCallback(() => {
    clearTimers();
    setProgress(100);
    setStatus('completing');

    finishTimeoutRef.current = setTimeout(() => {
      setStatus('idle');
      setProgress(0);
    }, 250);
  }, [clearTimers]);

  const statusRef = useRef(status);
  statusRef.current = status;

  const currentPathRef = useRef(pathname + (searchParams?.toString() ? `?${searchParams.toString()}` : ''));
  currentPathRef.current = pathname + (searchParams?.toString() ? `?${searchParams.toString()}` : '');

  // Complete progress whenever route or query params change
  useEffect(() => {
    if (statusRef.current !== 'idle') {
      completeProgress();
    }
  }, [pathname, searchParams, completeProgress]);

  // Listen to global anchor clicks and popstate
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) {
        return;
      }

      const anchor = (e.target as Element)?.closest('a');
      if (!anchor) return;

      const href = anchor.getAttribute('href');
      if (
        !href ||
        href.startsWith('#') ||
        href.startsWith('mailto:') ||
        href.startsWith('tel:') ||
        href.startsWith('javascript:') ||
        anchor.target === '_blank' ||
        anchor.hasAttribute('download')
      ) {
        return;
      }

      try {
        const url = new URL(anchor.href, window.location.href);
        if (url.origin === window.location.origin) {
          const currentUrl = new URL(window.location.href);
          const isSameLocation =
            url.pathname === currentUrl.pathname && url.search === currentUrl.search;

          if (!isSameLocation) {
            startProgress();
          }
        }
      } catch {
        // Ignore URL parsing errors
      }
    };

    const handlePopState = (e: PopStateEvent) => {
      if (e.state?.dartifyOverlay || e.state?.dartifyTab) {
        return;
      }
      try {
        const currentLocation = window.location.pathname + window.location.search;
        const lastLocation = currentPathRef.current;
        if (currentLocation === lastLocation) {
          return;
        }
      } catch {
        // Ignore parsing errors and trigger progress
      }
      startProgress();
    };

    const handleCustomStart = () => {
      startProgress();
    };

    const handleCustomEnd = () => {
      completeProgress();
    };

    document.addEventListener('click', handleClick, { capture: true });
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('dartify:route-start', handleCustomStart);
    window.addEventListener('dartify:route-end', handleCustomEnd);

    return () => {
      document.removeEventListener('click', handleClick, { capture: true });
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('dartify:route-start', handleCustomStart);
      window.removeEventListener('dartify:route-end', handleCustomEnd);
      clearTimers();
    };
  }, [startProgress, completeProgress, clearTimers]);

  if (status === 'idle') return null;

  return (
    <>
      {/* Top glowing progress bar */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-[99999] h-[2.5px] pointer-events-none overflow-hidden bg-transparent"
      >
        <div
          className="h-full bg-primary transition-all ease-out"
          style={{
            width: `${progress}%`,
            transitionDuration: status === 'completing' ? '150ms' : '200ms',
            boxShadow: '0 0 10px hsl(var(--primary) / 0.8), 0 0 5px hsl(var(--primary))',
          }}
        />
      </div>

      {/* Discrete floating route loading indicator */}
      <div
        aria-hidden="true"
        className="fixed top-3 right-3.5 z-[99999] pointer-events-none flex items-center gap-2 rounded-full border border-border/60 bg-card/90 backdrop-blur-md px-2.5 py-1 shadow-lg text-[11px] font-semibold text-foreground motion-safe:animate-in motion-safe:fade-in-0 duration-150"
      >
        <div className="size-3 border-2 border-primary border-t-transparent rounded-full motion-safe:animate-spin" />
      </div>
    </>
  );
}

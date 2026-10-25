'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  canAutoScroll,
  computeNextScrollState,
  DEFAULT_TV_SCROLL_CONFIG,
  getMaxScrollDistance,
  INITIAL_TV_SCROLL_STATE,
  type TvScrollConfig,
  type TvScrollPhase,
  type TvScrollState,
} from '@/domain/tournament/tv-scroll';

export interface UseTvAutoScrollOptions {
  enabled?: boolean;
  config?: Partial<TvScrollConfig>;
}

/**
 * React hook that drives an indefinite, buttery-smooth auto-scroll loop for an overflowing container.
 * Specifically designed for TV & Chromecast screens where no mouse/touch input is present.
 */
export function useTvAutoScroll(
  containerRef: RefObject<HTMLElement>,
  options: UseTvAutoScrollOptions = {}
) {
  const { enabled = true, config: customConfig } = options;
  const config = useRef<TvScrollConfig>({ ...DEFAULT_TV_SCROLL_CONFIG, ...customConfig });
  config.current = { ...DEFAULT_TV_SCROLL_CONFIG, ...customConfig };

  const [phase, setPhase] = useState<TvScrollPhase>('idle_top');
  const [canScroll, setCanScroll] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !enabled) {
      if (container) container.scrollTop = 0;
      setPhase('idle_top');
      setCanScroll(false);
      return;
    }

    let scrollState: TvScrollState = { ...INITIAL_TV_SCROLL_STATE };
    let animationFrameId: number | null = null;
    let lastTimestamp: number | null = null;
    let prevOverflowable: boolean | null = null;
    let prevPhase: TvScrollPhase = 'idle_top';
    let isUserInteracting = false;
    let isProgrammaticScroll = false;
    let resumeTimeoutId: ReturnType<typeof setTimeout> | null = null;

    const pauseAndScheduleResume = () => {
      isUserInteracting = true;
      if (resumeTimeoutId) clearTimeout(resumeTimeoutId);

      // Sync internal scroll tracking with the user's manual scroll position
      scrollState.currentScrollTop = container.scrollTop;

      // Resume auto-scroll after 6 seconds of user inactivity
      resumeTimeoutId = setTimeout(() => {
        isUserInteracting = false;
        scrollState.currentScrollTop = container.scrollTop;
        const scrollHeight = container.scrollHeight;
        const clientHeight = container.clientHeight;
        const maxScroll = getMaxScrollDistance(scrollHeight, clientHeight);

        if (container.scrollTop >= maxScroll - 5) {
          scrollState.phase = 'idle_bottom';
        } else if (container.scrollTop <= 5) {
          scrollState.phase = 'idle_top';
        } else {
          scrollState.phase = 'scrolling_down';
        }
        scrollState.dwellElapsedMs = 0;
      }, 6000);
    };

    const handleUserInteraction = () => {
      pauseAndScheduleResume();
    };

    const handleScroll = () => {
      if (isProgrammaticScroll) {
        isProgrammaticScroll = false;
        return;
      }
      pauseAndScheduleResume();
    };

    container.addEventListener('wheel', handleUserInteraction, { passive: true });
    container.addEventListener('touchstart', handleUserInteraction, { passive: true });
    container.addEventListener('touchmove', handleUserInteraction, { passive: true });
    container.addEventListener('pointerdown', handleUserInteraction, { passive: true });
    container.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('keydown', handleUserInteraction, { passive: true });

    const tick = (timestamp: number) => {
      if (!lastTimestamp) {
        lastTimestamp = timestamp;
        animationFrameId = requestAnimationFrame(tick);
        return;
      }

      const deltaMs = Math.min(timestamp - lastTimestamp, 100); // Guard against giant delta on tab switch
      lastTimestamp = timestamp;

      const scrollHeight = container.scrollHeight;
      const clientHeight = container.clientHeight;
      const overflowable = canAutoScroll(scrollHeight, clientHeight);

      if (overflowable !== prevOverflowable) {
        prevOverflowable = overflowable;
        setCanScroll(overflowable);
      }

      if (overflowable) {
        const maxScroll = getMaxScrollDistance(scrollHeight, clientHeight);

        if (!isUserInteracting) {
          scrollState = computeNextScrollState(scrollState, deltaMs, maxScroll, config.current);
          isProgrammaticScroll = true;
          container.scrollTop = scrollState.currentScrollTop;

          if (scrollState.phase !== prevPhase) {
            prevPhase = scrollState.phase;
            setPhase(scrollState.phase);
          }
        }
      } else {
        if (container.scrollTop !== 0) {
          isProgrammaticScroll = true;
          container.scrollTop = 0;
        }
        scrollState = { ...INITIAL_TV_SCROLL_STATE };
        if (prevPhase !== 'idle_top') {
          prevPhase = 'idle_top';
          setPhase('idle_top');
        }
      }

      animationFrameId = requestAnimationFrame(tick);
    };

    animationFrameId = requestAnimationFrame(tick);

    return () => {
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
      }
      if (resumeTimeoutId !== null) {
        clearTimeout(resumeTimeoutId);
      }
      container.removeEventListener('wheel', handleUserInteraction);
      container.removeEventListener('touchstart', handleUserInteraction);
      container.removeEventListener('touchmove', handleUserInteraction);
      container.removeEventListener('pointerdown', handleUserInteraction);
      container.removeEventListener('scroll', handleScroll);
      window.removeEventListener('keydown', handleUserInteraction);
    };
  }, [containerRef, enabled]);

  return { phase, canScroll };
}

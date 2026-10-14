export type TvScrollPhase = 'idle_top' | 'scrolling_down' | 'idle_bottom' | 'scrolling_up';

export interface TvScrollConfig {
  /** Speed when scrolling downwards in pixels per second. Default: 28 */
  scrollDownSpeedPxPerSec: number;
  /** Speed when scrolling back upwards in pixels per second. Default: 45 */
  scrollUpSpeedPxPerSec: number;
  /** Milliseconds to pause at top before scrolling down. Default: 2500 */
  topDwellMs: number;
  /** Milliseconds to pause at bottom before returning up. Default: 3500 */
  bottomDwellMs: number;
}

export const DEFAULT_TV_SCROLL_CONFIG: TvScrollConfig = {
  scrollDownSpeedPxPerSec: 28,
  scrollUpSpeedPxPerSec: 45,
  topDwellMs: 2500,
  bottomDwellMs: 3500,
};

export interface TvScrollState {
  phase: TvScrollPhase;
  currentScrollTop: number;
  dwellElapsedMs: number;
}

export const INITIAL_TV_SCROLL_STATE: TvScrollState = {
  phase: 'idle_top',
  currentScrollTop: 0,
  dwellElapsedMs: 0,
};

/** Checks if the content height overflows the available container viewport. */
export function canAutoScroll(scrollHeight: number, clientHeight: number, tolerance = 4): boolean {
  if (clientHeight <= 0) return false;
  return scrollHeight > clientHeight + tolerance;
}

/** Computes the maximum scrollable vertical distance. */
export function getMaxScrollDistance(scrollHeight: number, clientHeight: number): number {
  return Math.max(0, scrollHeight - clientHeight);
}

/**
 * Pure transition function calculating the next scroll state based on delta time.
 * Loops through: idle_top -> scrolling_down -> idle_bottom -> scrolling_up -> idle_top.
 */
export function computeNextScrollState(
  currentState: TvScrollState,
  deltaMs: number,
  maxScroll: number,
  config: TvScrollConfig = DEFAULT_TV_SCROLL_CONFIG
): TvScrollState {
  if (maxScroll <= 0 || deltaMs <= 0) {
    return {
      phase: 'idle_top',
      currentScrollTop: 0,
      dwellElapsedMs: 0,
    };
  }

  const { phase, currentScrollTop, dwellElapsedMs } = currentState;

  switch (phase) {
    case 'idle_top': {
      const nextDwell = dwellElapsedMs + deltaMs;
      if (nextDwell >= config.topDwellMs) {
        return {
          phase: 'scrolling_down',
          currentScrollTop: 0,
          dwellElapsedMs: 0,
        };
      }
      return {
        phase: 'idle_top',
        currentScrollTop: 0,
        dwellElapsedMs: nextDwell,
      };
    }

    case 'scrolling_down': {
      const distance = (config.scrollDownSpeedPxPerSec * deltaMs) / 1000;
      const nextScroll = currentScrollTop + distance;
      if (nextScroll >= maxScroll) {
        return {
          phase: 'idle_bottom',
          currentScrollTop: maxScroll,
          dwellElapsedMs: 0,
        };
      }
      return {
        phase: 'scrolling_down',
        currentScrollTop: nextScroll,
        dwellElapsedMs: 0,
      };
    }

    case 'idle_bottom': {
      const nextDwell = dwellElapsedMs + deltaMs;
      if (nextDwell >= config.bottomDwellMs) {
        return {
          phase: 'scrolling_up',
          currentScrollTop: maxScroll,
          dwellElapsedMs: 0,
        };
      }
      return {
        phase: 'idle_bottom',
        currentScrollTop: maxScroll,
        dwellElapsedMs: nextDwell,
      };
    }

    case 'scrolling_up': {
      const distance = (config.scrollUpSpeedPxPerSec * deltaMs) / 1000;
      const nextScroll = currentScrollTop - distance;
      if (nextScroll <= 0) {
        return {
          phase: 'idle_top',
          currentScrollTop: 0,
          dwellElapsedMs: 0,
        };
      }
      return {
        phase: 'scrolling_up',
        currentScrollTop: nextScroll,
        dwellElapsedMs: 0,
      };
    }

    default:
      return INITIAL_TV_SCROLL_STATE;
  }
}

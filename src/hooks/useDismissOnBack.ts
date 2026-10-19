'use client';

import { useEffect, useRef } from 'react';

/**
 * Interface representing a standard W3C CloseWatcher instance.
 * @see https://html.spec.whatwg.org/multipage/interaction.html#close-watcher
 */
export interface CloseWatcherInstance extends EventTarget {
  requestClose(): void;
  close(): void;
  destroy(): void;
  oncancel: ((event: Event) => void) | null;
  onclose: ((event: Event) => void) | null;
}

declare global {
  interface Window {
    CloseWatcher?: new (options?: { signal?: AbortSignal }) => CloseWatcherInstance;
    __dartifyHistoryPatched?: boolean;
    __dartifyOriginalPushState?: typeof window.history.pushState;
    __dartifyIsNavigating?: boolean;
  }
}

export interface UseDismissOnBackOptions {
  /**
   * Whether the overlay/dialog is currently active/open.
   * Defaults to true.
   */
  isOpen?: boolean;
  /**
   * Callback invoked when a back button press or swipe gesture is detected.
   */
  onDismiss: () => void;
  /**
   * Optional flag to disable back dismissal handling.
   * Defaults to false.
   */
  disabled?: boolean;
}

/**
 * Ensures window.history.pushState is patched so that any route transition
 * initiated while an overlay is open cleanly replaces the overlay history entry
 * rather than trapping an orphaned dummy entry in the browser history stack.
 */
export function ensureHistoryPatched(win: Window = window): void {
  if (typeof win === 'undefined' || !win.history || win.__dartifyHistoryPatched) {
    return;
  }

  const originalPush = win.history.pushState.bind(win.history);
  win.__dartifyOriginalPushState = originalPush;

  win.history.pushState = function dartifyPushState(state: unknown, unused: string, url?: string | URL | null) {
    const currentState = win.history.state;
    const currentOverlayId =
      currentState && typeof currentState === 'object' && 'dartifyOverlay' in currentState
        ? (currentState as Record<string, unknown>).dartifyOverlay
        : undefined;

    const isIncomingOverlay = Boolean(
      state && typeof state === 'object' && 'dartifyOverlay' in (state as Record<string, unknown>)
    );

    // If an overlay is currently on the stack and the incoming call is a page navigation
    // (not another overlay), replace the overlay entry instead of creating an orphaned entry.
    if (currentOverlayId && !isIncomingOverlay) {
      win.__dartifyIsNavigating = true;
      try {
        if (typeof win.history.replaceState === 'function') {
          return win.history.replaceState(state, unused, url);
        }
      } finally {
        setTimeout(() => {
          win.__dartifyIsNavigating = false;
        }, 300);
      }
    }

    return originalPush(state, unused, url);
  };

  // Intercept anchor clicks in capture phase so overlay teardown knows navigation is beginning
  if (typeof win.document !== 'undefined' && typeof win.document.addEventListener === 'function') {
    win.document.addEventListener(
      'click',
      (e: MouseEvent) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) {
          return;
        }
        const target = e.target as Element | null;
        const anchor = target?.closest ? target.closest('a') : null;
        if (!anchor) return;

        const href = anchor.getAttribute('href');
        if (
          !href ||
          href.startsWith('#') ||
          href.startsWith('mailto:') ||
          href.startsWith('tel:') ||
          anchor.target === '_blank'
        ) {
          return;
        }

        try {
          const targetUrl = new URL(anchor.href, win.location.href);
          if (targetUrl.origin === win.location.origin) {
            win.__dartifyIsNavigating = true;
            setTimeout(() => {
              win.__dartifyIsNavigating = false;
            }, 500);
          }
        } catch {
          // Ignore URL parsing errors
        }
      },
      { capture: true }
    );
  }

  win.__dartifyHistoryPatched = true;
}

/**
 * Sets up back button/gesture interception for overlay dismissal.
 * Returns an unbind/cleanup function.
 */
export function setupDismissOnBack({
  isOpen = true,
  onDismiss,
  disabled = false,
}: UseDismissOnBackOptions): (() => void) | undefined {
  if (typeof window === 'undefined' || !isOpen || disabled) {
    return undefined;
  }

  // 1. Primary Strategy: W3C CloseWatcher API (Chromium / Android PWA)
  if ('CloseWatcher' in window && typeof window.CloseWatcher === 'function') {
    try {
      const watcher = new window.CloseWatcher();
      watcher.onclose = () => {
        onDismiss();
      };

      return () => {
        watcher.destroy();
      };
    } catch {
      // Fallback to history manipulation if CloseWatcher construction fails
    }
  }

  // 2. Fallback Strategy: Stack-aware history.pushState + popstate listener
  ensureHistoryPatched(window);

  const overlayId = `dartify_overlay_${Math.random().toString(36).slice(2, 9)}`;
  let closedViaPopstate = false;

  try {
    const currentState = window.history.state;
    const nextState = {
      ...(typeof currentState === 'object' && currentState !== null ? currentState : {}),
      dartifyOverlay: overlayId,
    };
    window.history.pushState(nextState, '');
  } catch {
    // In restricted iframes or storage-disabled contexts, pushState might throw
    return undefined;
  }

  const handlePopState = (event: PopStateEvent) => {
    const state = event.state;
    // If the current history state no longer carries our overlay ID,
    // it means the user popped our history entry (e.g. hardware/system back button).
    if (!state || state.dartifyOverlay !== overlayId) {
      closedViaPopstate = true;
      onDismiss();
    }
  };

  window.addEventListener('popstate', handlePopState);

  return () => {
    window.removeEventListener('popstate', handlePopState);

    const isNavigating = Boolean(window.__dartifyIsNavigating);

    // If the overlay was closed via UI (X button, backdrop tap, form submit)
    // rather than back button, and our pushed state is still at the top of history,
    // clean it up using history.back(), UNLESS we are navigating away.
    if (!closedViaPopstate && !isNavigating) {
      try {
        if (window.history.state && window.history.state.dartifyOverlay === overlayId) {
          window.history.back();
        }
      } catch {
        // Ignore history errors on teardown
      }
    }
  };
}

/**
 * Hook to handle mobile system back button/gesture (Android hardware back,
 * predictive back swipe gesture) to dismiss overlay dialogs/sheets instead
 * of navigating the entire browser page back.
 *
 * Implements a hybrid strategy:
 * 1. Primary: W3C standard `CloseWatcher` API (native in Chromium 126+ on Android,
 *    supports Android 14/15 Predictive Back gestures, zero history pollution).
 * 2. Fallback: `history.pushState` + `popstate` stack-aware event listener for environments
 *    without CloseWatcher (e.g. iOS Safari, older WebViews).
 */
export function useDismissOnBack({
  isOpen = true,
  onDismiss,
  disabled = false,
}: UseDismissOnBackOptions): void {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    return setupDismissOnBack({
      isOpen,
      disabled,
      onDismiss: () => onDismissRef.current(),
    });
  }, [isOpen, disabled]);
}

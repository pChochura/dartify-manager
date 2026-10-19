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

// In-memory stack of active overlay IDs to track fallback history entries reliably
const activeFallbackOverlayStack: string[] = [];

/**
 * Sets up back button/gesture interception for overlay dismissal.
 * Returns an unbind/cleanup function.
 *
 * Implements a hybrid strategy:
 * 1. Primary: W3C standard `CloseWatcher` API (native in Chromium on Android,
 *    supports Android 14/15 Predictive Back gestures, zero history pollution).
 * 2. Fallback: Controlled history.pushState + popstate event listener for environments
 *    without CloseWatcher (e.g. iOS Safari, older WebViews).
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
      let dismissed = false;
      const handleDismiss = () => {
        if (!dismissed) {
          dismissed = true;
          onDismiss();
        }
      };

      watcher.onclose = handleDismiss;
      if (typeof watcher.addEventListener === 'function') {
        watcher.addEventListener('close', handleDismiss);
      }

      return () => {
        try {
          watcher.destroy();
        } catch {
          // ignore teardown errors
        }
      };
    } catch {
      // CloseWatcher construction failed (e.g. user activation restricted); proceed to fallback
    }
  }

  // 2. Fallback Strategy: Controlled history.pushState + popstate listener
  const overlayId = `dartify_overlay_${Math.random().toString(36).slice(2, 9)}`;
  let closedViaPopstate = false;
  const initialHref = typeof window.location !== 'undefined' ? window.location.href : '';

  try {
    const currentState = window.history.state;
    const nextState = {
      ...(typeof currentState === 'object' && currentState !== null ? currentState : {}),
      dartifyOverlay: overlayId,
    };
    window.history.pushState(nextState, '');
    activeFallbackOverlayStack.push(overlayId);
  } catch {
    // In restricted iframes or storage-disabled contexts, pushState might throw
    return undefined;
  }

  const handlePopState = (event: PopStateEvent) => {
    const state = event.state;
    // If the current history state no longer carries our overlay ID,
    // the user popped our history entry (e.g. hardware/system back button).
    if (!state || state.dartifyOverlay !== overlayId) {
      closedViaPopstate = true;
      const idx = activeFallbackOverlayStack.indexOf(overlayId);
      if (idx !== -1) {
        activeFallbackOverlayStack.splice(idx, 1);
      }
      onDismiss();
    }
  };

  window.addEventListener('popstate', handlePopState);

  return () => {
    window.removeEventListener('popstate', handlePopState);

    const idx = activeFallbackOverlayStack.indexOf(overlayId);
    const wasInStack = idx !== -1;
    if (wasInStack) {
      activeFallbackOverlayStack.splice(idx, 1);
    }

    const currentHref = typeof window.location !== 'undefined' ? window.location.href : '';
    if (!closedViaPopstate && wasInStack && currentHref === initialHref) {
      try {
        window.history.back();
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
